-- T51: báo cáo bài vi phạm ở trang Cộng đồng. Người dùng đã đăng nhập gọi thẳng được API Supabase nên mọi luật nằm ở database.
-- Quản trị chỉ thấy số lượng, lý do, ghi chú; không thấy ai đã báo cáo.

create table post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam', 'harass', 'spoiler', 'inappropriate', 'other')),
  note text check (note is null or char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  -- Cùng một người chỉ báo cáo một bài một lần (kể cả sau khi quản trị đã xử lý).
  unique (post_id, reporter_id)
);
create index post_reports_status_idx on post_reports (status, post_id);
create index post_reports_reporter_idx on post_reports (reporter_id, created_at);

-- security definer: kiểm tra bài của người khác kể cả khi bài đang ẩn (người báo cáo không đọc được bài đó qua RLS).
-- Chỉ báo cáo bài đang hiển thị, không báo cáo bài của mình, tối đa 10 báo cáo mỗi giờ mỗi người.
create function public.post_reports_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target record;
begin
  select p.author_id, p.status into target from public.posts p where p.id = new.post_id;
  if not found or target.status <> 'published' then
    raise exception 'report_post_unavailable' using errcode = 'check_violation';
  end if;
  if target.author_id = new.reporter_id then
    raise exception 'report_own_post' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.post_reports r
       where r.reporter_id = new.reporter_id and r.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'report_rate_limit' using errcode = 'check_violation';
  end if;
  new.status := 'open';
  return new;
end $$;
create trigger post_reports_before_insert before insert on post_reports
  for each row execute function public.post_reports_before_insert();

alter table post_reports enable row level security;
revoke all on post_reports from anon, authenticated;
grant all on post_reports to service_role;

-- Báo cáo không phụ thuộc công tắc nội dung (báo cáo là việc an toàn). Người dùng chỉ đọc báo cáo của chính mình,
-- không sửa, không xóa.
grant select on post_reports to authenticated;
grant insert (post_id, reporter_id, reason, note) on post_reports to authenticated;
create policy "own read" on post_reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "own insert" on post_reports for insert to authenticated with check (reporter_id = (select auth.uid()));

-- ---------------------------------------------------------------- Quản trị

-- Bài đang hiển thị có báo cáo chưa xử lý. Không trả id hay tên người báo cáo.
create function public.admin_reported_posts(page_size int default 20, page_offset int default 0)
returns table (
  id uuid, body text, spoiler boolean, likes int, created_at timestamptz, author_name text, film_title text,
  report_count bigint, reasons jsonb, notes text[]
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select po.id, po.body, po.spoiler, po.likes, po.created_at, coalesce(p.display_name, p.username), f.title,
           count(r.id),
           (select jsonb_object_agg(x.reason, x.c)
              from (select r2.reason, count(*) as c from public.post_reports r2
                     where r2.post_id = po.id and r2.status = 'open' group by r2.reason) x),
           coalesce(array_agg(r.note order by r.created_at desc) filter (where r.note is not null and r.note <> ''), '{}')
      from public.posts po
      join public.post_reports r on r.post_id = po.id and r.status = 'open'
      join public.profiles p on p.id = po.author_id
      left join public.films f on f.id = po.film_id
     where po.status = 'published'
     group by po.id, p.display_name, p.username, f.title
     order by count(r.id) desc, max(r.created_at) desc, po.id
     limit least(greatest(page_size, 1), 100) offset greatest(page_offset, 0);
end $$;

-- 'hide': ẩn bài và đóng báo cáo thành "đã xử lý"; 'dismiss': giữ bài và đóng báo cáo thành "đã bỏ qua".
create function public.resolve_post_reports(target uuid, action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if action not in ('hide', 'dismiss') then
    raise exception 'invalid_action' using errcode = 'check_violation';
  end if;
  if action = 'hide' then
    update public.posts set status = 'hidden' where id = target;
  elsif not exists (select 1 from public.posts where id = target) then
    raise exception 'post_not_found' using errcode = 'P0002';
  end if;
  if action = 'hide' and not found then
    raise exception 'post_not_found' using errcode = 'P0002';
  end if;
  update public.post_reports
     set status = case when action = 'hide' then 'resolved' else 'dismissed' end
   where post_id = target and status = 'open';
end $$;

-- Số bài đang có báo cáo chờ xử lý, cho thanh quản trị.
create function public.admin_pending_reports() returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return (select count(distinct r.post_id) from public.post_reports r
            join public.posts po on po.id = r.post_id and po.status = 'published'
           where r.status = 'open');
end $$;

-- Ẩn bài bằng nút "Ẩn bài" thường (0014) cũng đóng các báo cáo đang chờ của bài đó.
create or replace function public.set_post_status(target uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  update public.posts set status = new_status where id = target;
  if not found then
    raise exception 'post_not_found' using errcode = 'P0002';
  end if;
  if new_status = 'hidden' then
    update public.post_reports set status = 'resolved' where post_id = target and status = 'open';
  end if;
end $$;

revoke execute on function public.admin_reported_posts(int, int), public.resolve_post_reports(uuid, text), public.admin_pending_reports() from public, anon, authenticated;
grant execute on function public.admin_reported_posts(int, int), public.resolve_post_reports(uuid, text), public.admin_pending_reports() to authenticated, service_role;
