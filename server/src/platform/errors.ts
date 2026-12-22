export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: Array<{ field: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Array<{ field: string; message: string }>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}
