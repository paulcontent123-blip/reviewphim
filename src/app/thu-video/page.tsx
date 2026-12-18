import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VideoTestPlayer } from "@/components/VideoTestPlayer";
import { watchEnabled } from "@/lib/features";
import { testEpisodes } from "@/lib/video-test";

// Trang thử nội bộ (T44): đọc biến môi trường lúc chạy, không cho lập chỉ mục.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thử xem video", robots: { index: false, follow: false } };

export default function VideoTestPage() {
  if (!watchEnabled()) notFound();
  const episodes = testEpisodes(process.env.BUNNY_TEST_LIBRARY_ID, process.env.BUNNY_TEST_VIDEO_IDS);
  if (episodes.length === 0) notFound();
  return (
    <div className="wrap">
      <h1 className="mb-4 font-display text-2xl text-fg">Thử xem video nhiều tập</h1>
      <VideoTestPlayer episodes={episodes} />
    </div>
  );
}
