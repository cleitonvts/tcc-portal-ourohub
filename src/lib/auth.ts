import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { auth, getAuth } from "@clerk/nextjs/server";
import type { NextRequest } from "next/server";

export type AppRole = "admin" | "bolsista";

export interface CurrentUser {
  clerkId: string;
  appUserId: string; // uuid
  role: AppRole;
}

async function getOrCreateAppUser(clerkId: string): Promise<CurrentUser> {
  const { data: existing } = await supabaseAdmin
    .from("app_users")
    .select("id, role")
    .eq("clerk_id", clerkId)
    .single();

  const defaultAdmin = process.env.DEFAULT_ADMIN_CLERK_ID;
  if (existing) {
    // If this user is configured as the bootstrap admin, ensure role is admin
    if (defaultAdmin === clerkId && existing.role !== "admin") {
      const { data: updated } = await supabaseAdmin
        .from("app_users")
        .update({ role: "admin" })
        .eq("id", existing.id)
        .select("id, role")
        .single();
      if (updated) {
        return { clerkId, appUserId: updated.id, role: updated.role as AppRole };
      }
      return { clerkId, appUserId: existing.id, role: "admin" };
    }
    return { clerkId, appUserId: existing.id, role: existing.role as AppRole };
  }

  // Default role bolsista; allow bootstrap admin via env
  const initialRole: AppRole = defaultAdmin === clerkId ? "admin" : "bolsista";

  const { data: created, error } = await supabaseAdmin
    .from("app_users")
    .insert({ clerk_id: clerkId, role: initialRole })
    .select("id, role")
    .single();

  if (error || !created) {
    throw new Error("Failed to ensure app user");
  }
  return { clerkId, appUserId: created.id, role: created.role as AppRole };
}

function resolveClerkId(req?: NextRequest): string | null {
  if (req) {
    const fromReq = getAuth(req);
    if (fromReq?.userId) return fromReq.userId;
  }
  const { userId } = auth();
  return userId ?? null;
}

export async function getCurrentUser(req?: NextRequest): Promise<CurrentUser | null> {
  const userId = resolveClerkId(req);
  if (!userId) return null;
  return getOrCreateAppUser(userId);
}

export async function requireRole(min: AppRole, req?: NextRequest): Promise<CurrentUser> {
  const user = await getCurrentUser(req);
  if (!user) throw new Error("Not authenticated");
  if (min === "admin" && user.role !== "admin") throw new Error("Forbidden");
  return user;
}

export async function isAdmin(req?: NextRequest): Promise<boolean> {
  const u = await getCurrentUser(req);
  return u?.role === "admin";
}
