import { NextResponse, type NextRequest } from "next/server";
import { hasSupabase } from "@/lib/env";
import { sessionClient } from "@/lib/supabase/server";
import { callbackDestination } from "@/lib/auth-callback";
import { safeNext } from "@/lib/text";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const next = safeNext(params.get("next"));
  const db = hasSupabase ? await sessionClient() : null;
  let exchanged = false;
  // Supabase báo lỗi (link hết hạn...) thì không đổi mã.
  if (db && code && !params.get("error_code")) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    exchanged = !error;
  }
  const { to, signOut } = callbackDestination({ type: params.get("type"), next, exchanged });
  // Chỉ đăng xuất phiên trên trình duyệt này, không động tới thiết bị khác.
  if (db && signOut) await db.auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL(to, request.nextUrl.origin));
}
