export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** Maps thrown errors to responses; unknown errors are logged and become 500s. */
export function errorResponse(err: unknown) {
  if (err instanceof HttpError)
    return Response.json(
      { error: err.message, ...err.body },
      { status: err.status },
    );
  if (err instanceof Error && err.message === "User not authenticated")
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  console.error(err);
  return Response.json({ error: "Internal server error" }, { status: 500 });
}
