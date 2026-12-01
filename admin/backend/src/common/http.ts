import {
  ArgumentsHost,
  CanActivate,
  Catch,
  createParamDecorator,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
} from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { HttpError } from "@/lib/errors";
import { ADMIN_COOKIE, verifySession, type AdminSession } from "@/lib/auth";
import { rateLimit as sharedRateLimit } from "@/lib/rateLimit";
import { ALLOWED_ORIGINS } from "../config";

export { HttpError };

/** Validate a request body/query with one of the shared Zod schemas (src/lib/validation.ts). */
export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  return schema.parse(data);
}

export function assertObjectId(id: string) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid id");
}

/** Plain JSON copy of lean Mongoose documents (ObjectIds and Dates become strings). */
export function plain<T>(doc: unknown): T {
  return JSON.parse(JSON.stringify(doc)) as T;
}

/**
 * Turns every error into the JSON shape the admin UI expects: { error, details? } with the same
 * status codes the previous Next.js API used.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly log = new Logger("API");

  catch(err: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const send = (status: number, body: Record<string, unknown>) => res.status(status).json(body);

    if (err instanceof HttpError) return send(err.status, { error: err.message, details: err.details });
    if (err instanceof ZodError) return send(422, { error: "Validation failed", details: err.flatten() });
    if (err instanceof mongoose.Error.ValidationError) return send(422, { error: err.message });
    if (typeof err === "object" && err && "code" in err && (err as { code: number }).code === 11000) {
      return send(409, { error: "A record with this slug/email already exists." });
    }
    if (err instanceof HttpException) {
      const r = err.getResponse();
      const message = typeof r === "string" ? r : ((r as { message?: string | string[] }).message ?? err.message);
      return send(err.getStatus(), { error: Array.isArray(message) ? message.join(", ") : message });
    }
    this.log.error(err instanceof Error ? err.stack ?? err.message : String(err));
    return send(500, { error: "Something went wrong" });
  }
}

export type AdminRequest = Request & { admin?: AdminSession };

/** Every admin endpoint requires a valid session cookie (signed JWT, see src/lib/auth.ts). */
@Injectable()
export class AdminGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AdminRequest>();
    const session = await verifySession(req.cookies?.[ADMIN_COOKIE]);
    if (!session) throw new HttpError(401, "Unauthorized");
    req.admin = session;
    return true;
  }
}

/** The signed-in admin, set by AdminGuard. */
export const CurrentAdmin = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AdminRequest>().admin as AdminSession;
});

/** CSRF defence: state-changing requests that carry an Origin must come from the admin app. */
export function csrfMiddleware(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin && !["GET", "HEAD", "OPTIONS"].includes(req.method) && !ALLOWED_ORIGINS.has(origin)) {
    res.status(403).json({ error: "Cross-origin request blocked" });
    return;
  }
  next();
}

/** Reuses the shared fixed-window limiter with an Express request. */
export function rateLimit(req: Request, name: string, limit: number, windowMs: number) {
  const headers = new Headers();
  const fwd = req.headers["x-forwarded-for"];
  headers.set("x-forwarded-for", (Array.isArray(fwd) ? fwd[0] : fwd) || req.ip || "local");
  sharedRateLimit({ headers } as unknown as globalThis.Request, name, limit, windowMs);
}
