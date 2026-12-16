/** The name on the screen, the icon, and the page title. */
export const PRODUCT_NAME = "Neatly OS";

/** Same headline as neatlyos.com. The gate splits it onto two lines. */
export const VALUE_LINE = "AI-native operating system for home organizers.";
export const VALUE_HEADLINES = ["AI-native operating system", "for home organizers."] as const;

/** Same subhead as neatlyos.com, under the gate headline. */
export const VALUE_SUBHEAD = "Removing the clutter from running your business.";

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
