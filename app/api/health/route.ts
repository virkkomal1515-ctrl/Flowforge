import { NextResponse } from "next/server";
import { supabaseRequest } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Reads at most one id to confirm the database answers. Scheduled in vercel.json. Returns no workflow data. */
export async function GET() {
  try {
    const result = await supabaseRequest<unknown[]>("workflows?select=id&limit=1");
    if (result.error) throw new Error(result.error);
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "unavailable" }, { status: 503 });
  }
}
