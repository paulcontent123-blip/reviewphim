import Link from "next/link";
import { communityHref, COMMUNITY_MENU, type CommunityMuc } from "@/lib/community";
import type { TagCount, TopReviewer } from "@/lib/data/community";
import { initials } from "@/lib/text";

const BOX = "card mb-3 p-3";
const TITLE = "mb-2 text-[10.5px] font-extrabold uppercase tracking-wider text-fg3";

/** Menu lọc bên trái; hẹp thì thành hàng chip cuộn ngang. */
export function CommunityMenu({ active }: { active: CommunityMuc }) {
  return (
    <nav aria-label="Lọc bài" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 lg:mx-0 lg:block lg:overflow-hidden lg:rounded-xl lg:border lg:border-line lg:bg-bg2 lg:p-0">
      {COMMUNITY_MENU.map((m) => (
        <Link
          key={m.muc}
          href={communityHref({ muc: m.muc })}
          aria-current={active === m.muc ? "page" : undefined}
          prefetch={false}
          className="chip shrink-0 aria-[current=page]:!border-goldtext aria-[current=page]:!bg-goldtext aria-[current=page]:!text-white lg:flex lg:min-h-[44px] lg:items-center lg:rounded-none lg:border-0 lg:border-l-2 lg:border-transparent lg:bg-transparent lg:px-3 lg:text-[12.5px] lg:font-medium lg:text-fg2 lg:hover:bg-bg3 lg:aria-[current=page]:!border-goldtext lg:aria-[current=page]:!bg-[rgba(196,125,16,0.05)] lg:aria-[current=page]:!text-goldtext"
        >
          <span aria-hidden className="mr-1.5">
            {m.icon}
          </span>
          {m.label}
        </Link>
      ))}
    </nav>
  );
}

const EMPTY = "py-1 text-xs text-fg3";

/** "Hashtag nổi bật" (cột trái). Chưa có dữ liệu thì hiện khung trống như demo. */
export function TagCloud({ tags }: { tags: TagCount[] }) {
  return (
    <section aria-label="Hashtag nổi bật" className={BOX}>
      <h2 className={TITLE}>Hashtag nổi bật</h2>
      {!tags.length && <p className={EMPTY}>Chưa có hashtag nào.</p>}
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <Link key={t.tag} href={communityHref({ tag: t.tag })} prefetch={false} className="inline-flex min-h-[32px] items-center rounded-full border border-[rgba(21,101,192,0.13)] bg-[rgba(21,101,192,0.07)] px-2.5 text-[11px] text-blue hover:bg-blue hover:text-white">
            #{t.tag}
          </Link>
        ))}
      </div>
    </section>
  );
}

/** "Trending bây giờ" (cột phải): hashtag kèm số bài. Chưa có dữ liệu thì hiện khung trống. */
export function TrendingBox({ tags }: { tags: TagCount[] }) {
  return (
    <section aria-label="Trending bây giờ" className={BOX}>
      <h2 className={TITLE}>
        <span aria-hidden>🔥 </span>Trending bây giờ
      </h2>
      {!tags.length && <p className={EMPTY}>Chưa có hashtag nào. Hãy đăng bài kèm #hashtag.</p>}
      <ol>
        {tags.map((t, i) => (
          <li key={t.tag}>
            <Link href={communityHref({ tag: t.tag })} prefetch={false} className="flex min-h-[40px] items-center gap-2 border-b border-line last:border-b-0 hover:text-goldtext">
              <span className="w-4 font-display text-[13px] font-extrabold text-[#c4bdb0]">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">#{t.tag}</span>
              <span className="text-[10px] text-fg3">{t.posts} bài</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** "Top Reviewer tuần" (cột phải). Chưa có dữ liệu thì hiện khung trống. */
export function TopReviewersBox({ reviewers }: { reviewers: TopReviewer[] }) {
  return (
    <section aria-label="Top Reviewer tuần" className={BOX}>
      <h2 className={TITLE}>
        <span aria-hidden>👤 </span>Top Reviewer tuần
      </h2>
      {!reviewers.length && <p className={EMPTY}>Chưa có review nào trong tuần.</p>}
      <ol>
        {reviewers.map((r) => (
          <li key={r.display_name} className="flex min-h-[40px] items-center gap-2 border-b border-line last:border-b-0">
            <span aria-hidden className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold to-crimson text-[10px] font-bold text-white">
              {initials(r.display_name)}
            </span>
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{r.display_name}</span>
            <span className="text-[10px] text-fg3">{r.reviews} review</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
