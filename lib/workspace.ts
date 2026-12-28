import { cookies } from "next/headers";
import { z } from "zod";

export const WORKSPACE_COOKIE = "flowforge_workspace";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Returns the visitor's private workspace id, creating one on their first request. Call from route handlers only. */
export async function getWorkspaceId(): Promise<string> {
  const store = await cookies();
  const existing = z.uuid().safeParse(store.get(WORKSPACE_COOKIE)?.value);
  if (existing.success) return existing.data;

  const workspaceId = crypto.randomUUID();
  store.set(WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
  return workspaceId;
}
