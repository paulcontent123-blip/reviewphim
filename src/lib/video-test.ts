// T44: trang thử video. Chỉ nhận đúng định dạng để biến môi trường sai không tạo ra link lạ.
export type TestEpisode = { number: number; id: string; src: string };

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function testEpisodes(library: string | undefined, ids: string | undefined): TestEpisode[] {
  const lib = library?.trim() ?? "";
  if (!/^\d+$/.test(lib)) return [];
  return (ids ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => GUID.test(id))
    .map((id, i) => ({ number: i + 1, id, src: `https://iframe.mediadelivery.net/embed/${lib}/${id}` }));
}
