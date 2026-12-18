import { requireIdentity } from "../../cursor/identity.js";
import { isBookUnavailable } from "./book-error";
import { PRODUCT_NAME } from "./product";
import { organizerViewer } from "./session";

const noStore = { "cache-control": "private, no-store" };

export type Viewer = {
  sub: string;
  kind: string;
  name: string;
  email: string;
  stage: string;
  simulated?: boolean;
};

/** Deployed hosts never use the local simulated viewer, even if identity.js is older. */
function deployedHost(): boolean {
  const env = process.env;
  return (
    (env.CURSOR_APP_ID?.trim() ?? "") !== "" ||
    (env.VERCEL?.trim() ?? "") !== "" ||
    (env.NETLIFY?.trim() ?? "") !== "" ||
    (env.AWS_LAMBDA_FUNCTION_NAME?.trim() ?? "") !== ""
  );
}

function signInNeeded(status: number): Response {
  return Response.json({ error: `Sign in to use ${PRODUCT_NAME}.` }, { status, headers: noStore });
}

export async function requireViewer(request: Request): Promise<Viewer | Response> {
  const organizer = await organizerViewer(request);
  if (organizer) return organizer;
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    return identity.status === 401 ? signInNeeded(401) : identity;
  }
  if (identity.simulated && deployedHost()) {
    return signInNeeded(401);
  }
  if (identity.kind !== "person") {
    return signInNeeded(403);
  }
  return identity as Viewer;
}

/** Preview traffic uses its own rows, so a preview never writes into the live book. */
export function ownerKey(viewer: Viewer): string {
  return viewer.stage === "preview" ? `preview:${viewer.sub}` : viewer.sub;
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: noStore });
}

/** Log the database failure without a connection string. The visitor still sees one plain sentence. */
export function bookFailureDetail(error: unknown): string {
  const code =
    error && typeof error === "object" && "code" in error && (error as { code: unknown }).code != null
      ? String((error as { code: unknown }).code)
      : "";
  const message = error instanceof Error ? error.message : "unknown";
  const clean = message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgres://redacted");
  return code ? `${code} ${clean}` : clean;
}

export const BOOK_UNAVAILABLE = "The book server isn't available. Try again.";

/** Catch book/db failures so Netlify never returns an empty 500 body. */
export function bookFailed(error: unknown): Response {
  console.error("book api failed:", bookFailureDetail(error));
  if (isBookUnavailable(error)) return json({ error: BOOK_UNAVAILABLE }, 503);
  return json({ error: "The book server failed. Try again." }, 500);
}
