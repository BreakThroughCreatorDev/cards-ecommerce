// Framework-neutral error type shared by the Next.js apps and the NestJS backend.
export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}
