-- T41: dashboard quản trị. Chỉ thêm hàm đọc, không đổi bảng nào.
-- Mọi hàm kiểm quyền admin bên trong (cùng cách 0007) và chỉ cấp cho người đã đăng nhập; khách không gọi được.
-- Email người dùng chỉ ra khỏi database ở dạng che bớt (ab***@gmail.com), không bao giờ đầy đủ.

-- Che email: giữ tối đa 2 ký tự đầu của phần trước @ (ít nhất 1, và luôn che ít nhất 1 ký tự nếu có từ 2 ký tự trở lên).
create function public.mask_email(address text) returns text
language sql immutable set search_path = '' as $$
  select case
    when address is null or position('@' in address) <= 1 then null
    else left(split_part(address, '@', 1), greatest(least(2, char_length(split_part(address, '@', 1)) - 1), 1))
         || '***@' || split_part(address, '@', 2)
  end
$$;
revoke execute on function public.mask_email(text) from public, anon, authenticated;
grant execute on function public.mask_email(text) to authenticated, service_role;

-- Số liệu tổng hợp cho 5 thẻ: người dùng, review, link bấm, phim thiếu link, review đang ẩn.
-- "Hôm nay" tính theo giờ Việt Nam.
create function public.admin_stats()
returns table (
  users_total bigint, users_7d bigint,
  reviews_total bigint, reviews_today bigint, reviews_hidden bigint,
  films_without_links bigint, clicks_7d bigint, platforms_7d bigint
)
language plpgsql stable security definer set search_path = '' as $$
declare
  day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select
      (select count(*) from public.profiles),
      (select count(*) from public.profiles p where p.created_at >= now() - interval '7 days'),
      (select count(*) from public.reviews r where r.content is not null),
      (select count(*) from public.reviews r where r.content is not null and r.published_at >= day_start),
      (select count(*) from public.reviews r where r.content is not null and r.status = 'hidden'),
      (select count(*) from public.films f where not exists (select 1 from public.watch_options w where w.film_id = f.id)),
      (select count(*) from public.affiliate_clicks c where c.clicked_at >= now() - interval '7 days'),
      (select count(distinct coalesce(c.platform, 'other')) from public.affiliate_clicks c where c.clicked_at >= now() - interval '7 days');
end $$;

-- Lượt bấm link theo nền tảng trong N ngày (lượt bấm, chưa phải doanh thu).
create function public.admin_click_stats(days int default 30)
returns table (platform text, clicks bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select coalesce(c.platform, 'other'), count(*)
      from public.affiliate_clicks c
     where c.clicked_at >= now() - make_interval(days => least(greatest(days, 1), 365))
     group by 1
     order by 2 desc, 1;
end $$;

-- Danh sách người dùng (tên hiển thị, vai trò, ngày đăng ký, số review, email che bớt), mới nhất trước.
-- q: tìm theo tên hiển thị; ký tự đặc biệt của LIKE (% _ \) được xem là chữ thường.
create function public.admin_users(q text default '', page_size int default 50, page_offset int default 0)
returns table (
  id uuid, display_name text, role text, created_at timestamptz, review_count bigint, email_masked text, total bigint
)
language plpgsql stable security definer set search_path = '' as $$
declare
  pattern text := '%' || replace(replace(replace(lower(trim(coalesce(q, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select p.id, p.display_name, p.role, p.created_at,
           (select count(*) from public.reviews r where r.author_id = p.id and r.content is not null),
           public.mask_email(u.email),
           count(*) over ()
      from public.profiles p
      left join auth.users u on u.id = p.id
     where trim(coalesce(q, '')) = '' or lower(coalesce(p.display_name, '')) like pattern
     order by p.created_at desc, p.id
     limit least(greatest(page_size, 1), 100) offset greatest(page_offset, 0);
end $$;

-- Người dùng mới đăng ký cho bảng ở Dashboard.
create function public.admin_recent_users(lim int default 10)
returns table (
  id uuid, display_name text, role text, created_at timestamptz, review_count bigint, email_masked text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select u.id, u.display_name, u.role, u.created_at, u.review_count, u.email_masked
      from public.admin_users('', least(greatest(lim, 1), 100), 0) u;
end $$;

revoke execute on function public.admin_stats(), public.admin_click_stats(int), public.admin_users(text, int, int), public.admin_recent_users(int)
  from public, anon, authenticated;
grant execute on function public.admin_stats(), public.admin_click_stats(int), public.admin_users(text, int, int), public.admin_recent_users(int)
  to authenticated, service_role;
