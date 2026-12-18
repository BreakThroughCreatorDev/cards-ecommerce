import { Body, Controller, Get, HttpCode, Module, Post, Put, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { ADMIN_COOKIE, sessionCookieOptions, signSession, type AdminSession } from "@/lib/auth";
import { adminProfileSchema, loginSchema } from "@/lib/validation";
import { and, count, eq, ne } from "drizzle-orm";
import { db, isId } from "@/lib/db";
import { adminUsers, enquiries, uploadedFiles } from "@/db/schema";
import { loadSettings } from "@/core/settings";
import { AdminGuard, CurrentAdmin, HttpError, parse, rateLimit } from "../common/http";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
// Keeps response time constant when the email doesn't exist.
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser-not-a-real-password", 12);

async function setSessionCookie(res: Response, user: { id: string; email: string; name: string; role: string }) {
  const token = await signSession({ sub: user.id, email: user.email, name: user.name, role: user.role });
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
    const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);

    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      throw new HttpError(423, "Too many failed attempts. Try again in a few minutes.");
    }
    const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) {
      if (user) {
        const fails = (user.failedLogins || 0) + 1;
        await db
          .update(adminUsers)
          .set(fails >= MAX_FAILS ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedLogins: fails })
          .where(eq(adminUsers.id, user.id));
      }
      throw new HttpError(401, "Invalid email or password");
    }
    await db
      .update(adminUsers)
      .set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() })
      .where(eq(adminUsers.id, user.id));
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
      db.select({ n: count() }).from(enquiries).where(eq(enquiries.status, "new")),
      db.select({ n: count() }).from(uploadedFiles).where(and(eq(uploadedFiles.kind, "design"), eq(uploadedFiles.status, "new"))),
    ]);
    return {
      admin: { id: admin.sub, name: admin.name, email: admin.email, role: admin.role },
      siteName: settings.siteName,
      logoUrl: settings.logoUrl ?? "",
      badges: { enquiries: newEnquiries[0].n, designs: newDesigns[0].n },
    };
  }
}

@Controller("admin/profile")
@UseGuards(AdminGuard)
export class ProfileController {
  @Put()
  async update(@CurrentAdmin() session: AdminSession, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const data = parse(adminProfileSchema, body);
    const [user] = isId(session.sub)
      ? await db.select().from(adminUsers).where(eq(adminUsers.id, session.sub)).limit(1)
      : [];
    if (!user) throw new HttpError(404, "Admin not found");

    const changingSensitive = data.newPassword || data.email !== user.email;
    if (changingSensitive) {
      if (!data.currentPassword || !(await bcrypt.compare(data.currentPassword, user.passwordHash))) {
        throw new HttpError(400, "Current password is incorrect");
      }
    }
    if (data.email !== user.email) {
      const [taken] = await db
        .select({ id: adminUsers.id })
        .from(adminUsers)
        .where(and(eq(adminUsers.email, data.email), ne(adminUsers.id, user.id)))
        .limit(1);
      if (taken) throw new HttpError(409, "Another admin already uses this email");
    }
    const [updated] = await db
      .update(adminUsers)
      .set({
        name: data.name,
        email: data.email,
        ...(data.newPassword ? { passwordHash: await bcrypt.hash(data.newPassword, 12) } : {}),
      })
      .where(eq(adminUsers.id, user.id))
      .returning();
    // Re-issue the session so the header shows the new name/email.
    await setSessionCookie(res, updated);
    return { ok: true };
  }
}

@Module({ controllers: [AuthController, ProfileController] })
export class AuthModule {}
