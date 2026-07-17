import { NextRequest } from "next/server";
import { SESSION_COOKIE, getUserIdFromToken } from "./auth";

// Resolves the logged-in user's id from the session cookie (verifies the JWT).
export async function getUserId(req: NextRequest): Promise<string | null> {
  return getUserIdFromToken(req.cookies.get(SESSION_COOKIE)?.value);
}
