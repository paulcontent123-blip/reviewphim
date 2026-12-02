import { beforeEach, describe, expect, it, vi } from "vitest";
import { listFilms, listReviews } from "@/lib/data";

// Chế độ có Supabase: giả publicClient bằng chuỗi gọi ghi lại, để kiểm tra điều kiện của truy vấn.
const calls = vi.hoisted(() => [] as unknown[][]);
vi.mock("server-only", () => ({}));
vi.mock("react", () => ({ cache: <T>(fn: T) => fn }));
vi.mock("@/lib/env", () => ({ hasSupabase: true }));
vi.mock("@/lib/supabase/public", () => {
  type Chain = Record<string, (...args: unknown[]) => unknown>;
  const chain: Chain = {};
  for (const name of ["select", "eq", "gt", "gte", "contains", "ilike", "order"]) {
    chain[name] = (...args) => (calls.push([name, ...args]), chain);
  }
  chain.limit = async () => ({ data: [], error: null });
  return { publicClient: () => ({ from: () => chain }) };
});

describe("truy vấn Top 10", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("lọc phim từ 5 đánh giá trở lên", async () => {
    await listFilms({ sort: "score", limit: 10 });
    expect(calls).toContainEqual(["gte", "vote_count", 5]);
    expect(calls.some(([name]) => name === "gt")).toBe(false);
  });

  it("danh sách thường không lọc theo số đánh giá", async () => {
    await listFilms({ limit: 10 });
    expect(calls.some(([name]) => name === "gte" || name === "gt")).toBe(false);
  });
});

describe("khối Đang hot và Review nổi bật", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("Đang hot: phim đủ ngưỡng, nhiều đánh giá nhất đứng trước", async () => {
    await listFilms({ sort: "votes", limit: 12 });
    expect(calls).toContainEqual(["gte", "vote_count", 5]);
    const orders = calls.filter(([name]) => name === "order");
    expect(orders[0]).toEqual(["order", "vote_count", { ascending: false }]);
  });

  it("Review nổi bật: nhiều Hữu ích nhất đứng trước", async () => {
    await listReviews({ sort: "likes", limit: 2 });
    const orders = calls.filter(([name]) => name === "order");
    expect(orders[0]).toEqual(["order", "likes", { ascending: false }]);
  });

  it("Review mặc định vẫn xếp theo ngày đăng", async () => {
    await listReviews({ limit: 2 });
    const orders = calls.filter(([name]) => name === "order");
    expect(orders[0]).toEqual(["order", "published_at", { ascending: false }]);
  });
});

describe("danh mục phim ở trang /review", () => {
  beforeEach(() => {
    calls.length = 0;
  });
  const orders = () => calls.filter(([name]) => name === "order");

  it("lọc theo quốc gia và thể loại cùng lúc", async () => {
    await listFilms({ country: "Nhật Bản", genre: "Hoạt hình", limit: 12 });
    expect(calls).toContainEqual(["eq", "country", "Nhật Bản"]);
    expect(calls).toContainEqual(["contains", "genres", ["Hoạt hình"]]);
  });

  it("điểm cao nhất: không đòi ngưỡng 5 đánh giá, phim chưa có điểm đứng sau", async () => {
    await listFilms({ sort: "best", limit: 12 });
    expect(calls.some(([name]) => name === "gte" || name === "gt")).toBe(false);
    expect(orders()[0]).toEqual(["order", "site_score", { ascending: false, nullsFirst: false }]);
  });

  it("nhiều đánh giá: không đòi ngưỡng, nhiều đánh giá nhất trước", async () => {
    await listFilms({ sort: "most", limit: 12 });
    expect(calls.some(([name]) => name === "gte" || name === "gt")).toBe(false);
    expect(orders()[0]).toEqual(["order", "vote_count", { ascending: false }]);
  });

  it("bài review xếp theo điểm", async () => {
    await listReviews({ sort: "score", limit: 40 });
    expect(orders()[0]).toEqual(["order", "score", { ascending: false }]);
  });
});
