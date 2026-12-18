import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/** Cron của Vercel gửi Authorization: Bearer $CRON_SECRET. Thiếu CRON_SECRET thì từ chối mọi yêu cầu. */
export function cronAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}
