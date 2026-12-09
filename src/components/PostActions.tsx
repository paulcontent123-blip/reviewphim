"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import useSWR from "swr";
import { deleteMyPost, togglePostLike } from "@/app/actions";
import { communityHref, POST_OFF_MESSAGE } from "@/lib/community";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "@/store/auth";
import { ReportPost } from "./ReportPost";
import { ShareButton } from "./ShareButton";
import { useCanPost } from "./useCanPost";

// Hành động dạng chữ nhỏ không viền như demo; vùng bấm vẫn cao 44px.
const ACT = "inline-flex min-h-[44px] items-center gap-1 px-2 text-[11.5px] text-fg3 transition-colors hover:text-goldtext disabled:opacity-50";

/** Thích, chia sẻ, xóa bài của mình. Trạng thái "đã thích" đọc theo phiên người dùng nên bài vẫn lưu cache được. */
export function PostActions({ postId, authorId, likes, createdAt, hideShare, onEdit }: { postId: string; authorId: string; likes: number; createdAt: string; hideShare?: boolean; onEdit?: () => void }) {
  const user = useAuth((s) => s.user);
  const canPost = useCanPost();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const { data: liked = false, mutate } = useSWR(user ? ["post-like", postId, user.id] : null, async ([, id, uid]) => {
    const { data } = await browserClient()!.from("post_likes").select("post_id").eq("post_id", id).eq("user_id", uid).maybeSingle();
    return Boolean(data);
  });
  const mine = user?.id === authorId;

  const toggle = () =>
    start(async () => {
      if (!user) return;
      const res = await togglePostLike(postId, !liked);
      setError(res.error);
      if (res.ok) {
        await mutate(!liked, { revalidate: false });
      }
    });

  const remove = () =>
    start(async () => {
      if (!confirm("Xóa bài đăng này?")) return;
      const res = await deleteMyPost(postId);
      setError(res.error);
    });

  // Số lượt thích lấy từ server: bấm xong trang được làm mới cùng lượt phản hồi. Mốc +1 mili giây để bài này đứng đầu trang khi mở link chia sẻ.
  const sharePath = communityHref({ before: new Date(Date.parse(createdAt) + 1).toISOString() });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-1">
        {user === null ? (
          <Link href="/dang-nhap?next=%2Fcong-dong" className={ACT} aria-label={`Thích (${likes})`} prefetch={false}>
            <span aria-hidden>🤍</span> {likes}
          </Link>
        ) : (
          <button type="button" className={`${ACT} ${liked ? "text-crimson" : ""}`} aria-label={`Thích (${likes})`} disabled={pending || (!liked && canPost === false)} aria-pressed={liked} onClick={toggle}>
            <span aria-hidden>{liked ? "❤️" : "🤍"}</span> {likes}
          </button>
        )}
        {!hideShare && <ShareButton title="Bài trên Cộng đồng ReviewPhim" path={sharePath} className={ACT} statusClass="text-fg3" label="↗ Chia sẻ" />}
        {!hideShare && <ReportPost postId={postId} authorId={authorId} />}
        {mine && (
          <div className="ml-auto flex items-center">
            {onEdit && (
              <button type="button" className={ACT} disabled={pending} onClick={onEdit}>
                Sửa
              </button>
            )}
            <button type="button" className={`${ACT} text-crimson`} disabled={pending} onClick={remove}>
              Xóa
            </button>
          </div>
        )}
      </div>
      {!liked && canPost === false && <p className="mt-1 text-xs text-fg3">{POST_OFF_MESSAGE}</p>}
      {error && (
        <p role="alert" className="mt-1 text-sm text-crimson">
          {error}
        </p>
      )}
    </div>
  );
}
