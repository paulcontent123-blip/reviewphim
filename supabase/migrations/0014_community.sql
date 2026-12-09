-- T40: trang Cộng đồng (bản đầu): bài đăng ngắn, hashtag, thích, trending, top reviewer, kiểm duyệt.
-- Người dùng đã đăng nhập gọi thẳng được API Supabase nên mọi luật nằm ở database.

create table posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  film_id uuid references films(id) on delete set null,
  body text not null check (char_length(body) between 3 and 1000),
  spoiler boolean not null default false,
  hashtags text[] not null default '{}',
  likes int not null default 0,
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now()
);
create index posts_published_idx on posts (created_at desc) where status = 'published';
create index posts_hashtags_idx on posts using gin (hashtags);
create index posts_author_idx on posts (author_id, created_at);
create index posts_film_idx on posts (film_id) where film_id is not null;

create table post_likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index post_likes_post_idx on post_likes (post_id);

-- Trước khi thêm: tên hiển thị, không liên kết, tối đa 5 bài mỗi giờ; hashtag do database tính.
-- Các luật về người dùng chỉ áp cho vai trò authenticated, để service_role và SQL Editor vẫn nhập liệu được.
create function public.posts_before_insert() returns trigger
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
  new.hashtags := coalesce((
    select array_agg(t order by first_pos)
      from (
        select m[1] as t, min(ord) as first_pos
          from regexp_matches(lower(new.body), '(?:^|[^a-z0-9_#])#([a-z0-9_]{2,30})(?![a-z0-9_])', 'g')
               with ordinality as r(m, ord)
         group by m[1]
         order by min(ord)
         limit 5
      ) s
  ), '{}');
  new.status := 'published';
  new.likes := 0;
  return new;
end $$;
create trigger posts_before_insert before insert on posts
  for each row execute function public.posts_before_insert();

create function public.refresh_post_likes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target uuid := case when tg_op = 'DELETE' then old.post_id else new.post_id end;
begin
  update public.posts p
     set likes = (select count(*) from public.post_likes l where l.post_id = target)
   where p.id = target;
  return null;
end $$;
create trigger post_likes_refresh after insert or delete on post_likes
  for each row execute function public.refresh_post_likes();

alter table posts enable row level security;
alter table post_likes enable row level security;
revoke all on posts, post_likes from anon, authenticated;
grant all on posts, post_likes to service_role;

grant select on posts to anon, authenticated;
grant insert (author_id, film_id, body, spoiler) on posts to authenticated;
grant delete on posts to authenticated;
create policy "read published or own" on posts for select to anon, authenticated
  using (status = 'published' or author_id = (select auth.uid()));
create policy "own insert" on posts for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.can_post_content()));
create policy "own delete" on posts for delete to authenticated using (author_id = (select auth.uid()));

grant select, delete on post_likes to authenticated;
grant insert (user_id, post_id) on post_likes to authenticated;
create policy "own read" on post_likes for select to authenticated using (user_id = (select auth.uid()));
create policy "own insert" on post_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.can_post_content())
              and exists (select 1 from public.posts p where p.id = post_id));
create policy "own delete" on post_likes for delete to authenticated using (user_id = (select auth.uid()));

-- Danh sách bài kèm tác giả và phim gắn kèm (cùng cách với review_feed).
create view post_feed with (security_invoker = true) as
select po.id, po.body, po.spoiler, po.hashtags, po.likes, po.status, po.created_at, po.author_id, po.film_id,
       coalesce(p.display_name, p.username) as author_name, p.role as author_role,
       f.slug as film_slug, f.title as film_title
  from posts po
  join profiles p on p.id = po.author_id
  left join films f on f.id = po.film_id;
grant select on post_feed to anon, authenticated, service_role;

-- ---------------------------------------------------------------- Trending, top reviewer

create function public.trending_hashtags(days int default 7, lim int default 5)
returns table (tag text, posts bigint)
language sql stable security definer set search_path = '' as $$
  select h as tag, count(*) as posts
    from public.posts po, unnest(po.hashtags) as h
   where po.status = 'published'
     and po.created_at > now() - make_interval(days => least(greatest(days, 1), 365))
   group by h
   order by count(*) desc, h
   limit least(greatest(lim, 1), 50)
$$;

-- Chỉ trả tên hiển thị, không trả id hay email.
create function public.top_reviewers(days int default 7, lim int default 3)
returns table (display_name text, reviews bigint)
language sql stable security definer set search_path = '' as $$
  select p.display_name, count(*) as reviews
    from public.reviews r
    join public.profiles p on p.id = r.author_id
   where r.status = 'published' and r.content is not null and p.display_name is not null
     and r.published_at > now() - make_interval(days => least(greatest(days, 1), 365))
   group by p.display_name
   order by count(*) desc, p.display_name
   limit least(greatest(lim, 1), 50)
$$;

revoke execute on function public.trending_hashtags(int, int), public.top_reviewers(int, int) from public;
grant execute on function public.trending_hashtags(int, int), public.top_reviewers(int, int) to anon, authenticated, service_role;

-- ---------------------------------------------------------------- Quản trị

create function public.admin_posts(only_status text, page_size int default 20, page_offset int default 0)
returns table (
  id uuid, body text, spoiler boolean, hashtags text[], likes int, status text, created_at timestamptz,
  author_name text, film_slug text, film_title text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return query
    select po.id, po.body, po.spoiler, po.hashtags, po.likes, po.status, po.created_at,
           coalesce(p.display_name, p.username), f.slug, f.title
      from public.posts po
      join public.profiles p on p.id = po.author_id
      left join public.films f on f.id = po.film_id
     where po.status = only_status
     order by po.created_at desc, po.id
     limit least(greatest(page_size, 1), 100) offset greatest(page_offset, 0);
end $$;

create function public.set_post_status(target uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  update public.posts set status = new_status where id = target;
  if not found then
    raise exception 'post_not_found' using errcode = 'P0002';
  end if;
end $$;

revoke execute on function public.admin_posts(text, int, int), public.set_post_status(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_posts(text, int, int), public.set_post_status(uuid, text) to authenticated, service_role;
