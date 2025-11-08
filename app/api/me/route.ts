import { NextResponse, NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const me = await getCurrentUser(req);
  if (!me) return NextResponse.json({ authenticated: false });
  return NextResponse.json({ authenticated: true, user: me });
}
