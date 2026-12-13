// What the app can show a reviewer. This version does not sell a subscription.

export type LegalPage = {
  title: string;
  paragraphs: string[];
};

export const PRIVACY: LegalPage = {
  title: "Privacy",
  paragraphs: [
    "[[NICHOLAS: confirm photo handling and where the password hash is stored]] [[NICHOLAS: say this phone or this device, and on the web or in the browser?]]",
    "Neatly OS keeps the book on this phone. That includes the business name, the day rate, clients, jobs, notes, and photos you add.",
    "Client photos stay on this phone in a separate shelf beside the book. They are not served on a web link and they are not uploaded for browsing. The only time a photo leaves the phone in this version is when you send it to be read for pricing, or when you share the book file with another phone.",
    "Before any photo could be posted with your marketing, you choose whether names stay off, names stay on, or you want to be tagged. That choice is saved with a time stamp.",
    "Your sign-in works on another phone with the same username and password. The password is saved as a hash on this phone and on the Neatly OS server. Neatly OS does not sell your information.",
    "Look around opens a read-only sample in this tab only. It cannot text, email, share, or take a payment.",
    "Texts to clients open your phone. You are responsible for consent, opt-out, and carrier rules for business texting. Neatly OS does not send texts from a server in this version.",
    "If you make a share code, a copy of the book is stored so another phone can open that code. If you connect a pay account, that account's key stays on the Neatly OS server so a job can get a pay link. The password for the pay account stays on that company's site.",
    "A helper you add sees only the visits you pass, not your prices and not the rest of the book.",
    "[[NICHOLAS: helpers live or not?]]",
    "The app is for your business, not for children.",
    "Questions go to hello@neatlynash.com.",
  ],
};

export const TERMS: LegalPage = {
  title: "Terms",
  paragraphs: [
    "[[NICHOLAS: say this phone or this device, and on the web or in the browser?]]",
    "Neatly OS is the book for your organizing business. This version is free and does not take a card.",
    "You are responsible for the client information you put in the book, including photos, texting consent, and consent for posting.",
    "You are responsible for getting consent before you post a client's space. The app's posting choice is a record for you, not a legal release on its own.",
    "A helper sees only the visits you pass them, and not the prices.",
    "[[NICHOLAS: helpers live or not?]]",
    "The book stays on this phone. Keep a copy if you want a backup. Apple does not store the book for you.",
    "If you share a code, the phones that open it share that copy of the book. Photos are not included in the share file.",
    "Questions go to hello@neatlynash.com.",
    "Apple's Licensed Application End User License Agreement also applies: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
  ],
};