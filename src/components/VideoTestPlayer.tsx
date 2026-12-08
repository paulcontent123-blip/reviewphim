"use client";

import { useState } from "react";
import type { TestEpisode } from "@/lib/video-test";

// Chỉ tạo iframe sau khi bấm, để mở trang không tốn băng thông video.
export function VideoTestPlayer({ episodes }: { episodes: TestEpisode[] }) {
  const [current, setCurrent] = useState<TestEpisode | null>(null);
  return (
    <>
      <div className="aspect-video w-full overflow-hidden rounded-lg border border-line bg-bg2">
        {current ? (
          <iframe
            key={current.id}
            src={`${current.src}?autoplay=false&preload=false`}
            title={`Tập ${current.number}`}
            className="h-full w-full border-0"
            allow="fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        ) : (
          <p className="flex h-full items-center justify-center p-4 text-center text-fg2">Chọn một tập để xem</p>
        )}
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {episodes.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => setCurrent(e)}
              aria-pressed={current?.id === e.id}
              className={`min-h-11 w-full rounded-md border px-3 text-sm ${
                current?.id === e.id ? "border-gold text-goldtext" : "border-line text-fg2"
              }`}
            >
              Tập {e.number}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
