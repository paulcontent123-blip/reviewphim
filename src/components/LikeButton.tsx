"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import { toggleLike } from "@/app/actions";
import { CONTENT_OFF_MESSAGE, SELF_LIKE_MESSAGE } from "@/lib/content";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "@/store/auth";
import { useCanPost } from "./useCanPost";

export function LikeButton({ reviewId, slug, likes }: { reviewId: string; slug: string; likes: number }) {
  const user = useAuth((s) => s.user);
  const canPost = useCanPost();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const { data, mutate } = useSWR(user ? ["like", reviewId, user.id] : null, async ([, id, uid]) => {
    const db = browserClient()!;
    const [mine, total, author] = await Promise.all([
      db.from("review_likes").select("review_id").eq("review_id", id).eq("user_id", uid).maybeSingle(),
      db.from("review_feed").select("likes").eq("id", id).maybeSingle(),
      db.from("reviews").select("author_id").eq("id", id).maybeSingle(),
    ]);
    return { liked: Boolean(mine.data), likes: (total.data?.likes as number | undefined) ?? likes, isAuthor: author.data?.author_id === uid };
  });
  const liked = data?.liked ?? false;
  const count = data?.likes ?? likes;
  // Tác giả không tự bấm cho bài của mình; database cũng chặn (T14).
  const isAuthor = data?.isAuthor ?? false;

  const toggle = () =>
    start(async () => {
      const res = await toggleLike(reviewId, slug, !liked);
      setError(res.error);
      if (res.ok) await mutate({ liked: !liked, likes: Math.max(0, count + (liked ? -1 : 1)), isAuthor }, { revalidate: false });
    });

  return (
    <div>
      {/* Đã bấm thì luôn bỏ được, kể cả khi công tắc nội dung tắt. */}
      <button type="button" className="btn-ghost" disabled={pending || isAuthor || (!liked && !canPost)} aria-pressed={liked} onClick={toggle}>
        {liked ? "♥" : "♡"} {count} Hữu ích
      </button>
      {isAuthor && <p className="mt-2 text-sm text-fg2">{SELF_LIKE_MESSAGE}</p>}
      {canPost === false && <p className="mt-2 text-sm text-fg2">{CONTENT_OFF_MESSAGE}</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-crimson">
          {error}
        </p>
      )}
    </div>
  );
}
