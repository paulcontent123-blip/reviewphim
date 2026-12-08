import Image from "next/image";
import { categoryByKey } from "@/lib/news";

/** Ảnh bìa bài; chưa có ảnh (hoặc ảnh ngoài hỏng) thì nền chuyển màu theo thể loại với biểu tượng thể loại. */
export function NewsCover({ category, src, label = true, className = "h-36" }: { category: string; src: string | null; label?: boolean; className?: string }) {
  const cat = categoryByKey(category);
  const color = cat?.color ?? "#5A5650";
  return (
    <div className={`relative flex items-center justify-center overflow-hidden text-4xl ${className}`} style={{ background: `linear-gradient(135deg, ${color}55, #1a1a2e)` }}>
      <span aria-hidden>{cat?.icon ?? "📰"}</span>
      {src && <Image src={src} alt="" fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" />}
      {label && cat && (
        <span className="absolute left-2 top-2 rounded px-2 py-0.5 text-[10px] font-bold uppercase text-white" style={{ background: color }}>
          {cat.label}
        </span>
      )}
    </div>
  );
}
