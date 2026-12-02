import type { ReactNode } from "react";

/** Thẻ viền có tiêu đề kèm thanh vàng bên trái (d-section của demo). */
export function DetailSection({ title, id, action, children }: { title: string; id?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-32 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="sec-title border-l-4 border-gold pl-3 text-lg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
