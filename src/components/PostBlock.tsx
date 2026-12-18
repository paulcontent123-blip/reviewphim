"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { updateMyPost } from "@/app/actions";
import { communityHref, POST_MAX, POST_MIN, splitHashtags } from "@/lib/community";
import { PostActions } from "./PostActions";
import { PostImages } from "./PostImages";
import { Spoiler } from "./Spoiler";

function Body({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-line break-words text-[13px] leading-relaxed text-fg2">
      {splitHashtags(text).map((part, i) =>
        part.tag ? (
          <Link key={i} href={communityHref({ tag: part.tag })} className="font-medium text-blue hover:underline" prefetch={false}>
            {part.text}
          </Link>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}

/** Nội dung bài và hàng hành động; chủ bài bấm "Sửa" thì nội dung thành ô sửa (nội dung, Spoiler). */
export function PostBlock({ id, body, spoiler, authorId, likes, createdAt, images, authorName = "người xem" }: { id: string; body: string; spoiler: boolean; authorId: string; likes: number; createdAt: string; images?: string[]; authorName?: string }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(body);
  const [spoil, setSpoil] = useState(spoiler);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const open = () => {
    // Mở lại luôn bắt đầu từ nội dung đang lưu.
    setText(body);
    setSpoil(spoiler);
    setError(undefined);
    setEditing(true);
  };
  const save = () =>
    start(async () => {
      const res = await updateMyPost(id, text, spoil);
      if (res.ok) setEditing(false);
      else setError(res.error);
    });

  if (editing) {
    return (
      <form
        aria-label="Sửa bài"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label htmlFor={`edit-${id}`} className="sr-only">
          Nội dung bài đăng
        </label>
        <textarea id={`edit-${id}`} value={text} onChange={(e) => setText(e.target.value)} required minLength={POST_MIN} maxLength={POST_MAX} rows={3} className="field mb-2 min-h-[84px] resize-y" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-[11px] text-fg2">
            <input type="checkbox" checked={spoil} onChange={(e) => setSpoil(e.target.checked)} className="h-4 w-4" />
            <span aria-hidden>🚨 </span>Spoiler
          </label>
          <div className="flex items-center gap-2">
            <span className="text-xs text-fg3">
              {text.length}/{POST_MAX}
            </span>
            <button type="button" className="btn-ghost !min-h-[44px]" disabled={pending} onClick={() => setEditing(false)}>
              Hủy
            </button>
            <button type="submit" className="btn-gold !min-h-[44px] !px-4" disabled={pending}>
              {pending ? "Đang lưu..." : "Lưu"}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-crimson">
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <>
      <div className="mb-1">
        {spoiler ? (
          <Spoiler>
            <Body text={body} />
            <PostImages paths={images} author={authorName} />
          </Spoiler>
        ) : (
          <>
            <Body text={body} />
            <PostImages paths={images} author={authorName} />
          </>
        )}
      </div>
      <PostActions postId={id} authorId={authorId} likes={likes} createdAt={createdAt} onEdit={open} />
    </>
  );
}
