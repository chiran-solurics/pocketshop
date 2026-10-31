// Every api/ function returns this instead of throwing.
export type Result<T> = { data: T; error: null } | { data: null; error: string };

export function ok<T>(data: T): Result<T> {
  return { data, error: null };
}

export function fail<T = never>(error: unknown): Result<T> {
  const message = error instanceof Error ? error.message : String(error);
  return { data: null, error: message };
}
