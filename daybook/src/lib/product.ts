/** The name on the screen, the icon, and the page title. */
export const PRODUCT_NAME = "Neatly OS";

/** Earlier builds stored the app's own name as her business. Those names never go out to a client. */
const HIDDEN_BUSINESS_NAMES = new Set(["neatly os", "sortlight", "daybook"]);

export function isProductName(value: string | undefined): boolean {
  const name = value?.trim().toLowerCase() ?? "";
  return name !== "" && HIDDEN_BUSINESS_NAMES.has(name);
}
