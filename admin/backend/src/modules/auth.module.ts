import { Body, Controller, Get, HttpCode, Module, Post, Put, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { ADMIN_COOKIE, sessionCookieOptions, signSession, type AdminSession } from "@/lib/auth";
import { adminProfileSchema, loginSchema } from "@/lib/validation";
import { AdminUser, Enquiry, UploadedFile } from "@/models";
import { loadSettings } from "@/core/settings";
import { AdminGuard, CurrentAdmin, HttpError, parse, rateLimit } from "../common/http";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
// Keeps response time constant when the email doesn't exist.
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser-not-a-real-password", 12);

async function setSessionCookie(res: Response, user: { _id: unknown; email: string; name: string; role: string }) {
  const token = await signSession({ sub: String(user._id), email: user.email, name: user.name, role: user.role });
  res.cookie(ADMIN_COOKIE, token, { ...sessionCookieOptions, maxAge: sessionCookieOptions.maxAge * 1000 });
}

@Controller("admin/auth")
export class AuthController {
  /** Public: name and logo for the login screen. */
  @Get("branding")
  async branding() {
    const s = await loadSettings();
    return { siteName: s.siteName, logoUrl: s.logoUrl ?? "" };
  }

  @Post("login")
  @HttpCode(200)
  async login(@Req() req: Request, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    rateLimit(req, "admin-login", 10, 15 * 60_000);
    const { email, password } = parse(loginSchema, body);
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
    await setSessionCookie(res, user);
    return { ok: true };
  }

  @Post("logout")
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(ADMIN_COOKIE, { path: "/" });
    return { ok: true };
  }

  /** The signed-in admin plus what the admin shell needs (site name, sidebar badges). */
  @Get("me")
  @UseGuards(AdminGuard)
  async me(@CurrentAdmin() admin: AdminSession) {
    const [settings, newEnquiries, newDesigns] = await Promise.all([
      loadSettings(),
      Enquiry.countDocuments({ status: "new" }),
      UploadedFile.countDocuments({ kind: "design", status: "new" }),
    ]);
    return {
      admin: { id: admin.sub, name: admin.name, email: admin.email, role: admin.role },
      siteName: settings.siteName,
      logoUrl: settings.logoUrl ?? "",
      badges: { enquiries: newEnquiries, designs: newDesigns },
    };
  }
}

@Controller("admin/profile")
@UseGuards(AdminGuard)
export class ProfileController {
  @Put()
  async update(@CurrentAdmin() session: AdminSession, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const data = parse(adminProfileSchema, body);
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
    await setSessionCookie(res, user);
    return { ok: true };
  }
}

@Module({ controllers: [AuthController, ProfileController] })
export class AuthModule {}
