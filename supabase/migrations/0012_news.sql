-- T42: tin tức và quản lý bài viết kiểu WordPress. Chỉ thêm bảng, view và hàm mới, không đổi bảng cũ.
-- Người dùng đã đăng nhập gọi thẳng được API Supabase nên mọi ràng buộc và quyền phải ở database.
--
-- Trạng thái bài: draft (nháp), published (đã đăng; nếu published_at còn ở tương lai thì là "đã lên lịch"), trashed (thùng rác).
-- Khách chỉ đọc bài published đã tới giờ; admin đọc và ghi mọi bài (cùng mẫu watch_options ở 0007).

create function public.valid_tags(tags text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(cardinality(tags) <= 10, false)
     and coalesce((select bool_and(char_length(t) between 2 and 30) from unnest(tags) t), true)
$$;
revoke execute on function public.valid_tags(text[]) from public, anon, authenticated;
grant execute on function public.valid_tags(text[]) to anon, authenticated, service_role;

create table news (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  title text not null,
  excerpt text not null default '',
  body text not null default '',
  category text not null,
  tags text[] not null default '{}',
  cover_url text,
  source_name text,
  source_url text,
  featured boolean not null default false,
  status text not null default 'draft',
  published_at timestamptz,
  trashed_at timestamptz,
  author_id uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint news_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 100),
  constraint news_title_len check (char_length(title) between 5 and 150),
  constraint news_excerpt_len check (char_length(excerpt) <= 300),
  constraint news_body_len check (char_length(body) <= 50000),
  constraint news_category_check check (category in ('phim-rap', 'sap-ra-mat', 'giai-thuong', 'han-quoc', 'anime-nhat', 'hollywood', 'phim-viet')),
  constraint news_tags_check check (public.valid_tags(tags)),
  constraint news_cover_url_https check (cover_url is null or (cover_url ~ '^https://[^[:space:]]+$' and char_length(cover_url) <= 2000)),
  constraint news_source_url_https check (source_url is null or (source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 2000)),
  constraint news_source_name_len check (source_name is null or char_length(source_name) <= 100),
  constraint news_status_check check (status in ('draft', 'published', 'trashed')),
  -- Chỉ bài có nội dung mới đăng được; nháp thì không bắt buộc.
  constraint news_published_needs_body check (status <> 'published' or char_length(body) >= 20)
);

create unique index news_slug_key on news (slug);
create index news_published_idx on news (published_at desc) where status = 'published';
create index news_category_idx on news (category, published_at desc) where status = 'published';
create index news_tags_idx on news using gin (tags);
create index news_status_idx on news (status, updated_at desc);

-- Lịch sử sửa: bản cũ của tiêu đề, tóm tắt, nội dung. Chỉ trigger ghi; chỉ admin đọc.
create table news_revisions (
  id uuid primary key default gen_random_uuid(),
  news_id uuid not null references news(id) on delete cascade,
  title text not null,
  excerpt text not null,
  body text not null,
  saved_at timestamptz not null default now(),
  saved_by uuid default auth.uid()
);
create index news_revisions_news_idx on news_revisions (news_id, saved_at desc);

-- Ngày đăng ghi lần đầu khi đăng (admin có thể đặt trước để hẹn giờ); giờ bỏ vào thùng rác; tác giả và ngày tạo không đổi.
create function public.news_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    -- Không đổi sang người khác; vẫn cho về null khi khóa ngoại xóa tài khoản người đăng (on delete set null).
    if new.author_id is not null then
      new.author_id := old.author_id;
    end if;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  if new.status = 'trashed' then
    if tg_op = 'INSERT' or old.status <> 'trashed' then
      new.trashed_at := now();
    end if;
  else
    new.trashed_at := null;
  end if;
  return new;
end $$;

create trigger news_before_write before insert or update on news
  for each row execute function public.news_before_write();

-- Trước khi sửa tiêu đề, tóm tắt hoặc nội dung thì chép bản cũ; giữ tối đa 20 bản mỗi bài.
create function public.news_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.title is distinct from old.title or new.excerpt is distinct from old.excerpt or new.body is distinct from old.body then
    insert into public.news_revisions (news_id, title, excerpt, body) values (old.id, old.title, old.excerpt, old.body);
    delete from public.news_revisions r
     where r.news_id = old.id
       and r.id not in (select k.id from public.news_revisions k where k.news_id = old.id order by k.saved_at desc, k.id desc limit 20);
  end if;
  return new;
end $$;

create trigger news_revision before update on news
  for each row execute function public.news_revision();

-- ---------------------------------------------------------------- Quyền

alter table news enable row level security;
alter table news_revisions enable row level security;

revoke all on news, news_revisions from anon, authenticated;
grant select on news to anon, authenticated;
-- Không cấp ghi author_id, trashed_at, created_at, updated_at: do trigger và mặc định quản lý.
grant insert (slug, title, excerpt, body, category, tags, cover_url, source_name, source_url, featured, status, published_at) on news to authenticated;
grant update (slug, title, excerpt, body, category, tags, cover_url, source_name, source_url, featured, status, published_at) on news to authenticated;
grant delete on news to authenticated;
grant select on news_revisions to authenticated;
grant all on news, news_revisions to service_role;

create policy "public read published" on news for select to anon, authenticated
  using (status = 'published' and published_at <= now());
create policy "admin read all" on news for select to authenticated using ((select public.is_admin()));
create policy "admin insert" on news for insert to authenticated with check ((select public.is_admin()));
create policy "admin update" on news for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin delete" on news for delete to authenticated using ((select public.is_admin()));
create policy "admin read revisions" on news_revisions for select to authenticated using ((select public.is_admin()));

-- Bài công khai kèm tên người đăng (display_name, thiếu thì "Ban biên tập"); không trả email hay id người dùng.
create view news_feed with (security_invoker = true) as
select n.id, n.slug, n.title, n.excerpt, n.body, left(n.body, 600) as lead, n.category, n.tags, n.cover_url, n.source_name, n.source_url,
       n.featured, n.published_at, n.updated_at,
       coalesce(p.display_name, 'Ban biên tập') as author_name
  from news n
  left join profiles p on p.id = n.author_id
 where n.status = 'published' and n.published_at <= now();
grant select on news_feed to anon, authenticated, service_role;

-- ---------------------------------------------------------------- Hàm quản trị (kiểm admin bên trong, cùng cách 0007)

create function public.admin_news_counts()
returns table (published bigint, scheduled bigint, draft bigint, trashed bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select count(*) filter (where n.status = 'published' and n.published_at <= now()),
           count(*) filter (where n.status = 'published' and n.published_at > now()),
           count(*) filter (where n.status = 'draft'),
           count(*) filter (where n.status = 'trashed')
      from public.news n;
end $$;

-- Thao tác hàng loạt trong một câu lệnh; chỉ nhận hành động trong danh sách; trả số bài đã đổi.
create function public.admin_news_bulk(ids uuid[], action text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  changed int;
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if cardinality(ids) > 200 then
    raise exception 'too_many' using errcode = '22023';
  end if;
  if action = 'publish' then
    -- Bài nội dung quá ngắn bị bỏ qua thay vì làm hỏng cả lệnh.
    update public.news n set status = 'published' where n.id = any(ids) and n.status = 'draft' and char_length(n.body) >= 20;
  elsif action = 'draft' then
    update public.news n set status = 'draft' where n.id = any(ids) and n.status = 'published';
  elsif action = 'feature' then
    update public.news n set featured = true where n.id = any(ids) and n.status <> 'trashed' and not n.featured;
  elsif action = 'unfeature' then
    update public.news n set featured = false where n.id = any(ids) and n.featured;
  elsif action = 'trash' then
    update public.news n set status = 'trashed' where n.id = any(ids) and n.status <> 'trashed';
  elsif action = 'restore' then
    update public.news n set status = 'draft' where n.id = any(ids) and n.status = 'trashed';
  elsif action = 'delete' then
    delete from public.news n where n.id = any(ids) and n.status = 'trashed';
  else
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  get diagnostics changed = row_count;
  return changed;
end $$;

create function public.admin_news_empty_trash() returns int
language plpgsql security definer set search_path = '' as $$
declare
  removed int;
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  delete from public.news n where n.status = 'trashed';
  get diagnostics removed = row_count;
  return removed;
end $$;

revoke execute on function public.admin_news_counts(), public.admin_news_bulk(uuid[], text), public.admin_news_empty_trash()
  from public, anon, authenticated;
grant execute on function public.admin_news_counts(), public.admin_news_bulk(uuid[], text), public.admin_news_empty_trash()
  to authenticated, service_role;
