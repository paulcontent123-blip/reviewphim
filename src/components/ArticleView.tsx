import Link from "next/link";
import { categoryByKey, readMinutes } from "@/lib/news";
import { formatDate } from "@/lib/text";
import { Markdown } from "./Markdown";
import { NewsCover } from "./NewsCover";
import { ShareButton } from "./ShareButton";

export interface ArticleViewProps {
  title: string;
  category: string;
  /** Ngày đăng; xem trước bài nháp chưa có ngày thì để null. */
  publishedAt: string | null;
  authorName: string;
  excerpt: string;
  body: string;
  coverUrl: string | null;
  tags: string[];
  sourceName: string | null;
  sourceUrl: string | null;
  /** Xem trước trong trang quản trị: không có nút chia sẻ và liên kết thẻ. */
  preview?: boolean;
  slug?: string;
}

/** Nội dung trang bài; dùng cho trang công khai và xem trước của admin. Markdown không nhận HTML thô và ảnh. */
export function ArticleView({ title, category, publishedAt, authorName, excerpt, body, coverUrl, tags, sourceName, sourceUrl, preview, slug }: ArticleViewProps) {
  const cat = categoryByKey(category);
  const host = sourceUrl && URL.canParse(sourceUrl) ? new URL(sourceUrl).hostname.replace(/^www\./, "") : null;
  return (
    <article className="mx-auto max-w-3xl">
      <p className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        {cat && (
          <Link href={`/tin-tuc?muc=${cat.key}`} prefetch={false} className="rounded px-2 py-0.5 font-bold uppercase text-white" style={{ background: cat.color }}>
            {cat.label}
          </Link>
        )}
        <span className="text-fg3">
          {publishedAt ? formatDate(publishedAt) : "Chưa đăng"} · {authorName} · {readMinutes(body)} phút đọc
        </span>
      </p>
      <h1 className="font-display text-3xl font-bold leading-tight">{title}</h1>
      {excerpt && <p className="mt-3 text-base leading-relaxed text-fg2">{excerpt}</p>}
      {coverUrl && <NewsCover category={category} src={coverUrl} label={false} className="mt-5 aspect-video w-full rounded-xl" />}
      <div className="mt-6">
        <Markdown text={body} />
      </div>
      {tags.length > 0 && (
        <ul aria-label="Thẻ" className="mt-6 flex flex-wrap gap-2">
          {tags.map((t) => (
            <li key={t}>
              {preview ? (
                <span className="chip">#{t}</span>
              ) : (
                <Link href={`/tin-tuc?the=${encodeURIComponent(t)}`} prefetch={false} className="chip">
                  #{t}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
      {sourceUrl && (
        <p className="mt-5 text-sm text-fg3">
          Nguồn:{" "}
          <a href={sourceUrl} target="_blank" rel="noopener nofollow" className="font-medium text-goldtext underline">
            {sourceName || host}
          </a>
        </p>
      )}
      {!preview && slug && (
        <div className="mt-6 flex items-center gap-3 border-t border-line pt-4">
          <ShareButton title={title} path={`/tin-tuc/${slug}`} className="btn-ghost" statusClass="text-fg3" />
        </div>
      )}
    </article>
  );
}
