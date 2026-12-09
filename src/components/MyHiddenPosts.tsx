"use client";

import useSWR from "swr";
import { splitHashtags } from "@/lib/community";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "@/store/auth";
import { PostActions } from "./PostActions";

/** Bài của chính mình đang bị quản trị ẩn: chỉ chủ bài thấy, kèm nhãn (R7e). Đọc theo phiên nên không làm trang mất cache. */
export function MyHiddenPosts() {
  const user = useAuth((s) => s.user);
  const { data } = useSWR(user ? ["my-hidden-posts", user.id] : null, async ([, uid]) => {
    const { data } = await browserClient()!.from("post_feed").select("id,body,likes,created_at,author_id").eq("author_id", uid).eq("status", "hidden").order("created_at", { ascending: false }).limit(10);
    return (data ?? []) as { id: string; body: string; likes: number; created_at: string; author_id: string }[];
  });
  if (!data?.length) return null;
  return (
    <section aria-label="Bài của bạn đang bị ẩn" className="mb-3 space-y-3">
      {data.map((p) => (
        <article key={p.id} className="card border-crimson/40 p-4">
          <p className="mb-2 text-xs font-semibold text-crimson">Đang bị ẩn: chỉ mình bạn thấy bài này</p>
          <p className="mb-3 whitespace-pre-line break-words text-sm text-fg2">{splitHashtags(p.body).map((x) => x.text).join("")}</p>
          <PostActions postId={p.id} authorId={p.author_id} likes={p.likes} createdAt={p.created_at} hideShare />
        </article>
      ))}
    </section>
  );
}
