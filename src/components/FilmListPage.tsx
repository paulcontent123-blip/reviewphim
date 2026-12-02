import { listFilms } from "@/lib/data";
import type { ListPage } from "@/lib/list-pages";
import { FilmGrid } from "./FilmRow";

/** Khung chung của các trang danh sách phim (T28). */
export async function FilmListPage({ page }: { page: ListPage }) {
  const films = await listFilms({ ...page.query });
  return (
    <div className="wrap">
      <h1 className="mb-5 font-display text-2xl font-bold">{page.title}</h1>
      <FilmGrid films={films} empty={page.empty} />
    </div>
  );
}
