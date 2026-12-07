// Records a card payment she already took somewhere else, by its last four.
// Nothing here charges a card, so the full number, expiry, and code are never asked for.

export function recordCardPayment(input: { last4: string }): { last4: string } | { error: string } {
  const last4 = input.last4.trim();
  if (!/^\d{4}$/.test(last4)) return { error: "Enter the last four digits on the card." };
  return { last4 };
}
