import { requireIdentity } from "../../cursor/identity.js";
import { PRODUCT_NAME } from "./product";

const noStore = { "cache-control": "private, no-store" };

export type Viewer = {
  sub: string;
  kind: string;
  name: string;
  email: string;
  stage: string;
};

export async function requireViewer(request: Request): Promise<Viewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind !== "person") {
    return Response.json({ error: `Sign in to use ${PRODUCT_NAME}.` }, { status: 403, headers: noStore });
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
