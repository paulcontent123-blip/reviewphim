-- T45: trang Cài đặt và Analytics của quản trị. Chỉ thêm hàm, không đổi bảng.
-- Mọi hàm kiểm quyền admin bên trong (cùng cách 0007) và không cấp cho khách.

create function public.admin_settings()
returns table (ugc_enabled boolean, premium_enabled boolean, guest_free_reviews int, member_free_reviews int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select s.ugc_enabled, s.premium_enabled, s.guest_free_reviews, s.member_free_reviews from public.site_settings s;
end $$;

create function public.admin_save_settings(ugc boolean, premium boolean, guest int, member int)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if ugc is null or premium is null or guest is null or member is null
     or guest not between 0 and 1000 or member not between 0 and 1000 then
    raise exception 'invalid_settings' using errcode = '22023';
  end if;
  update public.site_settings s
     set ugc_enabled = ugc, premium_enabled = premium, guest_free_reviews = guest, member_free_reviews = member
   where s.id;
end $$;

-- Mỗi ngày một dòng (giờ Việt Nam), mới nhất trước, ngày không có gì vẫn hiện số 0.
create function public.admin_daily_stats(days int default 7)
returns table (day date, new_users bigint, new_reviews bigint, clicks bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    with d as (
      select today - n as day,
             ((today - n)::timestamp at time zone 'Asia/Ho_Chi_Minh') as from_at,
             ((today - n + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh') as to_at
        from generate_series(0, least(greatest(days, 1), 365) - 1) n
    )
    select d.day,
           (select count(*) from public.profiles p where p.created_at >= d.from_at and p.created_at < d.to_at),
           (select count(*) from public.reviews r where r.content is not null and r.published_at >= d.from_at and r.published_at < d.to_at),
           (select count(*) from public.affiliate_clicks c where c.clicked_at >= d.from_at and c.clicked_at < d.to_at)
      from d
     order by d.day desc;
end $$;

-- Cùng khoảng ngày với admin_daily_stats.
create function public.admin_top_clicked_films(days int default 7, lim int default 10)
returns table (film_slug text, film_title text, clicks bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  since timestamptz := (((now() at time zone 'Asia/Ho_Chi_Minh')::date - (least(greatest(days, 1), 365) - 1))::timestamp) at time zone 'Asia/Ho_Chi_Minh';
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select f.slug, f.title, count(*)
      from public.affiliate_clicks c
      join public.films f on f.id = c.film_id
     where c.clicked_at >= since
     group by f.id, f.slug, f.title
     order by count(*) desc, f.title
     limit least(greatest(lim, 1), 100);
end $$;

revoke execute on function public.admin_settings(), public.admin_save_settings(boolean, boolean, int, int),
  public.admin_daily_stats(int), public.admin_top_clicked_films(int, int) from public, anon, authenticated;
grant execute on function public.admin_settings(), public.admin_save_settings(boolean, boolean, int, int),
  public.admin_daily_stats(int), public.admin_top_clicked_films(int, int) to authenticated, service_role;
