import { stripShelfSecrets } from "./crew";
import { sql } from "./db";
import { mergeShelfJson, validShareCode } from "./share";

const MAX_SHELF = 1_500_000;

export async function readShared(code: string): Promise<string | null> {
  const key = code.trim().toUpperCase();
  if (!validShareCode(key)) return null;
  const rows = await sql<{ shelf: string }>("select shelf from shared_books where code = $1", [key]);
  const shelf = rows[0]?.shelf;
  return shelf ? stripShelfSecrets(shelf) : null;
}

export async function writeShared(code: string, shelf: string): Promise<{ shelf: string } | { error: string }> {
  const key = code.trim().toUpperCase();
  if (!validShareCode(key)) return { error: "That code doesn't look right." };
  if (shelf.length > MAX_SHELF) return { error: "That book is too big to share." };
  let parsed: unknown;
  try {
    parsed = JSON.parse(shelf) as unknown;
  } catch {
    return { error: "That book didn't read." };
  }
  if (!parsed || typeof parsed !== "object") return { error: "That book didn't read." };
  const safe = stripShelfSecrets(shelf);
  const current = await readShared(key);
  const merged = stripShelfSecrets(current ? mergeShelfJson(current, safe) : safe);
  await sql(
    `insert into shared_books (code, shelf) values ($1, $2)
     on conflict (code) do update set shelf = excluded.shelf, updated_at = now()`,
    [key, merged],
  );
  return { shelf: merged };
}
