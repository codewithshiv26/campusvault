export class AppError extends Error {
  status: number;
  code: string;
  /** Optional structured details merged into the API error payload. */
  details?: Record<string, unknown>;

  constructor(
    message: string,
    status = 400,
    code = "BAD_REQUEST",
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function assert(
  condition: unknown,
  message: string,
  status = 400,
  code = "BAD_REQUEST",
): asserts condition {
  if (!condition) {
    throw new AppError(message, status, code);
  }
}
