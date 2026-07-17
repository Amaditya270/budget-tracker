import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import { User } from "@/lib/models/User";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth";

// Signup is gated by an invite code so a public URL can't be used to create
// accounts. Set SIGNUP_CODE (falls back to APP_PASSWORD) and share it privately.
export async function POST(req: NextRequest) {
  await connectToDatabase();
  const { name, email, password, code } = await req.json().catch(() => ({}));

  const inviteCode = process.env.SIGNUP_CODE || process.env.APP_PASSWORD;
  if (!inviteCode || code !== inviteCode) {
    return NextResponse.json({ error: "Invalid invite code" }, { status: 403 });
  }
  if (!name || !email || !password) {
    return NextResponse.json({ error: "Name, email and password are required" }, { status: 400 });
  }
  if (String(password).length < 6) {
    return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  if (await User.findOne({ email: normalizedEmail })) {
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name: String(name).trim(), email: normalizedEmail, passwordHash });

  const token = await createSessionToken(user._id.toString());
  const res = NextResponse.json({ ok: true, name: user.name });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
