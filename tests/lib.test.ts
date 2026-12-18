import { describe, expect, it } from "vitest";
import { PARTNER_FORMS, PARTNER_TYPES, partnerEmail, partnerMailto, showPartner } from "@/lib/partner";
import * as community from "@/lib/community";
const { communityHref, COMMUNITY_MENU, parseBefore, postErrorMessage, POST_OFF_MESSAGE, splitHashtags } = community;
const parseCommunityMuc = community.parseMuc;
const parseCommunityTag = community.parseTag;
import { testEpisodes } from "@/lib/video-test";
import { castTerms, mergeFilms } from "@/lib/film-search";
import { sidebarNews } from "@/lib/news";
import { parseDays, parseSettings, parseTmdbRef, reportCsv, toCsv } from "@/lib/admin-report";
import { canPostContent, CONTENT_OFF_MESSAGE, isPostingOff } from "@/lib/content";
import { nameFormatError, nameSaveError, normalizeName } from "@/lib/display-name";
import { movieJsonLd, reviewJsonLd, serializeJsonLd } from "@/lib/jsonld";
import { LEGAL_PAGES, legalRobots, legalSitemapPaths } from "@/lib/legal";
import { FILMS, REVIEWS } from "@/lib/data/sample";
import { fullReview } from "@/lib/premium";
import { callbackDestination, CONFIRM_FAILED_MESSAGE, CONFIRMED_MESSAGE } from "@/lib/auth-callback";
import { hidesSiteChrome, isAuthPath, isProfilePath } from "@/lib/auth-pages";
import { showDemoSections } from "@/lib/demo-sections";
import { filmFacts, filmTags, heroTags, originalLine } from "@/lib/film-detail";
import { heroThumbs, pickHero, platformTag, thumbInfo } from "@/lib/home";
import { ADMIN_NAV, adminNavActive, formatCount, relativeTime } from "@/lib/admin-dashboard";
import { imagesEnabled, newsEnabled, watchEnabled } from "@/lib/features";
import { checkSourceImage, cleanImagePaths, fitSize, imagePath, imageUrl, isOwnImagePath, POST_IMAGE_ERRORS, POST_IMAGE_SOURCE_MAX } from "@/lib/post-images";
import { avatarLetter, navItems } from "@/lib/nav";
import { applyMarkdown, wordCount } from "@/lib/news-editor";
import { BULK_ACTIONS, featuredSplit, isBulkAction, isoToVnLocal, monthRange, NEWS_CATEGORIES, newsExcerpt, newsState, parseAdminNewsQuery, parseMuc, parseNewsForm, parseQuickEdit, parseTag, parseTags, parseThang, readMinutes, safeBack, newsSlug, vnLocalToIso } from "@/lib/news";
import { reviewStatusLabel, roleBadge, splitMyReviews } from "@/lib/profile";
import { episodeLine, groupByKind, parseTab, progressOf, viewHref, WL_TABS, WL_VIEWS } from "@/lib/watchlist";
import { LIST_PAGES } from "@/lib/list-pages";
import { parseReviewParams, REVIEW_CATEGORIES, reviewHref } from "@/lib/review-page";
import { defaultRole, loginDestination } from "@/lib/login-role";
import { isResetPath, newPasswordError, PASSWORD_MIN, RESET_PATH } from "@/lib/password";
import { isRanked, TOP_MIN_VOTES } from "@/lib/ranking";
import { excerpt, formatDateTime, initials, otherTitle, safeNext, slugify, smallBackdrop, smallPoster, starFill, unaccent, youtubeId } from "@/lib/text";
import { filmSlug, toCast, toFilm, withoutLocked } from "@/lib/tmdb";
import { config as sessionRefresh } from "@/proxy";

describe("text", () => {
  it("tạo slug tiếng Việt", () => {
    expect(slugify("Bố Già: Đặc Biệt!")).toBe("bo-gia-dac-biet");
    expect(unaccent("ĐƯỜNG")).toBe("duong");
  });
  it("cắt đoạn trích và bỏ Markdown", () => {
    expect(excerpt("**Hay** [link](https://x.y)")).toBe("Hay link");
    expect(excerpt("a ".repeat(200)).length).toBeLessThanOrEqual(160);
  });
  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/a\\b", "/\t/evil.com", "", null])(
    "chặn chuyển hướng ra ngoài: %s",
    (v) => expect(safeNext(v)).toBe("/"),
  );
  it("cho phép đường dẫn nội bộ", () => expect(safeNext("/phim/a?x=1")).toBe("/phim/a?x=1"));
  it("chỉ nhận link YouTube", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });
});

describe("tmdb", () => {
  const detail = {
    id: 5,
    title: "Bố Già",
    original_title: "Dad",
    release_date: "2021-03-05",
    overview: "",
    poster_path: "/p.jpg",
    genres: [{ id: 18 }, { id: 35 }],
    production_countries: [{ iso_3166_1: "VN" }],
    credits: { cast: [{ name: "A", character: "B", profile_path: null }], crew: [{ name: "Đ", job: "Director" }, { name: "X", job: "Writer" }] },
    videos: { results: [{ site: "Vimeo", type: "Trailer", key: "v" }, { site: "YouTube", type: "Trailer", key: "abc" }] },
    "watch/providers": { results: { VN: { flatrate: [{}] } } },
  };
  it("chuyển đúng cột, không bịa điểm IMDb", () => {
    const f = toFilm("movie", detail, null);
    expect(f).toMatchObject({
      title: "Bố Già", year: 2021, director: "Đ", genres: ["Hài", "Chính kịch"], country: "Việt Nam",
      status: "streaming", total_episodes: 1, synopsis: null,
      poster_url: "https://image.tmdb.org/t/p/w500/p.jpg", trailer_url: "https://www.youtube.com/watch?v=abc",
    });
    expect(f).not.toHaveProperty("imdb_score");
    expect(f).not.toHaveProperty("site_score");
    expect(toCast(detail)).toEqual([{ position: 0, name: "A", role: "B", avatar_url: null }]);
  });
  it("trạng thái rạp ưu tiên hơn streaming", () => expect(toFilm("movie", detail, "now_showing").status).toBe("now_showing"));
  it("slug trùng hoặc tên không có chữ Latin", () => {
    const f = toFilm("movie", detail, null);
    expect(filmSlug(f, () => false)).toBe("bo-gia-2021");
    expect(filmSlug(f, () => true)).toBe("bo-gia-2021-5");
    expect(filmSlug({ ...f, title: "映画", original_title: "映画", year: null }, () => false)).toBe("phim");
  });
  it("không ghi đè cột đã khóa", () => {
    const f = withoutLocked(toFilm("movie", detail, null), ["title", "synopsis"]);
    expect(f).not.toHaveProperty("title");
    expect(f).toHaveProperty("year");
  });
});

describe("JSON-LD", () => {
  it("bỏ AggregateRating khi chưa có lượt chấm", () => {
    const none = FILMS.find((f) => f.vote_count === 0)!;
    const some = FILMS.find((f) => f.vote_count > 0)!;
    expect(movieJsonLd(none, []).aggregateRating).toBeUndefined();
    expect(movieJsonLd(some, []).aggregateRating).toMatchObject({ ratingCount: some.vote_count });
  });
  it("bài bị khóa: không có thân bài, đánh dấu không đọc miễn phí", () => {
    const open = { ...REVIEWS[0], spoiler: false, locked: false };
    expect(reviewJsonLd(open).reviewBody).toBeTruthy();
    expect(reviewJsonLd(open)).not.toHaveProperty("isAccessibleForFree", false);
    const locked = reviewJsonLd({ ...open, locked: true });
    expect(locked.reviewBody).toBeUndefined();
    expect(locked.isAccessibleForFree).toBe(false);
    expect(movieJsonLd(FILMS[0], [{ ...open, locked: true }]).review?.[0].reviewBody).toBeUndefined();
  });
  it("không cho nội dung đóng thẻ script", () => {
    expect(serializeJsonLd({ a: "</script><script>alert(1)</script>" })).not.toContain("<");
  });
});

describe("công tắc nội dung", () => {
  it("chỉ coi là tắt khi database trả đúng false", () => {
    expect(isPostingOff({ data: false, error: null })).toBe(true);
    expect(isPostingOff({ data: true, error: null })).toBe(false);
    expect(isPostingOff({ data: null, error: null })).toBe(false);
  });
  it("lỗi đọc cờ thì không tự khóa giao diện, database vẫn chặn", () => {
    expect(isPostingOff({ data: false, error: { message: "mất mạng" } })).toBe(false);
  });
  it("hỏi đúng hàm can_post_content", async () => {
    const asked: string[] = [];
    const db = (data: boolean) => ({
      rpc: async (fn: "can_post_content") => {
        asked.push(fn);
        return { data, error: null };
      },
    });
    expect(await canPostContent(db(false))).toBe(false);
    expect(await canPostContent(db(true))).toBe(true);
    expect(asked).toEqual(["can_post_content", "can_post_content"]);
  });
});

describe("tên hiển thị", () => {
  it("gom khoảng trắng thừa và chuẩn hóa dấu", () => {
    expect(normalizeName("  Minh \t  Anh \n")).toBe("Minh Anh");
    expect(normalizeName("Mi\u0300nh")).toBe("M\u00ecnh");
  });
  it.each(["Minh Anh", "Đỗ Thị Hà", "An", "a".repeat(30)])("nhận: %s", (v) => expect(nameFormatError(v)).toBeNull());
  it.each(["", "A", "a".repeat(31)])("sai độ dài: '%s'", (v) => expect(nameFormatError(v)).toMatch(/2 đến 30/));
  it.each(["minh_anh", "Minh <b>", "\u0410nh", "Minh\u0301\u0301"])("sai ký tự: %s", (v) =>
    expect(nameFormatError(v)).toMatch(/chữ cái, số/),
  );
  it.each([
    [{ code: "23505", message: 'duplicate key value violates unique constraint "profiles_display_name_key"' }, /đã có người dùng/],
    [{ code: "23514", message: "display_name_reserved" }, /không được dùng/],
    [{ code: "23514", message: "display_name_locked" }, /không đổi được/],
    [{ code: "23514", message: 'violates check constraint "profiles_display_name_format"' }, /chữ cái, số/],
    [{ code: "XX000", message: "lỗi lạ" }, /vui lòng thử lại/],
  ])("đổi lỗi database thành câu dễ hiểu: %o", (error, text) => expect(nameSaveError(error)).toMatch(text));
  it("công tắc tắt dùng đúng câu thông báo chung", () => {
    expect(nameSaveError({ code: "23514", message: "display_name_off" })).toBe(CONTENT_OFF_MESSAGE);
  });
});

describe("bài Premium", () => {
  type Result = { data: unknown; error: unknown };
  const db = (answers: Record<string, Result>) => {
    const asked: string[] = [];
    return {
      asked,
      rpc: async (fn: "can_read_review" | "review_body", args: { target: string }) => {
        asked.push(`${fn} ${args.target}`);
        return answers[fn];
      },
    };
  };
  const ok = (data: unknown): Result => ({ data, error: null });

  it("có quyền thì lấy nội dung đầy đủ", async () => {
    const client = db({ can_read_review: ok(true), review_body: ok("Toàn bộ bài") });
    expect(await fullReview(client, "bai-1")).toBe("Toàn bộ bài");
    expect(client.asked).toEqual(["can_read_review bai-1", "review_body bai-1"]);
  });
  it("không có quyền thì không lấy đoạn trích thay cho bài", async () => {
    const client = db({ can_read_review: ok(false), review_body: ok("đoạn trích") });
    expect(await fullReview(client, "bai-1")).toBeNull();
    expect(client.asked).toHaveLength(1);
  });
  it("lỗi hoặc không có dữ liệu thì coi như chưa đọc được", async () => {
    const failed = { data: null, error: { message: "mất mạng" } };
    expect(await fullReview(db({ can_read_review: failed, review_body: ok("x") }), "a")).toBeNull();
    expect(await fullReview(db({ can_read_review: ok(true), review_body: failed }), "a")).toBeNull();
    expect(await fullReview(db({ can_read_review: ok(true), review_body: ok(null) }), "a")).toBeNull();
  });
});

describe("tên gốc của phim", () => {
  it("hiện khi khác tên phim", () => expect(otherTitle("Bố Già", "Dad, I'm Sorry")).toBe("Dad, I'm Sorry"));
  it.each([
    ["Án Mạng Karaoke", "Án Mạng Karaoke"],
    ["Án Mạng Karaoke", "  án mạng   KARAOKE "],
    ["Bố Già", "Bo\u0302\u0301 Gia\u0300"],
    ["Wildwood", null],
    ["Wildwood", ""],
    ["Wildwood", "   "],
  ])("ẩn khi trùng hoặc trống: %s / %s", (title, original) => expect(otherTitle(title, original)).toBeNull());
});

describe("ảnh nhỏ và sao", () => {
  it("đổi ảnh TMDB sang cỡ nhỏ, ảnh nguồn khác giữ nguyên", () => {
    expect(smallPoster("https://image.tmdb.org/t/p/w500/abc.jpg")).toBe("https://image.tmdb.org/t/p/w185/abc.jpg");
    expect(smallPoster("https://example.com/t/w500.jpg")).toBe("https://example.com/t/w500.jpg");
    expect(smallPoster(null)).toBeNull();
  });
  it.each([
    [10, 100],
    [7, 70],
    [8.6, 86],
    [1, 10],
    [0, 0],
    [12, 100],
    [-1, 0],
  ])("điểm %s tô %s phần trăm", (score, percent) => expect(starFill(score)).toBeCloseTo(percent));
});

describe("làm mới phiên đăng nhập", () => {
  it.each(["/phim/:path*", "/review/:path*", "/go/:path*", "/dang-nhap", "/admin/:path*", "/dat-lai-mat-khau"])("chạy trên %s", (path) => {
    expect(sessionRefresh.matcher).toContain(path);
  });
});

describe("ngưỡng vào Top 10", () => {
  it("cần ít nhất 5 đánh giá (Q12)", () => {
    expect(TOP_MIN_VOTES).toBe(5);
    expect([0, 1, 4].map(isRanked)).toEqual([false, false, false]);
    expect([5, 6, 100].map(isRanked)).toEqual([true, true, true]);
  });
});

describe("đặt lại mật khẩu", () => {
  it("mật khẩu mới phải đủ dài và nhập lại khớp", () => {
    expect(PASSWORD_MIN).toBe(8);
    expect(newPasswordError("", "")).toMatch(/từ 8 ký tự/);
    expect(newPasswordError("1234567", "1234567")).toMatch(/từ 8 ký tự/);
    expect(newPasswordError("12345678", "12345679")).toBe("Hai mật khẩu chưa giống nhau.");
    expect(newPasswordError("12345678", "12345678")).toBeNull();
  });
  it("đếm ký tự chứ không đếm byte", () => {
    expect(newPasswordError("ấấấấấấấ", "ấấấấấấấ")).toMatch(/từ 8 ký tự/);
    expect(newPasswordError("ấấấấấấấấ", "ấấấấấấấấ")).toBeNull();
  });
  it("nhận ra địa chỉ quay lại là trang đặt lại mật khẩu", () => {
    expect(RESET_PATH).toBe("/dat-lai-mat-khau");
    expect(isResetPath("/dat-lai-mat-khau")).toBe(true);
    expect(isResetPath("/dat-lai-mat-khau?x=1")).toBe(true);
    expect(isResetPath("/phim/a")).toBe(false);
    expect(isResetPath("/dat-lai-mat-khau-khac")).toBe(false);
  });
});

describe("trang điều khoản và chính sách", () => {
  it("chưa duyệt: noindex và không vào sitemap", () => {
    expect(legalRobots(false)).toEqual({ index: false, follow: false });
    expect(legalSitemapPaths(false)).toEqual([]);
  });
  it("đã duyệt: cho index và vào sitemap", () => {
    expect(legalRobots(true)).toBeUndefined();
    expect(legalSitemapPaths(true)).toEqual(["/dieu-khoan", "/chinh-sach-bao-mat"]);
  });
  it("có hai trang, mỗi trang một tiêu đề", () => {
    expect(LEGAL_PAGES.map((p) => p.title)).toEqual(["Điều khoản sử dụng", "Chính sách bảo mật"]);
  });
});

describe("trang đăng nhập toàn màn hình", () => {
  it("nhận ra trang đăng nhập và đặt lại mật khẩu", () => {
    expect(isAuthPath("/dang-nhap")).toBe(true);
    expect(isAuthPath("/dat-lai-mat-khau")).toBe(true);
  });
  it("các trang khác vẫn có thanh đầu và chân trang", () => {
    for (const path of ["/", "/review", "/phim/dang-nhap", "/dang-nhap-khac", "/dat-lai", null]) expect(isAuthPath(path)).toBe(false);
  });
});

describe("đăng nhập theo vai trò", () => {
  it("mặc định chọn Admin khi bị chuyển từ trang quản trị tới", () => {
    expect(defaultRole("/admin")).toBe("admin");
    expect(defaultRole("/admin/phim/phim-a")).toBe("admin");
    expect(defaultRole("/")).toBe("user");
    expect(defaultRole("/phim/a")).toBe("user");
    expect(defaultRole("/administrator")).toBe("user");
  });
  it("User đi tới địa chỉ quay lại như cũ", () => {
    expect(loginDestination("user", "/")).toBe("/");
    expect(loginDestination("user", "/phim/a")).toBe("/phim/a");
  });
  it("Admin vào trang quản trị đang mở dở, không thì vào /admin", () => {
    expect(loginDestination("admin", "/admin/phim/phim-a")).toBe("/admin/phim/phim-a");
    expect(loginDestination("admin", "/")).toBe("/admin");
    expect(loginDestination("admin", "/phim/a")).toBe("/admin");
  });
});

describe("nơi đến sau khi bấm link trong email", () => {
  it("xác nhận email thành công: về trang đăng nhập và đăng xuất để tự đăng nhập", () => {
    expect(callbackDestination({ type: "signup", next: "/", exchanged: true })).toEqual({ to: "/dang-nhap?xacnhan=1", signOut: true });
  });
  it("xác nhận email nhưng không đổi được mã: báo riêng, không đăng xuất gì thêm", () => {
    expect(callbackDestination({ type: "signup", next: "/", exchanged: false })).toEqual({ to: "/dang-nhap?loi=3", signOut: false });
  });
  it("đặt lại mật khẩu giữ nguyên", () => {
    expect(callbackDestination({ type: null, next: "/dat-lai-mat-khau", exchanged: true })).toEqual({ to: "/dat-lai-mat-khau", signOut: false });
    expect(callbackDestination({ type: null, next: "/dat-lai-mat-khau", exchanged: false })).toEqual({ to: "/dang-nhap?loi=2", signOut: false });
  });
  it("trường hợp thường giữ nguyên", () => {
    expect(callbackDestination({ type: null, next: "/phim/a", exchanged: true })).toEqual({ to: "/phim/a", signOut: false });
    expect(callbackDestination({ type: null, next: "/phim/a", exchanged: false })).toEqual({ to: "/dang-nhap?loi=1", signOut: false });
  });
  it("câu thông báo", () => {
    expect(CONFIRMED_MESSAGE).toBe("Đã xác nhận email. Hãy đăng nhập.");
    expect(CONFIRM_FAILED_MESSAGE).toMatch(/hãy thử đăng nhập/);
  });
});

describe("trang chủ: chọn phim cho ảnh lớn", () => {
  const film = (id: string, extra: Partial<(typeof FILMS)[number]> = {}) => ({ ...FILMS[0], id, slug: id, poster_url: `https://x/${id}.jpg`, backdrop_url: null, ...extra });
  const [a, b, c, d, e] = ["a", "b", "c", "d", "e"].map((id) => film(id));

  it("ưu tiên phim đang chiếu có ảnh nền, rồi các nhóm còn lại", () => {
    const withBackdrop = film("n", { backdrop_url: "https://x/n.jpg" });
    expect(pickHero([a, withBackdrop], [b], [c])).toBe(withBackdrop);
    expect(pickHero([a], [b], [c])).toBe(a);
    expect(pickHero([], [b], [c])).toBe(b);
    expect(pickHero([], [], [c])).toBe(c);
    expect(pickHero([], [], [])).toBeUndefined();
  });
  it("lấy tối đa 3 poster phụ, không lặp phim ở ảnh lớn", () => {
    expect(heroThumbs(a, [a, b, c], [d], [e]).map((f) => f.id)).toEqual(["b", "c", "d"]);
  });
  it("bỏ phim không có poster, ít hơn 3 thì trả ít hơn", () => {
    const noPoster = film("z", { poster_url: null });
    expect(heroThumbs(a, [a, noPoster, b], [], []).map((f) => f.id)).toEqual(["b"]);
    expect(heroThumbs(undefined, [], [], [])).toEqual([]);
  });
  it("một phim có ở hai nhóm chỉ được lấy một lần", () => {
    expect(heroThumbs(a, [b], [b, c], []).map((f) => f.id)).toEqual(["b", "c"]);
  });
});

describe("khối mẫu ở trang chủ", () => {
  it("ẩn trên bản chạy thật, hiện ở bản xem trước, máy local và khi chưa đặt biến", () => {
    expect(showDemoSections("production")).toBe(false);
    expect(showDemoSections("preview")).toBe(true);
    expect(showDemoSections("development")).toBe(true);
    expect(showDemoSections(undefined)).toBe(true);
  });
  it("chữ cái đầu của tên tác giả", () => {
    expect(initials("Thành viên mẫu 1")).toBe("TV");
    expect(initials("minh")).toBe("M");
    expect(initials("  ")).toBe("?");
  });
  it("ảnh nền cỡ vừa cho thẻ review", () => {
    expect(smallBackdrop("https://image.tmdb.org/t/p/w1280/a.jpg")).toBe("https://image.tmdb.org/t/p/w780/a.jpg");
    expect(smallBackdrop(null)).toBeNull();
  });
});

describe("ảnh lớn trang chủ theo demo", () => {
  const film = (id: string, extra: Partial<(typeof FILMS)[number]> = {}) => ({ ...FILMS[0], id, slug: id, poster_url: null, backdrop_url: null, ...extra });
  it("poster phụ: phim chỉ có ảnh nền hoặc chỉ có poster đều dùng được, không có cả hai thì bỏ", () => {
    const onlyBackdrop = film("a", { backdrop_url: "https://x/a.jpg" });
    const onlyPoster = film("b", { poster_url: "https://x/b.jpg" });
    const none = film("c");
    expect(heroThumbs(undefined, [none, onlyBackdrop, onlyPoster]).map((f) => f.id)).toEqual(["a", "b"]);
  });
  it("thẻ nền tảng: tên nền tảng khác nhau theo thứ tự hiển thị, tối đa 3, bỏ nền tảng khác", () => {
    expect(platformTag(["netflix", "vieon", "vieon"])).toBe("VieON · Netflix");
    expect(platformTag(["other"])).toBe("");
    expect(platformTag([])).toBe("");
    expect(platformTag(["netflix", "cgv", "vieon", "fptplay", "galaxyplay"])).toBe("CGV Cinemas · VieON · FPT Play");
  });
});

describe("trang danh sách phim từ nút Xem tất cả", () => {
  it("mỗi trang có đường dẫn, tiêu đề và điều kiện lọc đúng", () => {
    expect(LIST_PAGES["dang-chieu"]).toMatchObject({ path: "/dang-chieu", query: { status: "now_showing", limit: 60 } });
    expect(LIST_PAGES["sap-chieu"]).toMatchObject({ path: "/sap-chieu", query: { status: "coming_soon", limit: 60 } });
    expect(LIST_PAGES["xem-truc-tuyen"]).toMatchObject({ path: "/xem-truc-tuyen", query: { status: "streaming", limit: 60 } });
    expect(LIST_PAGES["dang-hot"]).toMatchObject({ path: "/dang-hot", query: { sort: "votes", limit: 60 } });
    for (const page of Object.values(LIST_PAGES)) expect([page.title, page.description, page.empty].every(Boolean)).toBe(true);
  });
});

describe("trang /review theo demo", () => {
  it("năm loại phim lấy từ dữ liệu thật", () => {
    expect(REVIEW_CATEGORIES.map((c) => c.slug)).toEqual(["rap", "sap-chieu", "viet", "han", "trung", "au-my", "anime", "phim-bo", "tai-lieu"]);
    const by = (slug: string) => REVIEW_CATEGORIES.find((c) => c.slug === slug)!.query;
    expect(by("phim-bo")).toEqual({ series: true });
    expect(by("tai-lieu")).toEqual({ genre: "Tài liệu" });
    expect(by("au-my")).toMatchObject({ countries: expect.arrayContaining(["Hoa Kỳ", "Vương quốc Anh"]) });
    expect(by("rap")).toEqual({ status: "now_showing" });
    expect(by("han")).toEqual({ country: "Hàn Quốc" });
    expect(by("anime")).toEqual({ genre: "Hoạt hình", country: "Nhật Bản" });
  });
  it("đọc tham số hợp lệ", () => {
    const p = parseReviewParams({ loai: "han", "sap-xep": "diem", "the-loai": "hanh-dong", diem: "8" });
    expect(p.category?.slug).toBe("han");
    expect(p.sort).toBe("diem");
    expect(p.genre?.slug).toBe("hanh-dong");
    expect(p.minScore).toBe(8);
  });
  it("giá trị lạ hoặc thiếu thì về mặc định", () => {
    const p = parseReviewParams({ loai: "khong-co", "sap-xep": "luot-xem", "the-loai": "abc", diem: "5" });
    expect([p.category, p.genre, p.sort, p.minScore]).toEqual([undefined, undefined, "moi", 0]);
    expect(parseReviewParams({}).sort).toBe("moi");
    expect(parseReviewParams({ loai: ["han", "rap"] }).category?.slug).toBe("han");
  });
  it("địa chỉ cũ chỉ có thể loại và điểm vẫn chạy", () => {
    const p = parseReviewParams({ "the-loai": "hai", diem: "7" });
    expect([p.category, p.sort, p.genre?.slug, p.minScore]).toEqual([undefined, "moi", "hai", 7]);
  });
  it("tạo địa chỉ lọc, bỏ giá trị mặc định", () => {
    expect(reviewHref({})).toBe("/review");
    expect(reviewHref({ loai: "han" })).toBe("/review?loai=han");
    expect(reviewHref({ loai: "han", sapXep: "nhieu", theLoai: "hai", diem: 8 })).toBe("/review?loai=han&sap-xep=nhieu&the-loai=hai&diem=8");
    expect(reviewHref({ sapXep: "moi" })).toBe("/review");
  });
});

describe("thông tin khi rê chuột vào ô phim ở ảnh lớn", () => {
  const film = (extra: Partial<(typeof FILMS)[number]>) => ({ ...FILMS[0], ...extra });
  it("đủ thông tin", () => {
    expect(thumbInfo(film({ year: 2026, genres: ["Hài", "Bí ẩn"], site_score: 9, vote_count: 6, status: "now_showing" }))).toEqual({
      meta: "2026 · Hài · Bí ẩn",
      score: "★ 9 · 6 đánh giá",
      status: "Đang chiếu",
    });
  });
  it("tối đa 2 thể loại", () => {
    expect(thumbInfo(film({ year: 2025, genres: ["Hài", "Bí ẩn", "Giật gân"] })).meta).toBe("2025 · Hài · Bí ẩn");
  });
  it("thiếu năm, thể loại, điểm, trạng thái thì bỏ phần thiếu", () => {
    expect(thumbInfo(film({ year: null, genres: null, site_score: null, vote_count: 0, status: null }))).toEqual({ meta: "", score: "Chưa có đánh giá", status: "" });
    expect(thumbInfo(film({ year: 2024, genres: [], site_score: null, status: null })).meta).toBe("2024");
  });
  it("nhãn của cả ba trạng thái", () => {
    expect(thumbInfo(film({ status: "coming_soon" })).status).toBe("Sắp chiếu");
    expect(thumbInfo(film({ status: "streaming" })).status).toBe("Streaming");
  });
});

describe("ba ô phim ở ảnh lớn ưu tiên banner (T31)", () => {
  const film = (id: string, art: "banner" | "poster" | "both" | "none") => ({
    ...FILMS[0],
    id,
    slug: id,
    backdrop_url: art === "banner" || art === "both" ? `https://x/${id}-b.jpg` : null,
    poster_url: art === "poster" || art === "both" ? `https://x/${id}-p.jpg` : null,
  });
  it("bỏ qua phim chỉ có poster khi đủ 3 phim có banner", () => {
    const list = [film("p1", "poster"), film("b1", "banner"), film("p2", "poster"), film("b2", "both"), film("b3", "banner"), film("b4", "banner")];
    expect(heroThumbs(undefined, list).map((f) => f.id)).toEqual(["b1", "b2", "b3"]);
  });
  it("không đủ 3 phim có banner thì bổ sung phim chỉ có poster, banner đứng trước", () => {
    const list = [film("p1", "poster"), film("b1", "banner"), film("p2", "poster"), film("n", "none")];
    expect(heroThumbs(undefined, list).map((f) => f.id)).toEqual(["b1", "p1", "p2"]);
  });
  it("vẫn không lặp phim ở ảnh lớn", () => {
    const hero = film("h", "banner");
    expect(heroThumbs(hero, [hero, film("b1", "banner")]).map((f) => f.id)).toEqual(["b1"]);
  });
});

describe("trang chi tiết phim theo demo (T32)", () => {
  const film = (extra: Partial<(typeof FILMS)[number]>) => ({ ...FILMS[0], ...extra });
  it("ô thông tin: đủ dữ liệu", () => {
    expect(filmFacts(film({ director: "Lê Hoàng", year: 2026, country: "Việt Nam", total_episodes: 1 }))).toEqual([
      { label: "Đạo diễn", value: "Lê Hoàng" },
      { label: "Năm", value: 2026, href: "/nam/2026" },
      { label: "Quốc gia", value: "Việt Nam" },
    ]);
  });
  it("ô thông tin: phim bộ có thêm số tập, ô thiếu dữ liệu thì ẩn", () => {
    expect(filmFacts(film({ director: null, year: null, country: "Hàn Quốc", total_episodes: 16 }))).toEqual([
      { label: "Quốc gia", value: "Hàn Quốc" },
      { label: "Số tập", value: 16 },
    ]);
    expect(filmFacts(film({ director: null, year: null, country: null, total_episodes: null }))).toEqual([]);
  });
  it("thẻ ở đầu trang: tối đa 3 thể loại, năm, số tập khi là phim bộ", () => {
    const tags = heroTags(film({ genres: ["Hài", "Bí ẩn", "Giật gân", "Hành động"], year: 2026, total_episodes: 12 }));
    expect(tags.genres.map((g) => g.name)).toEqual(["Hài", "Bí ẩn", "Giật gân"]);
    expect(tags.extra).toEqual(["2026", "12 tập"]);
  });
  it("thẻ ở đầu trang: bỏ thể loại lạ và phần thiếu", () => {
    const tags = heroTags(film({ genres: ["Không có thể loại này"], year: null, total_episodes: 1 }));
    expect(tags.genres).toEqual([]);
    expect(tags.extra).toEqual([]);
    expect(heroTags(film({ genres: null })).genres).toEqual([]);
  });
});

describe("trang phim: dòng tên gốc và Tags (T33)", () => {
  const f = (extra: Partial<(typeof FILMS)[number]>) => ({ ...FILMS[0], ...extra });
  it("dòng tên gốc: đủ, thiếu năm, thiếu quốc gia", () => {
    expect(originalLine(f({ title: "A", original_title: "B", year: 2026, country: "Nhật Bản" }))).toBe("B (2026) · Nhật Bản");
    expect(originalLine(f({ title: "A", original_title: "B", year: null, country: "Nhật Bản" }))).toBe("B · Nhật Bản");
    expect(originalLine(f({ title: "A", original_title: "B", year: 2026, country: null }))).toBe("B (2026)");
  });
  it("dòng tên gốc: không có tên gốc khác thì không hiện", () => {
    expect(originalLine(f({ title: "A", original_title: "a ", year: 2026, country: "Nhật Bản" }))).toBeNull();
    expect(originalLine(f({ title: "A", original_title: null }))).toBeNull();
  });
  it("Tags: thể loại hợp lệ và năm thành liên kết, bỏ phần thiếu", () => {
    expect(filmTags(f({ genres: ["Hành động", "Không có này"], year: 2026 }))).toEqual([
      { label: "#Hànhđộng", href: "/the-loai/hanh-dong" },
      { label: "#2026", href: "/nam/2026" },
    ]);
    expect(filmTags(f({ genres: null, year: null }))).toEqual([]);
  });
});

describe("watchlist (T34)", () => {
  it("tab: mặc định Đang xem, nhận ba giá trị hợp lệ, bỏ giá trị lạ", () => {
    expect(parseTab(undefined)).toBe("watching");
    expect(parseTab("khac")).toBe("watching");
    expect(parseTab(["want", "watched"])).toBe("watching");
    expect(parseTab("want")).toBe("want");
    expect(parseTab("watched")).toBe("watched");
    expect(WL_TABS.map((t) => t.state)).toEqual(["watching", "want", "watched"]);
  });
  it("nhóm: phim bộ trước, phim lẻ sau, nhóm rỗng ẩn", () => {
    const item = (id: string, eps: number | null) => ({ state: "want" as const, film: { ...FILMS[0], id, total_episodes: eps } });
    const groups = groupByKind([item("a", 1), item("b", 16), item("c", null), item("d", 2)]);
    expect(groups.map((g) => [g.title, g.items.map((i) => i.film.id)])).toEqual([
      ["Phim bộ", ["b", "d"]],
      ["Phim lẻ", ["a", "c"]],
    ]);
    expect(groupByKind([item("a", 1)]).map((g) => g.title)).toEqual(["Phim lẻ"]);
    expect(groupByKind([])).toEqual([]);
  });
  it("tiến độ: chỉ phim bộ có tập đã xem; giới hạn trong tổng số tập", () => {
    expect(progressOf(24, 16)).toEqual({ done: 16, total: 24, percent: 67 });
    expect(progressOf(24, 99)).toEqual({ done: 24, total: 24, percent: 100 });
    expect(progressOf(24, 0)).toBeNull();
    expect(progressOf(24, undefined)).toBeNull();
    expect(progressOf(1, 1)).toBeNull();
    expect(progressOf(null, 3)).toBeNull();
  });
});

describe("thanh menu theo demo (T35)", () => {
  it("mục menu: chỉ mục có trang thật, đúng thứ tự demo", () => {
    expect(navItems(false).map((i) => i.href)).toEqual(["/", "/review", "/watchlist"]);
  });
  it("mục Tin tức chỉ hiện ở bản xem trước, nằm sau Trang chủ", () => {
    expect(navItems(true).map((i) => i.href)).toEqual(["/", "/tin-tuc", "/review", "/cong-dong", "/watchlist"]);
  });
  it("chỉ Trang chủ so khớp đúng đường dẫn", () => {
    expect(navItems(false).filter((i) => i.exact).map((i) => i.href)).toEqual(["/"]);
  });
  it("chữ cái đầu của ảnh tài khoản: tên, rồi email, rồi dấu hỏi", () => {
    expect(avatarLetter("phương Anh", "a@b.vn")).toBe("P");
    expect(avatarLetter(null, "minh@b.vn")).toBe("M");
    expect(avatarLetter("  ", "minh@b.vn")).toBe("M");
    expect(avatarLetter(null, null)).toBe("?");
    expect(avatarLetter("Đạt", null)).toBe("Đ");
  });
});

describe("watchlist theo demo (T36)", () => {
  it("tab có biểu tượng riêng, không trùng nhau", () => {
    const icons = WL_TABS.map((t) => t.icon);
    expect(icons).toEqual(["▶", "🔖", "✓"]);
    expect(new Set(icons).size).toBe(3);
  });
  it("dòng tập: Tập đã xem/tổng cho phim bộ có tiến độ, ngược lại rỗng", () => {
    expect(episodeLine(24, 16)).toBe("Tập 16/24");
    expect(episodeLine(24, 99)).toBe("Tập 24/24");
    expect(episodeLine(24, 0)).toBeNull();
    expect(episodeLine(1, 1)).toBeNull();
    expect(episodeLine(null, undefined)).toBeNull();
  });
});

describe("tab Tất cả của watchlist (T37)", () => {
  it("tab: Tất cả đứng đầu, rồi ba trạng thái", () => {
    expect(WL_VIEWS.map((v) => v.view)).toEqual(["all", "watching", "want", "watched"]);
    expect(WL_VIEWS[0].label).toBe("Tất cả");
  });
  it("parseTab nhận all; vẫn mặc định Đang xem; giá trị lạ hay lặp lại về mặc định", () => {
    expect(parseTab("all")).toBe("all");
    expect(parseTab(undefined)).toBe("watching");
    expect(parseTab(["all", "want"])).toBe("watching");
    expect(parseTab("ALL")).toBe("watching");
  });
  it("địa chỉ tab: Đang xem là /watchlist, tab khác có ?tab=", () => {
    expect(viewHref("watching")).toBe("/watchlist");
    expect(viewHref("all")).toBe("/watchlist?tab=all");
    expect(viewHref("want")).toBe("/watchlist?tab=want");
  });
});

describe("trang cá nhân (T39)", () => {
  it("huy hiệu vai trò: bốn vai, vai lạ về Thành viên", () => {
    expect(roleBadge("viewer")).toEqual({ icon: "👤", label: "Thành viên" });
    expect(roleBadge("reviewer").label).toBe("Reviewer");
    expect(roleBadge("partner").label).toBe("Đối tác");
    expect(roleBadge("admin")).toEqual({ icon: "🛡️", label: "Quản trị" });
    expect(roleBadge("la")).toEqual({ icon: "👤", label: "Thành viên" });
    expect(roleBadge(null).label).toBe("Thành viên");
  });
  it("nhãn trạng thái bài: chỉ bài bị ẩn có nhãn", () => {
    expect(reviewStatusLabel("published")).toBeNull();
    expect(reviewStatusLabel("hidden")).toBe("Đang bị ẩn");
    expect(reviewStatusLabel("khac")).toBeNull();
  });
  it("tách bài viết và điểm chấm không kèm bài", () => {
    const row = (id: string, has: boolean) => ({ id, has_content: has });
    const { written, rated } = splitMyReviews([row("a", true), row("b", false), row("c", true), row("d", false)]);
    expect(written.map((r) => r.id)).toEqual(["a", "c"]);
    expect(rated).toBe(2);
    expect(splitMyReviews([])).toEqual({ written: [], rated: 0 });
  });
});

describe("dashboard quản trị (T41)", () => {
  it("mục thanh quản trị: đúng thứ tự, địa chỉ có thật", () => {
    expect(ADMIN_NAV.map((i) => i.href)).toEqual(["/admin", "/admin/review", "/admin/tin-tuc", "/admin/bai-viet", "/admin/nguoi-dung", "/admin/phim", undefined, undefined, "/admin/analytics", "/admin/cai-dat"]);
    expect(ADMIN_NAV.map((i) => i.label)).toEqual(["Dashboard", "Nội dung", "Tin tức", "Bài cộng đồng", "Người dùng", "Thư viện phim", "Upload video", "Hợp tác", "Analytics", "Cài đặt"]);
  });
  it("mục đang xem: Dashboard chỉ đúng /admin, mục khác gồm cả trang con", () => {
    expect(adminNavActive("/admin", "/admin")).toBe(true);
    expect(adminNavActive("/admin/review", "/admin")).toBe(false);
    expect(adminNavActive("/admin/phim/bo-gia", "/admin/phim")).toBe(true);
    expect(adminNavActive("/admin/phimx", "/admin/phim")).toBe(false);
    expect(adminNavActive("/admin/nguoi-dung", "/admin/nguoi-dung")).toBe(true);
  });
  it("số có dấu chấm ngăn nghìn, giá trị lạ về 0", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(1234)).toBe("1.234");
    expect(formatCount(1234567)).toBe("1.234.567");
    expect(formatCount(Number.NaN)).toBe("0");
    expect(formatCount("12")).toBe("12");
    expect(formatCount(null)).toBe("0");
  });
  it("thời gian tương đối", () => {
    const now = Date.parse("2026-12-03T10:00:00Z");
    const ago = (ms: number) => new Date(now - ms).toISOString();
    expect(relativeTime(ago(20_000), now)).toBe("Vừa xong");
    expect(relativeTime(ago(5 * 60_000), now)).toBe("5 phút trước");
    expect(relativeTime(ago(3 * 3600_000), now)).toBe("3 giờ trước");
    expect(relativeTime(ago(2 * 86400_000), now)).toBe("2 ngày trước");
    expect(relativeTime(ago(30 * 86400_000), now)).toMatch(/\d{1,2}\/\d{1,2}\/2026/);
    // Giờ máy chủ lệch nhẹ về phía tương lai thì vẫn "Vừa xong".
    expect(relativeTime(new Date(now + 5000).toISOString(), now)).toBe("Vừa xong");
  });
});

describe("tin tức (T42)", () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  const OK = { title: "Danh sách đề cử Oscar 2027", category: "giai-thuong", body: "Nội dung bài viết đủ dài để đăng lên trang.", status: "draft" };

  it("7 thể loại cố định theo demo", () => {
    expect(NEWS_CATEGORIES.map((c) => c.key)).toEqual(["phim-rap", "sap-ra-mat", "giai-thuong", "han-quoc", "anime-nhat", "hollywood", "phim-viet"]);
    expect(NEWS_CATEGORIES.map((c) => c.label)).toEqual(["Phim rạp", "Phim sắp ra mắt", "Giải thưởng", "Hàn Quốc", "Anime / Nhật", "Hollywood", "Phim Việt"]);
    expect(parseMuc("han-quoc")).toBe("han-quoc");
    expect(parseMuc("khac")).toBeNull();
    expect(parseMuc(["han-quoc", "phim-viet"])).toBeNull();
    expect(parseMuc(undefined)).toBeNull();
  });

  it("đường dẫn từ tiêu đề tiếng Việt", () => {
    expect(newsSlug("Danh sách đề cử Oscar 2027")).toBe("danh-sach-de-cu-oscar-2027");
    expect(newsSlug("  Godzilla: Trừ Không!!! phá kỷ lục  ")).toBe("godzilla-tru-khong-pha-ky-luc");
    expect(newsSlug("Đ đ Ư ư Ơ ơ")).toBe("d-d-u-u-o-o");
    expect(newsSlug("---a---b---")).toBe("a-b");
    expect(newsSlug("!!!")).toBe("bai-viet");
    expect(newsSlug("x".repeat(200)).length).toBeLessThanOrEqual(100);
    expect(newsSlug("Tiếng Việt có dấu hỏi ngã nặng: ẳ ẵ ặ ể ễ ệ ỉ ĩ ị ổ ỗ ộ ở ỡ ợ ử ữ ự ỷ ỹ ỵ")).toBe("tieng-viet-co-dau-hoi-nga-nang-a-a-a-e-e-e-i-i-i-o-o-o-o-o-o-u-u-u-y-y-y");
  });

  it("số phút đọc: 200 từ mỗi phút, tối thiểu 1", () => {
    expect(readMinutes("")).toBe(1);
    expect(readMinutes("một hai ba")).toBe(1);
    expect(readMinutes(Array(200).fill("từ").join(" "))).toBe(1);
    expect(readMinutes(Array(201).fill("từ").join(" "))).toBe(2);
    expect(readMinutes(Array(1000).fill("từ").join(" "))).toBe(5);
  });

  it("trạng thái hiển thị theo ngày đăng", () => {
    const now = Date.parse("2026-12-03T10:00:00Z");
    const at = (ms: number) => new Date(now + ms).toISOString();
    expect(newsState({ status: "draft", published_at: null }, now)).toBe("draft");
    expect(newsState({ status: "published", published_at: at(-1000) }, now)).toBe("published");
    expect(newsState({ status: "published", published_at: at(1000) }, now)).toBe("scheduled");
    expect(newsState({ status: "trashed", published_at: at(-1000) }, now)).toBe("trashed");
    expect(newsState({ status: "published", published_at: null }, now)).toBe("published");
  });

  it("thẻ: tách theo dấu phẩy, bỏ #, chữ thường, bỏ trùng, kiểm độ dài và số lượng", () => {
    expect(parseTags("Oscar, #Giải Thưởng,oscar ,  ,2027")).toEqual({ tags: ["oscar", "giải thưởng", "2027"] });
    expect(parseTags("")).toEqual({ tags: [] });
    expect(parseTags("a, bb")).toEqual({ error: "Mỗi thẻ dài từ 2 đến 30 ký tự." });
    expect(parseTags("x".repeat(31))).toEqual({ error: "Mỗi thẻ dài từ 2 đến 30 ký tự." });
    expect(parseTags(Array.from({ length: 11 }, (_, i) => "the" + i).join(","))).toEqual({ error: "Tối đa 10 thẻ." });
    expect(parseTag(" Oscar ")).toBe("oscar");
    expect(parseTag("a")).toBeNull();
    expect(parseTag(undefined)).toBeNull();
  });

  it("giờ nhập trong form là giờ Việt Nam", () => {
    expect(vnLocalToIso("2026-12-05T09:30")).toBe("2026-12-05T02:30:00.000Z");
    expect(vnLocalToIso("2026-12-05T00:15")).toBe("2026-12-04T17:15:00.000Z");
    expect(vnLocalToIso("hỏng")).toBeNull();
    expect(vnLocalToIso("")).toBeNull();
    expect(isoToVnLocal("2026-12-05T02:30:00.000Z")).toBe("2026-12-05T09:30");
    expect(isoToVnLocal("2026-12-04T17:15:00.000Z")).toBe("2026-12-05T00:15");
    expect(isoToVnLocal(null)).toBe("");
  });

  it("tháng lọc: định dạng và khoảng thời gian theo giờ Việt Nam", () => {
    expect(parseThang("2026-12")).toBe("2026-12");
    expect(parseThang("2026-13")).toBeNull();
    expect(parseThang("12/2026")).toBeNull();
    expect(monthRange("2026-12")).toEqual({ from: "2026-11-30T17:00:00.000Z", to: "2026-12-31T17:00:00.000Z" });
    expect(monthRange("2026-01")).toEqual({ from: "2025-12-31T17:00:00.000Z", to: "2026-01-31T17:00:00.000Z" });
  });

  it("form hợp lệ: nháp lấy đường dẫn từ tiêu đề, thẻ và ảnh được chuẩn hóa", () => {
    const parsed = parseNewsForm(form({ ...OK, tags: "Oscar, 2027", cover_url: " https://example.com/a.jpg ", source_name: "Variety", source_url: "https://variety.com/x", featured: "on" }));
    expect("values" in parsed).toBe(true);
    if ("values" in parsed) {
      expect(parsed.values).toMatchObject({
        slug: "danh-sach-de-cu-oscar-2027",
        title: "Danh sách đề cử Oscar 2027",
        category: "giai-thuong",
        tags: ["oscar", "2027"],
        cover_url: "https://example.com/a.jpg",
        source_name: "Variety",
        source_url: "https://variety.com/x",
        featured: true,
        status: "draft",
      });
      expect("published_at" in parsed.values).toBe(false);
    }
  });

  it("form: đăng ngay không gửi ngày đăng (database tự ghi), hẹn giờ gửi giờ UTC", () => {
    const now = parseNewsForm(form({ ...OK, status: "published", publish_mode: "now" }));
    expect("values" in now && now.values.status).toBe("published");
    expect("values" in now && "published_at" in now.values).toBe(false);
    const later = parseNewsForm(form({ ...OK, status: "published", publish_mode: "schedule", publish_at: "2026-12-05T09:30" }));
    expect("values" in later && later.values.published_at).toBe("2026-12-05T02:30:00.000Z");
    expect(parseNewsForm(form({ ...OK, status: "published", publish_mode: "schedule", publish_at: "" }))).toEqual({ error: "Hãy chọn ngày giờ đăng." });
  });

  it("form: báo lỗi tiếng Việt cho từng dữ liệu sai", () => {
    const err = (over: Record<string, string>) => {
      const r = parseNewsForm(form({ ...OK, ...over }));
      return "error" in r ? r.error : null;
    };
    expect(err({ title: "Ngắn" })).toBe("Tiêu đề dài từ 5 đến 150 ký tự.");
    expect(err({ title: "x".repeat(151) })).toBe("Tiêu đề dài từ 5 đến 150 ký tự.");
    expect(err({ category: "khong-co" })).toBe("Hãy chọn thể loại trong danh sách.");
    expect(err({ slug: "Có Dấu" })).toBe("Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang (3 đến 100 ký tự).");
    expect(err({ slug: "ab" })).toBe("Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang (3 đến 100 ký tự).");
    expect(err({ excerpt: "x".repeat(301) })).toBe("Tóm tắt dài tối đa 300 ký tự.");
    expect(err({ body: "x".repeat(50001) })).toBe("Nội dung dài tối đa 50.000 ký tự.");
    expect(err({ status: "published", body: "ngắn" })).toBe("Bài cần nội dung ít nhất 20 ký tự mới đăng được.");
    expect(err({ cover_url: "http://example.com/a.jpg" })).toBe("Địa chỉ ảnh phải là link https đầy đủ.");
    expect(err({ source_url: "javascript:alert(1)" })).toBe("Địa chỉ nguồn phải là link https đầy đủ.");
    expect(err({ source_name: "x".repeat(101) })).toBe("Tên nguồn dài tối đa 100 ký tự.");
    expect(err({ tags: "a" })).toBe("Mỗi thẻ dài từ 2 đến 30 ký tự.");
    expect(err({ status: "trashed" })).toBe("Trạng thái không hợp lệ.");
    expect(err({ publish_mode: "schedule", status: "published", publish_at: "hỏng" })).toBe("Hãy chọn ngày giờ đăng.");
  });

  it("danh sách quản trị: đọc tham số lọc, sắp xếp, trang; giá trị lạ về mặc định", () => {
    expect(parseAdminNewsQuery({})).toEqual({ trangThai: "all", q: "", muc: null, thang: null, sapXep: "ngay", thuTu: "desc", trang: 1 });
    expect(parseAdminNewsQuery({ "trang-thai": "scheduled", q: "  oscar  ", muc: "han-quoc", thang: "2026-12", "sap-xep": "tieu-de", "thu-tu": "asc", trang: "3" })).toEqual({
      trangThai: "scheduled", q: "oscar", muc: "han-quoc", thang: "2026-12", sapXep: "tieude", thuTu: "asc", trang: 3,
    });
    expect(parseAdminNewsQuery({ "trang-thai": "xoa", muc: "la", thang: "2026-99", "sap-xep": "la", "thu-tu": "la", trang: "-5" }).trangThai).toBe("all");
    expect(parseAdminNewsQuery({ trang: "abc" }).trang).toBe(1);
    expect(parseAdminNewsQuery({ q: "x".repeat(200) }).q.length).toBe(80);
  });

  it("bài nổi bật: 1 bài lớn và tối đa 3 bài nhỏ, ưu tiên bài ghim rồi bài mới", () => {
    const item = (id: string, featured: boolean, day: number) => ({ id, featured, published_at: "2026-12-" + String(day).padStart(2, "0") + "T00:00:00Z" });
    const out = featuredSplit([item("a", false, 5), item("b", true, 1), item("c", false, 4), item("d", true, 2), item("e", false, 3), item("f", false, 6)]);
    expect(out.main?.id).toBe("d");
    expect(out.side.map((i) => i.id)).toEqual(["b", "f", "a"]);
    expect(out.rest.map((i) => i.id)).toEqual(["c", "e"]);
    expect(featuredSplit([])).toEqual({ main: null, side: [], rest: [] });
    expect(featuredSplit([item("x", false, 1)])).toEqual({ main: item("x", false, 1), side: [], rest: [] });
  });

  it("trích đoạn: dùng tóm tắt, thiếu thì lấy từ nội dung đã bỏ ký hiệu Markdown", () => {
    expect(newsExcerpt({ excerpt: "Tóm tắt ngắn", body: "Nội dung dài" })).toBe("Tóm tắt ngắn");
    expect(newsExcerpt({ excerpt: "", body: "## Tiêu đề phụ\n\nĐoạn **đậm** với [liên kết](https://example.com) và hết." })).toBe("Tiêu đề phụ Đoạn đậm với liên kết và hết.");
    const long = newsExcerpt({ excerpt: "", body: "từ ".repeat(200) });
    expect(long.length).toBeLessThanOrEqual(161);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("mục menu Tin tức theo dữ liệu thật (T42)", () => {
  it("bản thật hiện mục Tin tức khi đã có bài đang công khai, ngược lại ẩn", () => {
    expect(navItems(false, true).map((i) => i.href)).toEqual(["/", "/tin-tuc", "/review", "/watchlist"]);
    expect(navItems(false, false).map((i) => i.href)).toEqual(["/", "/review", "/watchlist"]);
    expect(navItems(true, false).map((i) => i.href)).toContain("/tin-tuc");
  });
  it("bản thật hiện mục Cộng đồng khi đã có bài đăng, nằm sau Review (T40)", () => {
    expect(navItems(false, false, true).map((i) => i.href)).toEqual(["/", "/review", "/cong-dong", "/watchlist"]);
    expect(navItems(false, true, true).map((i) => i.href)).toEqual(["/", "/tin-tuc", "/review", "/cong-dong", "/watchlist"]);
    expect(navItems(false, false, false).map((i) => i.href)).not.toContain("/cong-dong");
  });
  it("làm mới phiên đăng nhập ở trang Cộng đồng", () => {
    expect(sessionRefresh.matcher).toContain("/cong-dong");
  });
});

describe("sửa nhanh và thao tác hàng loạt (T42)", () => {
  const f = (fields: Record<string, string>) => {
    const d = new FormData();
    for (const [k, v] of Object.entries(fields)) d.set(k, v);
    return d;
  };
  const base = { title: "Tiêu đề sửa nhanh", slug: "tieu-de-sua-nhanh", category: "phim-viet", tags: "a1, b2", status: "draft" };

  it("sửa nhanh hợp lệ", () => {
    const r = parseQuickEdit(f({ ...base, featured: "on" }));
    expect(r).toEqual({ values: { title: "Tiêu đề sửa nhanh", slug: "tieu-de-sua-nhanh", category: "phim-viet", tags: ["a1", "b2"], featured: true, status: "draft" } });
  });
  it("sửa nhanh: ngày giờ là giờ Việt Nam; để trống thì không gửi", () => {
    const r = parseQuickEdit(f({ ...base, status: "published", publish_at: "2026-12-05T09:30" }));
    expect("values" in r && r.values.published_at).toBe("2026-12-05T02:30:00.000Z");
    const none = parseQuickEdit(f({ ...base, status: "published" }));
    expect("values" in none && "published_at" in none.values).toBe(false);
  });
  it("sửa nhanh: báo lỗi từng trường", () => {
    const err = (o: Record<string, string>) => {
      const r = parseQuickEdit(f({ ...base, ...o }));
      return "error" in r ? r.error : null;
    };
    expect(err({ title: "Ngắn" })).toBe("Tiêu đề dài từ 5 đến 150 ký tự.");
    expect(err({ slug: "Sai Rồi" })).toBe("Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang (3 đến 100 ký tự).");
    expect(err({ category: "x" })).toBe("Hãy chọn thể loại trong danh sách.");
    expect(err({ status: "trashed" })).toBe("Trạng thái không hợp lệ.");
    expect(err({ tags: "a" })).toBe("Mỗi thẻ dài từ 2 đến 30 ký tự.");
    expect(err({ publish_at: "hỏng" })).toBe("Ngày giờ không hợp lệ.");
  });
  it("hành động hàng loạt: đúng bảy hành động", () => {
    expect(BULK_ACTIONS).toEqual(["publish", "draft", "feature", "unfeature", "trash", "restore", "delete"]);
    expect(isBulkAction("trash")).toBe(true);
    expect(isBulkAction("drop")).toBe(false);
  });
  it("địa chỉ quay lại chỉ trong /admin/tin-tuc", () => {
    expect(safeBack("/admin/tin-tuc?trang-thai=draft&trang=2")).toBe("/admin/tin-tuc?trang-thai=draft&trang=2");
    expect(safeBack("/admin/tin-tuc")).toBe("/admin/tin-tuc");
    expect(safeBack("/admin/tin-tuc/abc-123")).toBe("/admin/tin-tuc/abc-123");
    expect(safeBack("https://evil.example")).toBe("/admin/tin-tuc");
    expect(safeBack("//evil.example")).toBe("/admin/tin-tuc");
    expect(safeBack("/admin/nguoi-dung")).toBe("/admin/tin-tuc");
    expect(safeBack("/admin/tin-tuc//evil")).toBe("/admin/tin-tuc");
    expect(safeBack(undefined)).toBe("/admin/tin-tuc");
    expect(safeBack("/admin/tin-tuc?x=1\n")).toBe("/admin/tin-tuc");
  });
});

describe("thanh công cụ trình soạn tin tức (T42)", () => {
  it("đậm và nghiêng: bọc phần chọn; chưa chọn thì chèn chữ mẫu và chọn sẵn", () => {
    expect(applyMarkdown("xin chào thế giới", 4, 8, "bold")).toEqual({ value: "xin **chào** thế giới", start: 6, end: 10 });
    expect(applyMarkdown("xin chào", 4, 8, "italic")).toEqual({ value: "xin *chào*", start: 5, end: 9 });
    expect(applyMarkdown("ab", 1, 1, "bold")).toEqual({ value: "a**chữ đậm**b", start: 3, end: 10 });
    expect(applyMarkdown("ab", 2, 2, "italic")).toEqual({ value: "ab*chữ nghiêng*", start: 3, end: 14 });
  });
  it("liên kết: bọc phần chọn và chọn sẵn phần địa chỉ", () => {
    const r = applyMarkdown("xem trang này nhé", 4, 13, "link");
    expect(r.value).toBe("xem [trang này](https://) nhé");
    expect(r.value.slice(r.start, r.end)).toBe("https://");
    const empty = applyMarkdown("", 0, 0, "link");
    expect(empty.value).toBe("[văn bản liên kết](https://)");
    expect(empty.value.slice(empty.start, empty.end)).toBe("https://");
  });
  it("tiêu đề, danh sách, trích dẫn: thêm tiền tố cho từng dòng chọn, bấm lại thì gỡ", () => {
    expect(applyMarkdown("một\nhai\nba", 5, 5, "h2").value).toBe("một\n## hai\nba");
    expect(applyMarkdown("một\nhai\nba", 0, 9, "ul").value).toBe("- một\n- hai\n- ba");
    expect(applyMarkdown("- một\n- hai", 0, 11, "ul").value).toBe("một\nhai");
    expect(applyMarkdown("trích", 0, 0, "quote").value).toBe("> trích");
    expect(applyMarkdown("### tiêu đề", 3, 3, "h3").value).toBe("tiêu đề");
    // Có dòng chưa có tiền tố thì thêm cho tất cả.
    expect(applyMarkdown("- một\nhai", 0, 9, "ul").value).toBe("- - một\n- hai");
  });
  it("vị trí chọn ngoài phạm vi được cắt về trong chuỗi", () => {
    expect(applyMarkdown("ab", 10, 20, "bold").value).toBe("ab**chữ đậm**");
    expect(applyMarkdown("ab", -5, 1, "bold").value).toBe("**a**b");
  });
  it("đếm từ", () => {
    expect(wordCount("")).toBe(0);
    expect(wordCount("  một   hai\nba ")).toBe(3);
  });
});

describe("định dạng ngày giờ Việt Nam (T42)", () => {
  it("ngày giờ theo múi giờ Việt Nam", () => {
    expect(formatDateTime("2026-12-03T07:05:00Z")).toMatch(/^03\/12\/2026,? 14:05$/);
    expect(formatDateTime("2026-12-03T17:30:00Z")).toMatch(/^04\/12\/2026,? 00:30$/);
  });
});

describe("thanh công cụ Markdown: dấu cách ở vùng chọn (T42)", () => {
  it("để dấu cách nằm ngoài dấu định dạng", () => {
    expect(applyMarkdown("a ban đầu b", 1, 10, "bold")).toEqual({ value: "a **ban đầu** b", start: 4, end: 11 });
    expect(applyMarkdown("chữ nghiêng ", 4, 12, "italic").value).toBe("chữ *nghiêng* ");
  });
});

describe("trang thử video (T44)", () => {
  const a = "05d83eec-c64c-4524-953d-7381976fe5fe";
  const b = "11111111-2222-3333-4444-555555555555";
  it("tạo danh sách tập theo thứ tự khai báo", () => {
    expect(testEpisodes("835135", ` ${a} , ${b} `)).toEqual([
      { number: 1, id: a, src: `https://iframe.mediadelivery.net/embed/835135/${a}` },
      { number: 2, id: b, src: `https://iframe.mediadelivery.net/embed/835135/${b}` },
    ]);
  });
  it("bỏ ID sai định dạng; thiếu cấu hình hoặc library sai thì rỗng", () => {
    expect(testEpisodes("835135", `abc,${a},../x`).map((e) => e.id)).toEqual([a]);
    expect(testEpisodes(undefined, a)).toEqual([]);
    expect(testEpisodes("835135", undefined)).toEqual([]);
    expect(testEpisodes("83/..", a)).toEqual([]);
  });
});

describe("cài đặt, báo cáo, thêm phim (T45)", () => {
  it("đọc link hoặc mã TMDB", () => {
    expect(parseTmdbRef("https://www.themoviedb.org/movie/550-fight-club?language=vi", "tv")).toEqual({ type: "movie", id: 550 });
    expect(parseTmdbRef("https://themoviedb.org/tv/1399", "movie")).toEqual({ type: "tv", id: 1399 });
    expect(parseTmdbRef(" 550 ", "movie")).toEqual({ type: "movie", id: 550 });
    for (const bad of ["", "abc", "0", "https://evil.example/movie/550", "https://www.themoviedb.org/person/1", "99999999999"]) {
      expect(parseTmdbRef(bad, "movie")).toBeNull();
    }
    expect(parseTmdbRef("550", "khac")).toBeNull();
  });
  it("CSV: có BOM, đặt trong ngoặc kép, chặn công thức", () => {
    expect(toCsv([["a", 'b "c"'], [1, "=1+1"], ["-x", "@y"]])).toBe('\uFEFF"a","b ""c"""\r\n"1","\'=1+1"\r\n"\'-x","\'@y"\r\n');
  });
  it("báo cáo gồm số theo ngày và phim được bấm", () => {
    const csv = reportCsv([{ day: "2026-12-09", new_users: 1, new_reviews: 2, clicks: 3 }], [{ film_slug: "a", film_title: "Phim A", clicks: 3 }]);
    expect(csv).toContain('"2026-12-09","1","2","3"');
    expect(csv).toContain('"Phim A","3"');
  });
  it("số ngày chỉ nhận 7 hoặc 30", () => {
    expect([parseDays("30"), parseDays("7"), parseDays("999"), parseDays(undefined)]).toEqual([30, 7, 7, 7]);
  });
  it("đọc form cài đặt", () => {
    const form = (o: Record<string, string>) => {
      const f = new FormData();
      for (const [k, v] of Object.entries(o)) f.set(k, v);
      return f;
    };
    expect(parseSettings(form({ ugc: "on", guest: "2", member: "0" }))).toEqual({ ugc: true, premium: false, guest: 2, member: 0 });
    for (const bad of ["", "-1", "1.5", "1001", "x"]) expect(parseSettings(form({ guest: bad, member: "1" }))).toBeNull();
  });
});

describe("tìm theo diễn viên, tin ở cột phụ (T47)", () => {
  const film = (id: string) => ({ id });
  it("từ khóa: bỏ ký tự đặc biệt của LIKE, thêm bản không dấu, bỏ trùng", () => {
    expect(castTerms("  Trấn Thành ")).toEqual(["Trấn Thành", "Tran Thanh"]);
    expect(castTerms("tom hanks")).toEqual(["tom hanks"]);
    expect(castTerms("50%_a*\\b")).toEqual(["50 a b"]);
    expect(castTerms("   ")).toEqual([]);
  });
  it("gộp kết quả: tên phim trước, diễn viên sau, không trùng, cắt theo giới hạn", () => {
    const merged = mergeFilms([film("a"), film("b")], [film("b"), film("c"), film("d")], 3);
    expect(merged.map((f) => f.id)).toEqual(["a", "b", "c"]);
    expect(mergeFilms([], [film("x")], 5).map((f) => f.id)).toEqual(["x"]);
  });
  const n = (id: string, featured: boolean) => ({ id, featured });
  it("tin ở cột phụ: ưu tiên bài ghim, thiếu thì lấy bài mới nhất, tối đa 3, không trùng", () => {
    const list = [n("5", false), n("4", true), n("3", false), n("2", true), n("1", false)];
    expect(sidebarNews(list).map((i) => i.id)).toEqual(["4", "2", "5"]);
    expect(sidebarNews([n("1", false)]).map((i) => i.id)).toEqual(["1"]);
    expect(sidebarNews([])).toEqual([]);
  });
});

describe("trang Cộng đồng (T40)", () => {
  it("menu lọc: mục lạ về Tất cả, không có Gợi ý phim và Bình chọn", () => {
    expect(COMMUNITY_MENU.map((m) => m.label)).toEqual(["Tất cả", "Review", "Trending", "Thảo luận", "Spoiler zone"]);
    expect(parseCommunityMuc("trending")).toBe("trending");
    expect(parseCommunityMuc(["spoiler", "review"])).toBe("spoiler");
    for (const bad of [undefined, "", "poll", "TRENDING", "__proto__"]) expect(parseCommunityMuc(bad)).toBe("tat-ca");
  });

  it("?tag= nhận a-z, số, gạch dưới 2 đến 30 ký tự, bỏ dấu # và hoa thường", () => {
    expect(parseCommunityTag("BoGia")).toBe("bogia");
    expect(parseCommunityTag("#phim_hay")).toBe("phim_hay");
    expect(parseCommunityTag(["a1", "b2"])).toBe("a1");
    for (const bad of [undefined, "", "a", "x".repeat(31), "có dấu", "a b", "a-b", "<script>"]) expect(parseCommunityTag(bad)).toBeNull();
  });

  it("?before= chỉ nhận thời gian ISO", () => {
    expect(parseBefore("2026-12-09T10:20:30.123+00:00")).toBe("2026-12-09T10:20:30.123Z");
    expect(parseBefore("2026-12-09T10:20:30Z")).toBe("2026-12-09T10:20:30.000Z");
    for (const bad of [undefined, "", "hôm qua", "2026-13-45T99:99:99Z", "1; drop table posts"]) expect(parseBefore(bad)).toBeNull();
  });

  it("tách hashtag giống luật của database", () => {
    expect(splitHashtags("Xem #BoGia, hay #phim_hay!")).toEqual([
      { text: "Xem " },
      { text: "#BoGia", tag: "bogia" },
      { text: ", hay " },
      { text: "#phim_hay", tag: "phim_hay" },
      { text: "!" },
    ]);
    expect(splitHashtags("#dau và cuoi #x2")).toEqual([
      { text: "#dau", tag: "dau" },
      { text: " và cuoi " },
      { text: "#x2", tag: "x2" },
    ]);
    // Dính chữ trước, quá ngắn, quá dài, ##: không phải hashtag.
    const plain = `a#dinh #m ## ##kep #${"x".repeat(31)}`;
    expect(splitHashtags(plain)).toEqual([{ text: plain }]);
    expect(splitHashtags("")).toEqual([]);
    expect(splitHashtags("không có gì").map((p) => p.tag)).toEqual([undefined]);
    expect(splitHashtags("<b>#a1</b>").some((p) => p.tag === "a1")).toBe(true);
    // Ghép lại đủ nội dung gốc.
    const body = "Một #hai ba #bon_nam, sáu";
    expect(splitHashtags(body).map((p) => p.text).join("")).toBe(body);
  });

  it("địa chỉ giữ bộ lọc, bỏ giá trị mặc định", () => {
    expect(communityHref()).toBe("/cong-dong");
    expect(communityHref({ muc: "tat-ca" })).toBe("/cong-dong");
    expect(communityHref({ muc: "trending" })).toBe("/cong-dong?muc=trending");
    expect(communityHref({ tag: "bogia", before: "2026-12-09T00:00:00.000Z" })).toBe("/cong-dong?tag=bogia&before=2026-12-09T00%3A00%3A00.000Z");
    expect(communityHref({ phim: "bo-gia-2021" })).toBe("/cong-dong?phim=bo-gia-2021");
  });

  it("thông báo lỗi tiếng Việt cho từng lý do bị từ chối", () => {
    expect(postErrorMessage("post_needs_display_name")).toContain("tên hiển thị");
    expect(postErrorMessage("post_no_links")).toContain("liên kết");
    expect(postErrorMessage("post_rate_limit")).toContain("5 bài");
    expect(postErrorMessage('new row violates row-level security policy for table "posts"')).toBe(POST_OFF_MESSAGE);
    expect(postErrorMessage("lỗi khác")).toBe("Không đăng được, vui lòng thử lại.");
  });
});

describe("báo cáo bài vi phạm (T51)", () => {
  const { REPORT_REASONS, isReportReason, reportReasonLabel, reportErrorMessage } = community;

  it("năm lý do, mã khớp ràng buộc của database", () => {
    expect(REPORT_REASONS.map((r) => r.code)).toEqual(["spam", "harass", "spoiler", "inappropriate", "other"]);
    for (const r of REPORT_REASONS) expect(isReportReason(r.code)).toBe(true);
    for (const bad of ["", "SPAM", "xoa", undefined, null, 1]) expect(isReportReason(bad)).toBe(false);
    expect(reportReasonLabel("spam")).toBe("Spam hoặc quảng cáo");
    expect(reportReasonLabel("la")).toBe("la");
  });

  it("thông báo lỗi tiếng Việt cho từng lý do bị từ chối", () => {
    expect(reportErrorMessage({ code: "23505", message: "duplicate key" })).toContain("đã báo cáo");
    expect(reportErrorMessage({ message: "report_own_post" })).toContain("chính mình");
    expect(reportErrorMessage({ message: "report_post_unavailable" })).toContain("không còn hiển thị");
    expect(reportErrorMessage({ message: "report_rate_limit" })).toContain("10 bài");
    expect(reportErrorMessage({ message: "lỗi khác" })).toBe("Không gửi được báo cáo, vui lòng thử lại.");
  });
});

describe("trang cá nhân có thanh riêng (T52)", () => {
  it("/ca-nhan ẩn thanh đầu và chân trang của site, các trang khác thì không", () => {
    expect(isProfilePath("/ca-nhan")).toBe(true);
    expect(isProfilePath("/ca-nhan/cai-dat")).toBe(true);
    for (const p of ["/", "/ca-nhan-khac", "/cong-dong", "/watchlist", null]) expect(isProfilePath(p)).toBe(false);
    expect(hidesSiteChrome("/ca-nhan")).toBe(true);
    expect(hidesSiteChrome("/admin")).toBe(true);
    expect(hidesSiteChrome("/dang-nhap")).toBe(true);
    expect(hidesSiteChrome("/cong-dong")).toBe(false);
    expect(hidesSiteChrome("/")).toBe(false);
  });
});

describe("khối Đối tác & Hợp tác (T53)", () => {
  it("email liên hệ: chỉ nhận địa chỉ hợp lệ, bỏ khoảng trắng; thiếu hoặc sai thì null", () => {
    expect(partnerEmail("hop-tac@reviewphim.vn")).toBe("hop-tac@reviewphim.vn");
    expect(partnerEmail("  a@b.co  ")).toBe("a@b.co");
    for (const bad of [undefined, "", "   ", "khong-co-a-cong", "a@b", "a b@c.vn", "<x@y.vn>", `${"a".repeat(250)}@b.vn`]) expect(partnerEmail(bad)).toBeNull();
  });

  it("liên kết mailto mã hóa tiêu đề", () => {
    expect(partnerMailto("a@b.co")).toBe("mailto:a@b.co?subject=%C4%90%E1%BB%81%20xu%E1%BA%A5t%20h%E1%BB%A3p%20t%C3%A1c%20ReviewPhim.vn");
    expect(partnerMailto("a@b.co", "x y&z")).toBe("mailto:a@b.co?subject=x%20y%26z");
  });

  it("bản thật chỉ hiện khối khi có email; bản local và xem trước luôn hiện", () => {
    expect(showPartner("a@b.co", false)).toBe(true);
    expect(showPartner(null, false)).toBe(false);
    expect(showPartner(null, true)).toBe(true);
  });

  it("nội dung không có số liệu, giá tiền hay tên thương hiệu bên thứ ba", () => {
    const text = [...PARTNER_TYPES, ...PARTNER_FORMS.flatMap((f) => [f.title, f.text])].join(" ");
    expect(PARTNER_TYPES).toHaveLength(6);
    expect(PARTNER_FORMS).toHaveLength(6);
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/CGV|Lotte|VieON|Netflix|FPT|Toho|Warner|Disney|Galaxy/i);
  });
});

describe("công tắc ẩn xem phim và tin tức (T54)", () => {
  it("mặc định tắt; chỉ đúng chữ true mới bật", () => {
    expect(watchEnabled(undefined)).toBe(false);
    expect(watchEnabled("")).toBe(false);
    expect(watchEnabled("1")).toBe(false);
    expect(watchEnabled("true")).toBe(true);
    expect(watchEnabled(" TRUE ")).toBe(true);
    expect(newsEnabled(undefined)).toBe(false);
    expect(newsEnabled("true")).toBe(true);
  });
  it("tắt tin tức thì menu không có mục Tin tức, kể cả bản xem trước và khi đã có bài", () => {
    expect(navItems(true, true, true, false).map((i) => i.href)).toEqual(["/", "/review", "/cong-dong", "/watchlist"]);
    expect(navItems(true, true, true, true).map((i) => i.href)).toContain("/tin-tuc");
  });
});

describe("ảnh trong bình luận (T54 đợt 2)", () => {
  const U = "a1111111-1111-4111-8111-111111111111";
  const F = "b2222222-2222-4222-8222-222222222222";
  it("công tắc ảnh mặc định tắt", () => {
    expect(imagesEnabled(undefined)).toBe(false);
    expect(imagesEnabled("true")).toBe(true);
  });
  it("kiểm tra file chọn: loại và dung lượng", () => {
    expect(checkSourceImage({ type: "image/png", size: 1000 })).toBeNull();
    expect(checkSourceImage({ type: "image/webp", size: POST_IMAGE_SOURCE_MAX })).toBeNull();
    expect(checkSourceImage({ type: "image/gif", size: 1000 })).toBe(POST_IMAGE_ERRORS.type);
    expect(checkSourceImage({ type: "application/pdf", size: 1000 })).toBe(POST_IMAGE_ERRORS.type);
    expect(checkSourceImage({ type: "image/jpeg", size: POST_IMAGE_SOURCE_MAX + 1 })).toBe(POST_IMAGE_ERRORS.source);
  });
  it("thu nhỏ giữ tỉ lệ, không phóng to", () => {
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitSize(3200, 1600)).toEqual({ width: 1600, height: 800 });
    expect(fitSize(1000, 4000)).toEqual({ width: 400, height: 1600 });
    expect(fitSize(1600, 1600)).toEqual({ width: 1600, height: 1600 });
    expect(fitSize(10000, 1)).toEqual({ width: 1600, height: 1 });
  });
  it("đường dẫn: đúng thư mục của người dùng và đuôi webp", () => {
    const p = imagePath(U, F);
    expect(p).toBe(`${U}/${F}.webp`);
    expect(isOwnImagePath(p, U)).toBe(true);
    expect(isOwnImagePath(p, F)).toBe(false);
    expect(isOwnImagePath(`${U}/${F}.png`, U)).toBe(false);
    expect(isOwnImagePath(`${U}/../${F}.webp`, U)).toBe(false);
    expect(isOwnImagePath(`${U}/x/${F}.webp`, U)).toBe(false);
  });
  it("địa chỉ ảnh công khai và làm sạch danh sách", () => {
    expect(imageUrl("u/f.webp", "https://abc.supabase.co")).toBe("https://abc.supabase.co/storage/v1/object/public/post-images/u/f.webp");
    expect(cleanImagePaths(["a", " a ", "", null, "b"])).toEqual(["a", "b"]);
  });
});
