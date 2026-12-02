import type { Metadata } from "next";
import { FilmListPage } from "@/components/FilmListPage";
import { LIST_PAGES } from "@/lib/list-pages";

const page = LIST_PAGES["xem-truc-tuyen"];

export const revalidate = 300;
export const metadata: Metadata = { title: page.title, description: page.description, alternates: { canonical: page.path } };

export default function ListPage() {
  return <FilmListPage page={page} />;
}
