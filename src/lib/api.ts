// Helpers shared by Route Handlers: JSON responses, error mapping and admin guards.
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { ADMIN_COOKIE, verifySession, type AdminSession } from "./auth";
import { isId } from "./db";

import { databaseErrorResponse, HttpError } from "./errors";
export { HttpError };

export const ok = (data: unknown, init?: number) =>
  NextResponse.json(data, { status: init ?? 200 });

export function handleError(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message, details: err.details }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", details: err.flatten() },
      { status: 422 }
    );
  }
  const dbError = databaseErrorResponse(err);
  if (dbError) return NextResponse.json({ error: dbError.error }, { status: dbError.status });
  console.error(err);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

/** Wrap a handler: turns thrown errors into JSON responses. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err) {
      return handleError(err);
    }
  };
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  return verifySession(store.get(ADMIN_COOKIE)?.value);
}

/** Server-side guard used by every admin API (defence in depth on top of middleware). */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new HttpError(401, "Unauthorized");
  return session;
}

export async function parseBody<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.output<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
  return schema.parse(json);
}

export function assertId(id: string) {
  if (!isId(id)) throw new HttpError(400, "Invalid id");
}
