export const ok = (data: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }]
});

/** Connection failures are AggregateErrors with an empty message; fall back to the error code. */
const describe = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  const code = (error as { code?: string }).code;
  return error.message || (code ? `Database error: ${code} (check PG* settings in .env)` : error.name);
};

export const fail = (error: unknown) => ({
  content: [{ type: "text" as const, text: describe(error) }],
  isError: true
});

/** Wrap a handler so a database error becomes an MCP error result instead of a crash. */
export const safe =
  <A>(fn: (args: A) => Promise<unknown>) =>
  async (args: A) => {
    try {
      return ok(await fn(args));
    } catch (error) {
      return fail(error);
    }
  };
