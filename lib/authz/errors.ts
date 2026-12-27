/** Thrown when a request has no valid session. */
export class UnauthorizedError extends Error {
  readonly status = 401;

  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Thrown when a session exists but the role matrix denies the operation. */
export class ForbiddenError extends Error {
  readonly status = 403;

  constructor(
    readonly action: string,
    readonly resource: string,
  ) {
    super(`Permission denied: ${action} on ${resource}`);
    this.name = "ForbiddenError";
  }
}

export function statusForError(error: unknown): number | undefined {
  if (error instanceof UnauthorizedError) return 401;
  if (error instanceof ForbiddenError) return 403;
  return undefined;
}
