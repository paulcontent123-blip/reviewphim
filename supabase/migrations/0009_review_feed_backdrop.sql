-- T27: thẻ "Review nổi bật" ở trang chủ dùng ảnh nền (backdrop) của phim làm ảnh bìa.
-- Cột mới phải nằm cuối danh sách thì create or replace view mới chấp nhận. Giữ nguyên điều kiện lọc, security_invoker và quyền của 0006.
create or replace view review_feed with (security_invoker = true) as
select r.id, r.slug, r.title, public.review_body(r.id) as content, r.score, r.spoiler, r.tags, r.likes, r.published_at,
       r.film_id, f.slug as film_slug, f.title as film_title, f.poster_url as film_poster_url,
       f.genres as film_genres, f.year as film_year,
       coalesce(p.display_name, p.username) as author_name, p.avatar_url as author_avatar_url, p.role as author_role,
       not public.can_read_review(r.id) as locked,
       f.backdrop_url as film_backdrop_url
  from reviews r
  join films f on f.id = r.film_id
  join profiles p on p.id = r.author_id
 where r.status = 'published' and r.has_content;
