import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleView } from "@/components/ArticleView";
import { JsonLd } from "@/components/JsonLd";
import { NewsCard } from "@/components/NewsCard";
import { getNews, relatedNews } from "@/lib/data/news";
import { newsEnabled } from "@/lib/features";
import { newsArticleJsonLd } from "@/lib/jsonld";
import { newsExcerpt } from "@/lib/news";

export const revalidate = 300;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getNews((await params).slug);
  if (!article) return { title: "Không tìm thấy bài viết" };
  const description = newsExcerpt(article);
  return {
    title: `${article.title} - Tin tức`,
    description,
    alternates: { canonical: `/tin-tuc/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.title,
      description,
      url: `/tin-tuc/${article.slug}`,
      publishedTime: article.published_at,
      modifiedTime: article.updated_at,
      images: article.cover_url ? [article.cover_url] : undefined,
    },
  };
}

export default async function NewsArticlePage({ params }: Props) {
  if (!newsEnabled()) notFound();
  const article = await getNews((await params).slug);
  if (!article) notFound();
  const related = await relatedNews(article.category, article.id, 3);
  return (
    <div className="wrap">
      <JsonLd data={newsArticleJsonLd(article)} />
      <p className="mx-auto mb-4 max-w-3xl text-sm">
        <Link href="/tin-tuc" prefetch={false} className="font-medium text-goldtext">
          ← Tin tức điện ảnh
        </Link>
      </p>
      <ArticleView
        title={article.title}
        category={article.category}
        publishedAt={article.published_at}
        authorName={article.author_name}
        excerpt={article.excerpt}
        body={article.body}
        coverUrl={article.cover_url}
        tags={article.tags}
        sourceName={article.source_name}
        sourceUrl={article.source_url}
        slug={article.slug}
      />
      {related.length > 0 && (
        <section aria-label="Bài cùng thể loại" className="mx-auto mt-10 max-w-5xl">
          <h2 className="sec-title mb-3">Bài cùng thể loại</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {related.map((n) => (
              <NewsCard key={n.id} item={n} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
