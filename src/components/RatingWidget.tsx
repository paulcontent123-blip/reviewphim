"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import useSWR from "swr";
import { deleteMyReview, rateFilm } from "@/app/actions";
import { CONTENT_OFF_MESSAGE } from "@/lib/content";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "@/store/auth";
import { useCanPost } from "./useCanPost";
import { WriteReviewLink } from "./WriteReviewLink";

export function RatingWidget({ filmId, filmSlug }: { filmId: string; filmSlug: string }) {
  const user = useAuth((s) => s.user);
  const canPost = useCanPost();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const { data: mine, mutate } = useSWR(user ? ["my-score", filmId, user.id] : null, async ([, film, uid]) => {
    const { data } = await browserClient()!.from("reviews").select("score,has_content").eq("film_id", film).eq("author_id", uid).maybeSingle();
    // hasContent: lượt chấm này đã kèm bài viết hay chỉ có điểm.
    return data ? { score: data.score as number, hasContent: Boolean(data.has_content) } : null;
  });

  const rate = (n: number) =>
    start(async () => {
      const res = await rateFilm(filmId, filmSlug, n);
      setError(res.error);
      if (res.ok) await mutate({ score: n, hasContent: mine?.hasContent ?? false }, { revalidate: false });
    });

  // Chỉ dùng khi lượt chấm chưa kèm bài; có bài thì xóa ở trang sửa review (T13).
  const remove = () =>
    start(async () => {
      const res = await deleteMyReview(filmId, filmSlug, true);
      setError(res.error);
      if (res.ok) await mutate(null, { revalidate: false });
    });

  return (
    <section className="card p-4">
      <h2 className="sec-title mb-2">Chấm điểm phim này</h2>
      {/* Giữ chỗ khi chưa biết trạng thái công tắc, tránh hiện nút rồi lại ẩn. */}
      {canPost === undefined && <div className="min-h-[96px]" aria-hidden />}
      {canPost === false && <p className="text-sm text-fg2">{CONTENT_OFF_MESSAGE}</p>}
      {canPost && (
        <>
          {user ? (
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Chọn điểm">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={pending}
                  aria-pressed={mine?.score === n}
                  onClick={() => rate(n)}
                  className={`h-11 rounded-md border text-sm font-bold ${mine?.score === n ? "border-goldtext bg-goldtext text-white" : "border-line bg-bg3"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-fg2">
              <Link href={`/dang-nhap?next=/phim/${filmSlug}`} className="font-semibold text-blue underline">
                Đăng nhập
              </Link>{" "}
              để chấm điểm.
            </p>
          )}
          <WriteReviewLink filmSlug={filmSlug} className="btn-ghost mt-3 w-full" />
        </>
      )}
      {/* Xóa dữ liệu của mình vẫn được khi công tắc nội dung tắt. */}
      {user && mine && canPost !== undefined && (
        <div className="mt-3">
          {mine.hasContent ? (
            <Link href={`/phim/${filmSlug}/viet-review`} className="btn-ghost w-full" prefetch={false}>
              Sửa hoặc xóa review của bạn
            </Link>
          ) : (
            <button type="button" className="btn-ghost w-full text-crimson" disabled={pending} onClick={remove}>
              Xóa điểm của tôi
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-crimson">
          {error}
        </p>
      )}
    </section>
  );
}
