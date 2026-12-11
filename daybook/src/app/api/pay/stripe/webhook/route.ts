import { jobIdFromPayRef, recordDepositPaid } from "../../../../../lib/pay-deposit";
import { stripeWebhookSecret } from "../../../../../lib/payconfig";
import { verifyStripeWebhook } from "../../../../../lib/stripe-webhook";
import { json } from "../../../../../lib/viewer";

export const dynamic = "force-dynamic";

const DONE = ["checkout.session.completed", "payment_intent.succeeded"];

export async function POST(request: Request) {
  const rawBody = await request.text().catch(() => "");
  const event = verifyStripeWebhook(rawBody, request.headers.get("stripe-signature"), stripeWebhookSecret());
  if (!event) return json({ error: "That Stripe call wasn't verified." }, 400);
  if (!event.type || !DONE.includes(event.type)) return json({ ok: true });
  const object = event.data?.object;
  const ref = object?.metadata?.sortlight_ref ?? object?.client_reference_id ?? "";
  const owner = object?.metadata?.sortlight_owner ?? "";
  const jobId = jobIdFromPayRef(ref);
  if (!jobId || owner.trim() === "") return json({ ok: true });
  await recordDepositPaid(owner, jobId);
  return json({ ok: true, jobId });
}
