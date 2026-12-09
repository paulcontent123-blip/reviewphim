-- T50: chủ bài sửa được bài đã đăng ở trang Cộng đồng (nội dung và Spoiler). Phim, tác giả, lượt thích, trạng thái không đổi được.
-- Người dùng đã đăng nhập gọi thẳng được API Supabase nên mọi luật nằm ở database.

alter table posts add column edited_at timestamptz;

-- Hashtag tính ở một chỗ cho cả lúc thêm và lúc sửa (luật như 0014): a-z, 0-9, _ dài 2 đến 30, tối đa 5, không trùng.
create function public.post_hashtags(content text) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce((
    select array_agg(t order by first_pos)
      from (
        select m[1] as t, min(ord) as first_pos
          from regexp_matches(lower(content), '(?:^|[^a-z0-9_#])#([a-z0-9_]{2,30})(?![a-z0-9_])', 'g')
               with ordinality as r(m, ord)
         group by m[1]
         order by min(ord)
         limit 5
      ) s
  ), '{}')
$$;

create or replace function public.posts_before_insert() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if not exists (select 1 from public.profiles p where p.id = new.author_id and p.display_name is not null) then
      raise exception 'post_needs_display_name' using errcode = 'check_violation';
    end if;
    if new.body ~* '(https?:|www\.)' then
      raise exception 'post_no_links' using errcode = 'check_violation';
    end if;
    if (select count(*) from public.posts x
         where x.author_id = new.author_id and x.created_at > now() - interval '1 hour') >= 5 then
      raise exception 'post_rate_limit' using errcode = 'check_violation';
    end if;
  end if;
  new.hashtags := public.post_hashtags(new.body);
  new.status := 'published';
  new.likes := 0;
  return new;
end $$;

-- Khi sửa: cấm liên kết như lúc đăng, tính lại hashtag, ghi thời điểm sửa khi nội dung hoặc Spoiler đổi.
-- Không áp giới hạn số bài mỗi giờ. Cập nhật khác (đếm thích, quản trị ẩn bài) không đổi nội dung nên không bị ảnh hưởng.
create function public.posts_before_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.body is distinct from old.body then
    if current_user = 'authenticated' and new.body ~* '(https?:|www\.)' then
      raise exception 'post_no_links' using errcode = 'check_violation';
    end if;
    new.hashtags := public.post_hashtags(new.body);
  end if;
  if new.body is distinct from old.body or new.spoiler is distinct from old.spoiler then
    new.edited_at := now();
  end if;
  return new;
end $$;
create trigger posts_before_update before update on posts
  for each row execute function public.posts_before_update();

-- Chỉ hai cột này ghi được. Chỉ sửa bài của mình khi bài đang hiển thị (bài bị ẩn không tự hiện lại bằng cách sửa)
-- và khi công tắc nội dung bật; điều kiện công tắc ở with check để database báo lỗi thay vì lặng lẽ sửa 0 dòng.
grant update (body, spoiler) on posts to authenticated;
create policy "own update" on posts for update to authenticated
  using (author_id = (select auth.uid()) and status = 'published')
  with check (author_id = (select auth.uid()) and status = 'published' and (select public.can_post_content()));

create or replace view post_feed with (security_invoker = true) as
select po.id, po.body, po.spoiler, po.hashtags, po.likes, po.status, po.created_at, po.author_id, po.film_id,
       coalesce(p.display_name, p.username) as author_name, p.role as author_role,
       f.slug as film_slug, f.title as film_title, po.edited_at
  from posts po
  join profiles p on p.id = po.author_id
  left join films f on f.id = po.film_id;
