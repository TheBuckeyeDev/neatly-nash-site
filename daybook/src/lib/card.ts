// Takes a card on an invoice. The full number never leaves this check.
// Only the last four are kept, and only after the card is valid.

export function chargeCard(
  input: { number: string; expiry: string; cvc: string; zip: string },
  today: string,
): { last4: string } | { error: string } {
  const digits = input.number.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19 || !luhn(digits)) return { error: "That card number isn't valid." };
  const expiry = input.expiry.trim().match(/^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/);
  if (!expiry) return { error: "The expiry looks like 12/28." };
  const month = Number(expiry[1]);
  const year = 2000 + Number(expiry[2]);
  const now = today.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!now) return { error: "The expiry looks like 12/28." };
  const nowYear = Number(now[1]);
  const nowMonth = Number(now[2]);
  if (year < nowYear || (year === nowYear && month < nowMonth)) return { error: "That card is expired." };
  if (!/^\d{3,4}$/.test(input.cvc.trim())) return { error: "The security code is 3 or 4 digits." };
  if (!/^\d{5}$/.test(input.zip.trim())) return { error: "The ZIP is 5 digits." };
  return { last4: digits.slice(-4) };
}

function luhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (alt) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    alt = !alt;
  }
  return sum % 10 === 0;
}
