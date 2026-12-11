/* Neatly OS marketing site config.
   Leave a string empty when the fact is not decided.
   The page then shows a placeholder instead of a dead link. */
window.NEATLYOS = {
  /* App Store listing. Empty until the app is listed. */
  appStoreUrl: "",
  /* Google Play listing. Empty until the app is listed. */
  playStoreUrl: "",
  /* Where "Log in" and the web app should live. */
  appUrl: "https://app.neatlyos.com",
  /* The book that is actually deployed today. The brief named
     neatly-os.apps.grok.bot. That address is not the one in use. */
  currentAppUrl: "https://neatly-os.netlify.app",
  /* Public support address. Empty until you choose one.
     The app itself currently names hello@neatlynash.com inside the product. */
  supportEmail: "hello@neatlynash.com",
  /* Where the "tell me at launch" form should post. Empty means the
     form does not store the address anywhere. */
  notifyEndpoint: "",
  pricing: {
    name: "The book",
    /* Leave blank and the page says "Free today." */
    price: "",
    period: "",
    note: ""
  }
};
