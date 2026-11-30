import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { HttpError, parseBody, requireAdmin, route } from "@/lib/api";
import { ADMIN_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { adminProfileSchema } from "@/lib/validation";
import { AdminUser } from "@/models";

export const PUT = route(async (req: Request) => {
  const session = await requireAdmin();
  const data = await parseBody(req, adminProfileSchema);
  const user = await AdminUser.findById(session.sub);
  if (!user) throw new HttpError(404, "Admin not found");

  const changingSensitive = data.newPassword || data.email !== user.email;
  if (changingSensitive) {
    if (!data.currentPassword || !(await bcrypt.compare(data.currentPassword, user.passwordHash))) {
      throw new HttpError(400, "Current password is incorrect");
    }
  }
  if (data.email !== user.email && (await AdminUser.exists({ email: data.email, _id: { $ne: user._id } }))) {
    throw new HttpError(409, "Another admin already uses this email");
  }
  user.name = data.name;
  user.email = data.email;
  if (data.newPassword) user.passwordHash = await bcrypt.hash(data.newPassword, 12);
  await user.save();

  // Re-issue the session so the header shows the new name/email.
  const token = await signSession({ sub: String(user._id), email: user.email, name: user.name, role: user.role });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, sessionCookieOptions);
  return res;
});
