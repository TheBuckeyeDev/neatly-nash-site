// What the app can show a reviewer. This version does not sell a subscription.

export type LegalPage = {
  title: string;
  paragraphs: string[];
};

export const PRIVACY: LegalPage = {
  title: "Privacy",
  paragraphs: [
    "Neatly OS keeps the book on this phone. That includes the business name, the day rate, clients, jobs, notes, and photos you add.",
    "Client photos stay on this phone in a separate shelf beside the book. They are not served on a web link and they are not uploaded for browsing. A draft price uses your day rate and how full the room looks on this phone. This version does not send the photo to a cloud reader.",
    "Before any photo could be posted with your marketing, you choose whether names stay off, names stay on, or you want to be tagged. That choice is saved with a time stamp.",
    "Your sign-in works on another phone with the same username and password. The password is stored as a hash on this phone, not as the password itself. The same hash can be stored on the Neatly OS server so that username can sign in on another phone. Neatly OS does not sell your information.",
    "Look around opens a read-only sample in this tab only. It cannot text, email, share, or take a payment.",
    "A public demo login opens a sample book on this phone. Those credentials are printed on the sign-in screen. It is not a real business account.",
    "Texts to clients open your phone. You are responsible for consent, opt-out, and carrier rules for business texting. Neatly OS does not send texts from a server in this version.",
    "If you make a share code, a copy of the book is stored so another phone can open that code. Photos and password hashes are not in that copy. If you connect a pay account, that account's key stays on the Neatly OS server so a job can get a pay link. The password for the pay account stays on that company's site.",
    "A helper you add sees only the visits you pass, not your prices and not the rest of the book.",
    "The app is for your business, not for children.",
    "You can delete this account in Settings. Tap Delete this account. That wipes the book and the photos on this phone. Email hello@neatlyos.com to finish deleting a server sign-in, a share-code copy, or a pay-account copy.",
    "Questions go to hello@neatlynash.com.",
  ],
};

/** Settings starts deletion. The phone book is wiped here. Server copies finish by email. */
export const DELETE_ACCOUNT = {
  label: "Delete this account",
  hint: "Wipe the book on this phone",
  confirm:
    "This wipes the book and the photos on this phone. Keep a copy first if you want a backup. Email hello@neatlyos.com to finish deleting a server sign-in, a share-code copy, or a pay-account copy.",
  keep: "Keep this account",
  done: "The book on this phone is gone. Email hello@neatlyos.com to finish deleting a server sign-in, a share-code copy, or a pay-account copy.",
  sample: "Sample book. Deletion is off.",
} as const;

export const TERMS: LegalPage = {
  title: "Terms",
  paragraphs: [
    "Neatly OS is the book for your organizing business. This version is free and does not take a card.",
    "You are responsible for the client information you put in the book, including photos, texting consent, and consent for posting.",
    "You are responsible for getting consent before you post a client's space. The app's posting choice is a record for you, not a legal release on its own.",
    "A helper sees only the visits you pass them, and not the prices.",
    "The book stays on this phone. Keep a copy if you want a backup. Apple does not store the book for you.",
    "If you share a code, the phones that open it share that copy of the book. Photos are not included in the share file.",
    "You can delete this account in Settings. Tap Delete this account. That wipes the book on this phone. Email hello@neatlyos.com to finish deleting a server sign-in, a share-code copy, or a pay-account copy.",
    "Questions go to hello@neatlynash.com.",
    "Apple's Licensed Application End User License Agreement also applies: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
  ],
};