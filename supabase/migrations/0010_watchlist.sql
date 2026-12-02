-- T34: Watchlist có trạng thái. Bảng watchlist đã có từ 0001 (user_id, film_id, added_at) cùng luật RLS đọc, thêm, xóa
-- dòng của mình (0002), nhưng chưa có trạng thái và chưa sửa được. Migration này chỉ bổ sung, không tạo lại bảng.
-- Dòng đã có (nếu có) mang trạng thái 'want'. Người dùng đã đăng nhập gọi thẳng được API Supabase nên ràng buộc ở database.

alter table watchlist
  add column state text not null default 'want',
  add column updated_at timestamptz not null default now(),
  add constraint watchlist_state_check check (state in ('want', 'watching', 'watched'));

-- Xóa phim thì xóa dòng theo (phía người dùng đã có từ 0002).
alter table watchlist
  drop constraint watchlist_film_id_fkey,
  add constraint watchlist_film_id_fkey foreign key (film_id) references films(id) on delete cascade;

create index watchlist_user_state_idx on watchlist (user_id, state, updated_at desc);

create function public.watchlist_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger watchlist_touch before update on watchlist
  for each row execute function public.watchlist_touch();

-- Cột được ghi: thêm dòng kèm trạng thái; sửa chỉ đổi được trạng thái (user_id, film_id không đổi được).
grant insert (state) on watchlist to authenticated;
grant update (state) on watchlist to authenticated;
create policy "own update" on watchlist for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
