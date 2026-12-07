import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.neatlynash.daybook",
  appName: "Sortlight",
  webDir: "mobile/www",
  ios: {
    contentInset: "automatic",
    backgroundColor: "#FBF7EE",
  },
  android: {
    backgroundColor: "#FBF7EE",
  },
};

export default config;
