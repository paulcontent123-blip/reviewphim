import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FilmListPage } from "@/components/FilmListPage";
import { watchEnabled } from "@/lib/features";
import { LIST_PAGES } from "@/lib/list-pages";

const page = LIST_PAGES["xem-truc-tuyen"];

export const revalidate = 300;
export const metadata: Metadata = { title: page.title, description: page.description, alternates: { canonical: page.path } };

export default function ListPage() {
  if (!watchEnabled()) notFound();
  return <FilmListPage page={page} />;
}
