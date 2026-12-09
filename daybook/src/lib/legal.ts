// What the app can show a reviewer. This version does not sell a subscription.

export type LegalPage = {
  title: string;
  paragraphs: string[];
};

export const PRIVACY: LegalPage = {
  title: "Privacy",
  paragraphs: [
    "Neatly OS keeps the book on this phone until you share it or ask it to read a photo or a note. That includes the business name, the day rate, clients, jobs, notes, and photos you add.",
    "The camera is there so you can photograph a space while you price it. You can also open a photo or video you already took. Those files stay on this phone unless you share the book or ask Neatly OS to read them.",
    "Your sign-in password is saved on this phone as a hash. Neatly OS does not sell your information. Passwords and passcodes are not uploaded.",
    "If you share the book, Neatly OS uploads that copy to its server. The upload includes client names, phone numbers, emails, jobs, and pay handles, so another phone with the full code can open it. A guessed code cannot. If you connect a pay account, that account's key stays on the Neatly OS server so a job can get a pay link. The password for the pay account stays on that company's site.",
    "When reading is turned on, a photo, a video, or a note you ask Neatly OS to read is sent off this phone to a reading service. Your rates and the rest of the book are not in that send. The price is still figured on this phone.",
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
    "The book stays on this phone until you share it. Sharing uploads client names, phone numbers, emails, jobs, and pay handles. Keep a copy if you want a backup. Apple does not store the book for you.",
    "If you share a code, only a phone with that full code opens the uploaded copy. A guessed code cannot.",
    "If you ask Neatly OS to read a photo or a note while reading is turned on, that photo or note is sent to a reading service.",
    "Questions go to hello@neatlynash.com.",
    "Apple's Licensed Application End User License Agreement also applies: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
  ],
};
