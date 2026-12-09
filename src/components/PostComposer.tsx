"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { createPost } from "@/app/actions";
import { POST_MAX, POST_MIN, POST_OFF_MESSAGE } from "@/lib/community";
import type { FilmOption } from "@/lib/data/community";
import { useAuth } from "@/store/auth";
import { useCanPost } from "./useCanPost";
import { useProfile } from "./useProfile";

/** Ô soạn bài: khách và tài khoản chưa có tên thấy lời nhắc thay cho ô nhập. Luật thật do server và database ép. */
export function PostComposer({ films, defaultFilm }: { films: FilmOption[]; defaultFilm?: string }) {
  const user = useAuth((s) => s.user);
  const profile = useProfile(user);
  const canPost = useCanPost();
  const [state, action, pending] = useActionState(createPost, {});
  const [length, setLength] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  // Mỗi lần gửi trả về một đối tượng mới; chỉ xóa ô nhập khi đăng xong.
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (user === undefined) return <div className="card mb-3 h-[132px]" aria-hidden />;
  if (user === null) {
    return (
      <p className="card mb-3 p-4 text-sm text-fg2">
        <Link href="/dang-nhap?next=%2Fcong-dong" className="font-semibold text-blue hover:underline">
          Đăng nhập
        </Link>{" "}
        để chia sẻ cảm nhận và bấm thích bài của người khác.
      </p>
    );
  }
  if (profile && !profile.name) {
    return (
      <p className="card mb-3 p-4 text-sm text-fg2">
        Bạn cần đặt tên hiển thị trước khi đăng bài.{" "}
        <Link href="/ca-nhan" className="font-semibold text-blue hover:underline">
          Đặt tên ở trang cá nhân
        </Link>
        .
      </p>
    );
  }
  if (canPost === false) return <p className="card mb-3 p-4 text-sm text-fg2">{POST_OFF_MESSAGE}</p>;

  // Gửi bằng startTransition để React không xóa ô nhập khi bị từ chối.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };

  return (
    <form ref={formRef} onSubmit={onSubmit} onReset={() => setLength(0)} className="card mb-3 p-3" aria-label="Đăng bài">
      <label htmlFor="post-body" className="sr-only">
        Nội dung bài đăng
      </label>
      <textarea
        id="post-body"
        name="body"
        required
        minLength={POST_MIN}
        maxLength={POST_MAX}
        rows={3}
        placeholder="Chia sẻ cảm nhận... dùng #hashtag để gắn chủ đề nhé!"
        onChange={(e) => setLength(e.target.value.length)}
        className="field mb-2 min-h-[84px] resize-y"
      />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="post-film" className="sr-only">
          Gắn phim
        </label>
        <select id="post-film" name="film_id" defaultValue={defaultFilm ?? ""} className="field min-h-[44px] w-auto max-w-[14rem] text-xs">
          <option value="">Không gắn phim</option>
          {films.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </select>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-fg2">
          <input type="checkbox" name="spoiler" className="h-4 w-4" /> Có tiết lộ nội dung
        </label>
        <span className="ml-auto text-xs text-fg3" aria-live="off">
          {length}/{POST_MAX}
        </span>
        <button type="submit" className="btn-gold" disabled={pending}>
          {pending ? "Đang đăng..." : "Đăng"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-crimson">
          {state.error}
        </p>
      )}
    </form>
  );
}
