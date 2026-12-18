/** The name on the screen, the icon, and the page title. */
export const PRODUCT_NAME = "Neatly OS";

/** Same headline as neatlyos.com. The gate splits it onto two lines. */
export const VALUE_LINE = "Run your organizing business from your phone.";
export const VALUE_HEADLINES = ["Run your organizing business", "from your phone."] as const;

/** Same subhead as neatlyos.com, under the gate headline. */
export const VALUE_SUBHEAD = "Snap a photo of the room, get a price, collect a deposit, and the date is yours.";

/** Status bar. Melon matches the strip at the top of the app. The page stays cream. */
export const THEME_COLOR = "#F2C9A0";

/** Page and splash background. */
export const PAGE_COLOR = "#FBF7EE";

/** How long the opening screen waits before it offers another try. */
export const OPEN_WAIT_MS = 2500;

/** Earlier builds stored the app's own name as her business. Those names never go out to a client. */
const HIDDEN_BUSINESS_NAMES = new Set(["neatly os", "sortlight", "daybook"]);

export function isProductName(value: string | undefined): boolean {
  const name = value?.trim().toLowerCase() ?? "";
  return name !== "" && HIDDEN_BUSINESS_NAMES.has(name);
}
