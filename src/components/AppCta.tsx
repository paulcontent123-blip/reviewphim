/** Hộp "Tải ReviewPhim.vn" theo demo. Chưa có ứng dụng nên chỉ là khối mẫu, hiện khi showDemoSections(). */
export function AppCta() {
  return (
    <aside className="rounded-xl bg-[#14131a] p-4 text-center text-white" data-demo-section>
      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Nội dung mẫu</p>
      <h2 className="mt-1 font-display text-lg font-bold">Tải ReviewPhim.vn</h2>
      <p className="mt-1 text-xs text-white/60">Offline · Thông báo tập mới · Watch Party</p>
      <div className="mt-3 flex justify-center gap-2">
        {["iOS", "Android"].map((os) => (
          <span key={os} className="inline-flex min-h-[44px] items-center rounded-lg border border-white/20 px-4 text-xs font-semibold">
            {os} · sắp có
          </span>
        ))}
      </div>
    </aside>
  );
}
