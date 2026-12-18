-- T54 đợt 2: ảnh trong bình luận (bài Cộng đồng). Người dùng đã đăng nhập gọi thẳng được API Supabase và Storage,
-- nên mọi luật (số ảnh, chủ ảnh, dung lượng, loại file) nằm ở database và Storage.
-- Hoàn tác: drop column posts.images (kèm view, hàm dưới đây), xóa policy "post_images ..." trên storage.objects, xóa bucket post-images.

alter table posts add column images text[] not null default '{}';
alter table posts add constraint posts_images_max check (cardinality(images) <= 3);
grant insert (images) on posts to authenticated;

-- Bucket công khai đọc; tải lên chỉ file WebP tối đa 2 MB. Chạy lại không lỗi.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 2097152, array['image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/webp'];

-- Đếm file của người đang gọi trong 24 giờ qua. security definer: nếu đếm thẳng trong policy của storage.objects thì policy gọi lại chính nó (vòng lặp vô hạn).
create function public.post_images_uploaded_today() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects o
   where o.bucket_id = 'post-images' and split_part(o.name, '/', 1) = (select auth.uid())::text
     and o.created_at > now() - interval '1 day'
$$;
revoke execute on function public.post_images_uploaded_today() from public, anon;
grant execute on function public.post_images_uploaded_today() to authenticated;

-- Chỉ tải vào thư mục mang id của mình, khi công tắc nội dung bật, tối đa 30 file mỗi ngày (chống đầy dung lượng bằng file không gắn bài).
create policy "post_images read own" on storage.objects for select to authenticated
  using (bucket_id = 'post-images' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "post_images insert own" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'post-images'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
    and (select public.can_post_content())
    and (select public.post_images_uploaded_today()) < 30
  );
create policy "post_images delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'post-images' and split_part(name, '/', 1) = (select auth.uid())::text);

-- Kiểm tra file có thật mà không cần quyền đọc storage.objects.
create function public.post_image_exists(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from storage.objects o where o.bucket_id = 'post-images' and o.name = path)
$$;
-- Trigger chạy với quyền người đăng nên authenticated phải gọi được; ảnh đã công khai nên không lộ gì thêm.
revoke execute on function public.post_image_exists(text) from public, anon;
grant execute on function public.post_image_exists(text) to authenticated, service_role;

-- Như 0015, thêm kiểm tra ảnh: đúng dạng <id tác giả>/<uuid>.webp, không trùng, file có thật.
create or replace function public.posts_before_insert() returns trigger
language plpgsql set search_path = '' as $$
declare
  img text;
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
    if cardinality(new.images) <> (select count(distinct i) from unnest(new.images) i) then
      raise exception 'post_image_invalid' using errcode = 'check_violation';
    end if;
    foreach img in array new.images loop
      if img !~ ('^' || new.author_id::text || '/[0-9a-f-]{36}\.webp$') or not public.post_image_exists(img) then
        raise exception 'post_image_invalid' using errcode = 'check_violation';
      end if;
    end loop;
  end if;
  new.hashtags := public.post_hashtags(new.body);
  new.status := 'published';
  new.likes := 0;
  return new;
end $$;

create or replace view post_feed with (security_invoker = true) as
select po.id, po.body, po.spoiler, po.hashtags, po.likes, po.status, po.created_at, po.author_id, po.film_id,
       coalesce(p.display_name, p.username) as author_name, p.role as author_role,
       f.slug as film_slug, f.title as film_title, po.edited_at, po.images
  from posts po
  join profiles p on p.id = po.author_id
  left join films f on f.id = po.film_id;

-- Quản trị xem ảnh của bài bị báo cáo.
drop function public.admin_reported_posts(int, int);
create function public.admin_reported_posts(page_size int default 20, page_offset int default 0)
returns table (
  id uuid, body text, spoiler boolean, likes int, created_at timestamptz, author_name text, film_title text,
  report_count bigint, reasons jsonb, notes text[], images text[]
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
           coalesce(array_agg(r.note order by r.created_at desc) filter (where r.note is not null and r.note <> ''), '{}'), po.images
      from public.posts po
      join public.post_reports r on r.post_id = po.id and r.status = 'open'
      join public.profiles p on p.id = po.author_id
      left join public.films f on f.id = po.film_id
     where po.status = 'published'
     group by po.id, po.images, p.display_name, p.username, f.title
     order by count(r.id) desc, max(r.created_at) desc, po.id
     limit least(greatest(page_size, 1), 100) offset greatest(page_offset, 0);
end $$;


revoke execute on function public.admin_reported_posts(int, int) from public, anon, authenticated;
grant execute on function public.admin_reported_posts(int, int) to authenticated, service_role;

-- Ảnh tải lên quá 24 giờ mà không bài nào dùng; cron xóa file rồi. Chỉ service_role gọi.
create function public.orphan_post_images(older_than interval default '24 hours') returns table (name text)
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
   where o.bucket_id = 'post-images' and o.created_at < now() - older_than
     and not exists (select 1 from public.posts p where o.name = any (p.images))
   limit 500
$$;
revoke execute on function public.orphan_post_images(interval) from public, anon, authenticated;
grant execute on function public.orphan_post_images(interval) to service_role;
