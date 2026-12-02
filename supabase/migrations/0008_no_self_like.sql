-- T14: tác giả không tự bấm "Hữu ích" cho bài của mình (Q11, quyết định tạm của người phát triển).
-- Phải ép ở database vì người dùng đã đăng nhập gọi thẳng được API Supabase.

-- Xóa lượt tự bấm đã có. Trigger review_likes_refresh đếm lại reviews.likes sau khi xóa.
delete from review_likes l
  using reviews r
 where r.id = l.review_id and r.author_id = l.user_id;

-- Dùng trigger thay vì policy: tác giả có thể đang có bài bị ẩn, policy đọc bảng reviews sẽ không thấy bài đó;
-- trigger cũng cho thông báo lỗi riêng (self_like) để giao diện báo đúng.
create function public.review_likes_no_self() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.reviews r where r.id = new.review_id and r.author_id = new.user_id) then
    raise exception 'self_like' using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- after insert: kiểm tra quyền hàng (RLS) chạy trước, nên người mạo danh vẫn nhận lỗi row-level security như cũ;
-- lỗi ở đây hủy cả câu lệnh nên lượt bấm không được lưu.
create trigger review_likes_no_self after insert on review_likes
  for each row execute function public.review_likes_no_self();
