"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { createPost } from "@/app/actions";
import { POST_MAX, POST_MIN, POST_OFF_MESSAGE } from "@/lib/community";
import type { FilmOption } from "@/lib/data/community";
import { useAuth } from "@/store/auth";
import { useCanPost } from "./useCanPost";
import { useProfile } from "./useProfile";

// Nút chip nhỏ của demo; vùng bấm cao 44px (phần đệm), chữ nhỏ.
const CHIP = "inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-bg3 px-2.5 text-[11px] text-fg2 hover:border-gold hover:text-goldtext";
const CHIP_ON = "!border-gold !bg-[rgba(196,125,16,0.07)] !text-goldtext";

/** Ô soạn bài: khách và tài khoản chưa có tên thấy lời nhắc thay cho ô nhập. Luật thật do server và database ép. */
export function PostComposer({ films, defaultFilm }: { films: FilmOption[]; defaultFilm?: string }) {
  const user = useAuth((s) => s.user);
  const profile = useProfile(user);
  const canPost = useCanPost();
  const [state, action, pending] = useActionState(createPost, {});
  const [length, setLength] = useState(0);
  const [showFilm, setShowFilm] = useState(Boolean(defaultFilm));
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
        className="field mb-2 h-[70px] resize-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" aria-expanded={showFilm} onClick={() => setShowFilm((v) => !v)} className={`${CHIP} ${showFilm ? CHIP_ON : ""}`}>
            <span aria-hidden>🎬 </span>Gắn phim
          </button>
          <label className={`${CHIP} has-[:checked]:border-gold has-[:checked]:bg-[rgba(196,125,16,0.07)] has-[:checked]:text-goldtext has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue`}>
            <input type="checkbox" name="spoiler" className="sr-only" />
            <span aria-hidden>🚨 </span>Spoiler
          </label>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-fg3">
            {length}/{POST_MAX}
          </span>
          <button type="submit" className="btn-gold !min-h-[44px] !px-4" disabled={pending}>
            {pending ? "Đang đăng..." : "Đăng"}
          </button>
        </div>
      </div>
      {showFilm && (
        <div className="mt-2">
          <label htmlFor="post-film" className="sr-only">
            Gắn phim
          </label>
          <select id="post-film" name="film_id" defaultValue={defaultFilm ?? ""} className="field min-h-[44px] text-xs">
            <option value="">Không gắn phim</option>
            {films.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>
        </div>
      )}
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-crimson">
          {state.error}
        </p>
      )}
    </form>
  );
}
