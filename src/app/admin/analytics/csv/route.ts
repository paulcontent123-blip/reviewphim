import { NextResponse, type NextRequest } from "next/server";
import { parseDays, reportCsv } from "@/lib/admin-report";
import { adminReport, requireAdmin } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  await requireAdmin("/admin/analytics");
  const days = parseDays(request.nextUrl.searchParams.get("ngay"));
  const { daily, films } = await adminReport(days);
  return new NextResponse(reportCsv(daily, films), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bao-cao-${days}-ngay-${daily[0]?.day ?? ""}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
