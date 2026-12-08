// What the app can show a reviewer. This version does not sell a subscription.

export type LegalPage = {
  title: string;
  paragraphs: string[];
};

export const PRIVACY: LegalPage = {
  title: "Privacy",
  paragraphs: [
    "Neatly OS keeps the book on this phone. That includes the business name, the day rate, clients, jobs, notes, and photos you add.",
    "The camera is there so you can photograph a space while you price it. You can also open a photo or video you already took. Those files stay on this phone unless you share the book.",
    "Your sign-in password is saved on this phone as a hash. Neatly OS does not sell your information.",
    "If you make a share code, a copy of the book is stored so another phone can open that code. If you connect a pay account, that account's key stays on the Neatly OS server so a job can get a pay link. The password for the pay account stays on that company's site.",
    "A helper you add sees only the visits you pass, not your prices and not the rest of the book.",
    "The app is for your business, not for children.",
    "Questions go to hello@neatlynash.com.",
  ],
};

export const TERMS: LegalPage = {
  title: "Terms",
  paragraphs: [
    "Neatly OS is the book for your organizing business. This version is free and does not take a card.",
    "You are responsible for the client information you put in the book. A helper sees only the visits you pass them, and not the prices.",
    "The book stays on this phone. Keep a copy if you want a backup. Apple does not store the book for you.",
    "If you share a code, the phones that open it share that copy of the book.",
    "Questions go to hello@neatlynash.com.",
    "Apple's Licensed Application End User License Agreement also applies: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
  ],
};
