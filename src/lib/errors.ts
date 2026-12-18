// Framework-neutral error type shared by the Next.js apps and the NestJS backend.
export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

/**
 * Maps a PostgreSQL error (raised directly by `pg`, or wrapped by Drizzle as its `cause`) to the
 * response the APIs send. Returns null for anything else.
 */
export function databaseErrorResponse(err: unknown): { status: number; error: string } | null {
  for (let e = err, depth = 0; e && typeof e === "object" && depth < 3; e = (e as { cause?: unknown }).cause, depth++) {
    const code = (e as { code?: unknown }).code;
    if (typeof code !== "string" || !/^[0-9A-Z]{5}$/.test(code)) continue;
    if (code === "23505") return { status: 409, error: "A record with this slug/email already exists." };
    if (code === "23503") return { status: 409, error: "This record is linked to other records." };
    if (code === "22P02") return { status: 400, error: "Invalid id" };
    if (code.startsWith("22") || code.startsWith("23")) return { status: 422, error: "Invalid data" };
  }
  return null;
}
