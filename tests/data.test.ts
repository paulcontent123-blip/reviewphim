import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { countReviews, hasWatchOptions, listFilms, listReviews, listWatchPlatforms } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { FILMS } from "@/lib/data/sample";

// Chạy ngoài Next: server-only và react cache không có sẵn. Không cấu hình Supabase nên dùng dữ liệu mẫu.
vi.mock("server-only", () => ({}));
vi.mock("react", () => ({ cache: <T>(fn: T) => fn }));

describe("hasWatchOptions", () => {
  it("phim có link xem", async () => {
    const film = FILMS.find((f) => f.watch_options.length > 0)!;
    expect(await hasWatchOptions(film.id)).toBe(true);
  });
  it("phim chưa có link xem, hoặc không tồn tại", async () => {
    const film = FILMS.find((f) => f.watch_options.length === 0)!;
    expect(await hasWatchOptions(film.id)).toBe(false);
    expect(await hasWatchOptions("00000000-0000-4000-8000-000000000000")).toBe(false);
  });
});

describe("Top 10 ở dữ liệu mẫu", () => {
  it("phim 4 đánh giá không vào, phim 5 đánh giá vào", async () => {
    const film = FILMS.find((f) => f.vote_count >= 5)!;
    const before = film.vote_count;
    try {
      film.vote_count = 4;
      expect((await listFilms({ sort: "score", limit: 50 })).map((f) => f.id)).not.toContain(film.id);
      film.vote_count = 5;
      expect((await listFilms({ sort: "score", limit: 50 })).map((f) => f.id)).toContain(film.id);
    } finally {
      film.vote_count = before;
    }
  });
});

describe("dữ liệu mẫu cho Đang hot và Review nổi bật", () => {
  it("Đang hot: chỉ phim đủ 5 đánh giá, nhiều đánh giá nhất trước", async () => {
    const films = await listFilms({ sort: "votes", limit: 50 });
    expect(films.length).toBeGreaterThan(0);
    expect(films.every((f) => f.vote_count >= 5)).toBe(true);
    const votes = films.map((f) => f.vote_count);
    expect(votes).toEqual([...votes].sort((a, b) => b - a));
  });
  it("Review nổi bật: nhiều Hữu ích nhất trước", async () => {
    const reviews = await listReviews({ sort: "likes", limit: 4 });
    const likes = reviews.map((r) => r.likes);
    expect(likes).toEqual([...likes].sort((a, b) => b - a));
  });
});

describe("nền tảng xem phim của phim ở ảnh lớn", () => {
  it("trả các nền tảng của phim có link, rỗng với phim chưa có link hoặc không tồn tại", async () => {
    const withLinks = FILMS.find((f) => f.watch_options.length > 0)!;
    expect((await listWatchPlatforms(withLinks.id)).sort()).toEqual([...new Set(withLinks.watch_options.map((o) => o.platform))].sort());
    expect(await listWatchPlatforms(FILMS.find((f) => f.watch_options.length === 0)!.id)).toEqual([]);
    expect(await listWatchPlatforms("00000000-0000-4000-8000-000000000000")).toEqual([]);
  });
});

describe("sơ đồ trang web có các trang danh sách", () => {
  it("gồm các trang danh sách; /xem-truc-tuyen chỉ khi bật phần xem phim (T54)", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    for (const path of ["/dang-chieu", "/sap-chieu", "/dang-hot"]) expect(urls).toContain(siteUrl + path);
    expect(urls).not.toContain(siteUrl + "/xem-truc-tuyen");
    vi.stubEnv("NEXT_PUBLIC_WATCH_ENABLED", "true");
    expect((await sitemap()).map((e) => e.url)).toContain(siteUrl + "/xem-truc-tuyen");
    vi.unstubAllEnvs();
  });
  it("gồm trang từng loại phim", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    for (const slug of ["rap", "viet", "au-my", "phim-bo"]) expect(urls).toContain(`${siteUrl}/review/loai/${slug}`);
  });
});

describe("dữ liệu mẫu cho danh mục phim", () => {
  it("lọc theo quốc gia", async () => {
    expect((await listFilms({ country: "Việt Nam", limit: 50 })).length).toBe(FILMS.length);
    expect(await listFilms({ country: "Hàn Quốc", limit: 50 })).toEqual([]);
  });
  it("điểm cao nhất và nhiều đánh giá: sắp đúng, không đòi ngưỡng", async () => {
    const best = (await listFilms({ sort: "best", limit: 50 })).map((f) => f.site_score ?? -1);
    expect(best).toEqual([...best].sort((a, b) => b - a));
    const most = (await listFilms({ sort: "most", limit: 50 })).map((f) => f.vote_count);
    expect(most).toEqual([...most].sort((a, b) => b - a));
    expect(most.length).toBe(FILMS.length);
  });
  it("bài review xếp theo điểm, và đếm số bài", async () => {
    const scores = (await listReviews({ sort: "score", limit: 10 })).map((r) => r.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(await countReviews()).toBe((await listReviews({ limit: 100 })).length);
  });
});
