import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { HttpError, parseBody, route } from "@/lib/api";
import { ADMIN_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { loginSchema } from "@/lib/validation";
import { AdminUser } from "@/models";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
// Used to keep response time constant when the email doesn't exist.
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser-not-a-real-password", 12);

export const POST = route(async (req: Request) => {
  rateLimit(req, "admin-login", 10, 15 * 60_000);
  const { email, password } = await parseBody(req, loginSchema);
  const user = await AdminUser.findOne({ email });

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    throw new HttpError(423, "Too many failed attempts. Try again in a few minutes.");
  }
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    if (user) {
      user.failedLogins = (user.failedLogins || 0) + 1;
      if (user.failedLogins >= MAX_FAILS) {
        user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60_000);
        user.failedLogins = 0;
      }
      await user.save();
    }
    throw new HttpError(401, "Invalid email or password");
  }

  user.failedLogins = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const token = await signSession({ sub: String(user._id), email: user.email, name: user.name, role: user.role });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, sessionCookieOptions);
  return res;
});
