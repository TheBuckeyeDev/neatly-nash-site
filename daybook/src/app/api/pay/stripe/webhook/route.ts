import { jobIdFromPayRef, recordDepositPaid } from "../../../../../lib/pay-deposit";
import { json } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";

type StripeEvent = {
  type?: string;
  data?: { object?: { metadata?: Record<string, string>; client_reference_id?: string } };
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as StripeEvent | null;
  if (!body?.type) return json({ ok: true });
  const done = ["checkout.session.completed", "payment_intent.succeeded"];
  if (!done.includes(body.type)) return json({ ok: true });
  const object = body.data?.object;
  const ref = object?.metadata?.sortlight_ref ?? object?.client_reference_id ?? "";
  const owner = object?.metadata?.sortlight_owner ?? "";
  const jobId = jobIdFromPayRef(ref);
  if (!jobId || owner.trim() === "") return json({ ok: true });
  await recordDepositPaid(owner, jobId);
  return json({ ok: true, jobId });
}