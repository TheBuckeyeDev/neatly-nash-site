import { loadFont as loadCormorant } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadJost } from "@remotion/google-fonts/Jost";
import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";

export const { fontFamily: cormorant } = loadCormorant("normal", {
  weights: ["500", "600"],
  subsets: ["latin"],
});

export const { fontFamily: jost } = loadJost("normal", {
  weights: ["400", "500"],
  subsets: ["latin"],
});

export const { fontFamily: outfit } = loadOutfit("normal", {
  weights: ["200"],
  subsets: ["latin"],
});
