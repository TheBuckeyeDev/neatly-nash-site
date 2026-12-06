import { parseQuoteInput, priceQuote } from "../../../lib/pricing";
import { readSettings } from "../../../lib/store";
import { json, ownerKey, requireViewer } from "../../../lib/viewer";

export const dynamic = "force-dynamic";

/** Prices a job without saving it, so another tool can ask for a number. */
export async function POST(request: Request) {
  const viewer = await requireViewer(request);
  if (viewer instanceof Response) return viewer;
  const input = parseQuoteInput(await request.json().catch(() => null));
  if ("error" in input) return json({ error: input.error }, 400);
  const priced = priceQuote(input, await readSettings(ownerKey(viewer)));
  if (!priced.ok) return json({ error: priced.error }, 400);
  return json({ quote: priced.quote });
}
