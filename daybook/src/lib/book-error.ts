/** The book database never answered, so a password was not checked. */
export class BookUnavailableError extends Error {
  constructor(message = "The book database is not available.") {
    super(message);
    this.name = "BookUnavailableError";
  }
}

export function isBookUnavailable(error: unknown): boolean {
  if (error instanceof BookUnavailableError) return true;
  if (!error || typeof error !== "object") return false;
  if ("name" in error && (error as { name: unknown }).name === "BookUnavailableError") return true;
  const message = error instanceof Error ? error.message : "";
  return message.includes("DATABASE_URL is not set");
}
