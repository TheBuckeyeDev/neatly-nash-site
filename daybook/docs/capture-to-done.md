# Capture to done

A sketch for Nicholas. No code in this pass.

Daybook is already the book on the phone: a client, a job, a price, a day, and one next step on Home. The missing middle is the request itself. A text, a photo, or a sentence spoken in the doorway should land as its own record, get tied to a person and a job, and stay attached until the visit is done and paid. Home already says "Daybook picked this." That line should be able to point at the request that just came in.

## The loop

1. She captures a request. Typed words, a photo or a short video, or "Say it."
2. Daybook proposes the client and the open job. She confirms with one tap. A weak guess stays unmatched.
3. The same request rides the job she already has: priced, booked, on the day, done, paid.
4. Home names the single next action, and the button still does a real thing she can finish on the phone.

## What to reuse

The phone shelf is the book she actually runs. `openBook()` in `daybook/src/lib/book.ts` stores it under `neatly-nash-daybook`: settings, jobs, clients, messages, a waiting outbox, a feed, crew, expenses, and who is signed in. Home, Clients, and the estimate all read that shelf. Build the request there first.

**Client.** `Person` in `daybook/src/lib/clients.ts`: id, name, phone, email, town, one `notes` string (up to 4,000 characters), a lead source (`text`, `instagram`, `facebook`, `google`, `friend`), and `reached`. `ensurePeople` already creates a person from a job that only has a name. `upsertPerson` is the write.

**Job.** `SavedJob` on the shelf, mirrored by the `Job` type in `daybook.tsx`. It holds the client name and optional `clientId`, contact, town, service name, money (`laborCents`, `materialsCents`, `travelCents`, `totalCents`), the spoken price lines, schedule (`scheduledOn`, `startsAt`, `endsAt`), `assigneeId`, `paidOn`, and a `notes` string. Status is already a path: `walkthrough`, `quoted`, `booked`, `in_progress`, `done`, `tune_up` (`JOB_STATUSES` in `records.ts`).

**Visit.** `Visit` on the job: `service`, `spaceIds`, `rooms`, `condition`. That is the structured "what room, how full" the estimate already prices through `priceQuote`.

**Note into a quote.** `NoteFill` in `note.ts` is the shape a messy note becomes: client, town, phone, email, service, rooms, condition, date, materials, and one `understood` sentence. `readNote` does this on the device with the phrases Neatly Nash already uses. `POST /api/read` runs that first, then `readWithModel` in `model.ts` when `DAYBOOK_AI_KEY` and an https model URL are set. A bad model answer is dropped. The model is told not to invent a client, a town, a date, or a dollar price. Photos are at most four JPEG, PNG, or WebP data URLs. A video is four frames of one room. On the phone, `readSight` still scores how full the room looks and refuses to name a room unless it sees shelves or hanging clothes.

**Voice.** The estimate already has "Say it," using the browser speech listener. The transcript is written into the note box and then through the same `NoteFill` path.

**Next action.** `planDay` in `day.ts` picks one card. The verbs are fixed: `call`, `price`, `book`, `calendar`, `text`, `mail`, `done`, `pay`. Home (`commandCenter` in `home.ts`, rendered by `HomeScreen`) shows that card as "Daybook picked this," plus open dollars, the book rows, and the doors: Texts, Invoice, Estimate, Marketing, Reviews, Calendar, Team, Books.

**Conversation.** `BookMessage` is a text or a call, from her or from them, on a `clientId`. `waiting` is the outbox. The thread screen is the transcript. The feed (`FeedItem`) is the log: booking, text, call, estimate, invoice, review.

**People board.** `pipeline` groups a person into Lead, Quoted, Booked, Due, or Past from the latest job.

**Crew.** Sign-in and `assignedTo` already decide whose jobs a helper sees. A request tied to a job inherits that.

## Where the loop breaks

A request has nowhere to live. It is flattened on the way in.

- A typed or spoken note exists only inside the estimate draft until Save. Save keeps the resulting quote and a notes string. The photo and the recording are not kept.
- A text lives on `BookMessage` or in `Person.notes`. Home's reply is one canned line ("What day works?"). Replying does not open a job.
- `Person.notes` is also what Home treats as a review when no review is in the feed. One blob is doing two jobs.
- A photo with no name prices a room and waits for the name field. It does not propose "this is Sam's pantry" from the open jobs.
- Linking is a name match plus an optional `clientId`. Two open jobs for one person collapse to the latest scheduled job in the pipeline.
- `planDay` reads stages, not the latest words. Sam's "Thursday after school" can sit in the thread while Home says "Sam has not been called" or "Book a day," from the status rules.
- Done is the booked visit whose date is today or earlier, then "They paid." There is no closing line and no after photo on the job.
- A second store exists and Home does not read it. `daybook/src/lib/store.ts` and `migrations/001_init.sql` keep settings and jobs in Postgres or local PGlite (name, money, status, `quote_json`, `notes`). The shelf is the product. A capture written only to SQL would not show on Home.

## Screens

Keep the four sections: Home, Today (the estimate), Clients, Business. Add one screen and one card.

**Home.** Leave the next card, the open-dollar line, and the doors. Add **Capture** as the first door, the same weight as Estimate. When a request is open, the next card quotes it: "Sam texted. Thursday after school is best." The button under it is still one of the eight verbs, for example Book.

**Capture.** One screen, opened from Home and from a client's page. Three inputs, all visible, reusing the estimate controls: the note field, Photo, Video, and Say it. After a read, one card:

- What we heard (`understood`, already produced).
- Who we think, with Not them and New client.
- Which open job, or New job.
- The price when a room came back, using the quote she already sees.
- Save. Save with no match files the request as captured and leaves it on Home.

An unsure photo keeps the sentence `readSight` already returns and does not invent a room.

**Client.** The person page stays. Under the jobs, list that person's requests: the original line, the day it arrived, and whether it is tied. The single `notes` field stays her private line about the person. Reviews stay `FeedItem` with kind `review`.

**Job.** The estimate and the booked visit stay the job. Show the requests attached to it above the price: the words, the photo, the transcript. **It's done** stays the button `planDay` already uses. Tapping it asks for one closing line or one photo, stores that as a request with status done, then offers the pay step that already sets `paidOn`.

**Thread.** A text she logs can spawn a request for that `clientId`. The thread stays the conversation. The request is the work that came out of it.

## Data model

Add one type on the shelf. Do not replace `Person`, `SavedJob`, `Visit`, or `NoteFill`.

```ts
type Request = {
  id: string;
  at: string;
  kind: "text" | "photo" | "voice" | "note";
  body: string;                 // typed words or the speech transcript
  understood: string;           // the sentence readNote / readSight already returns
  clientId: string | null;      // set only after she confirms
  jobId: string | null;
  proposedClientId: string | null;
  proposedJobId: string | null;
  confidence: "matched" | "guess" | "unsure";
  fill: NoteFill | null;        // the quote fields, when a room was clear
  status: "captured" | "tied" | "priced" | "booked" | "done" | "dropped";
  source: "text" | "photo" | "voice" | "instagram" | "facebook" | "google" | "friend" | "walk-in";
  imageIds: string[];           // shrunk frames, same limits as parsePhotos
};
```

Shelf change: `requests: Request[]` beside `jobs` and `messages`.

Small links, not new entities:

- `BookMessage.requestId` when a logged text is the capture.
- `FeedItem.requestId` so the log points at the request. Kind stays the set it has.
- `Job.notes` remains her line about the visit. The request body is the client's words.

Status rules, so the two statuses do not fight:

| Request status | When it flips | Job status beside it |
| --- | --- | --- |
| captured | Save with no confirmed person | none yet |
| tied | She confirms the person, and a job is created or chosen | `walkthrough` until a price is saved |
| priced | Save on the estimate, the path `saveJob` already takes | `quoted` |
| booked | The day is set | `booked` or `in_progress` |
| done | It's done, then `paidOn` is set | `done` |
| dropped | She dismisses it | job untouched |

A person can hold several requests and several jobs. The pipeline keeps using the latest job for the board. Home's next card prefers an open request on that job when one exists.

Photos stay on the phone, shrunk, capped at four, JPEG PNG or WebP, which `parsePhotos` already enforces. The image goes to the model only when the key is set. Otherwise `readSight` fills the condition and leaves the room blank.

Leave the SQL `jobs` table as it is until the shelf and that table are one book. Capture does not depend on it.

## What the AI layer should touch first

The model is already a quote reader with a hard fence: it may not invent a person, a town, a date, or a price, and a bad answer is thrown away. Keep that fence. The first work is to aim the same call at the open book.

1. **Propose the tie.** Extend the `/api/read` response, or add `/api/capture` beside it. Send the note, the photos, and the open people and jobs (id, name, phone, town, status, rooms). Return the `NoteFill` it returns today, plus `proposedClientId`, `proposedJobId`, and `confidence`, chosen only from those ids. No id in the list means `unsure` and a null proposal. `readNote` remains the fallback when the key is absent, matching on phone and on the normalized name `personKey` already uses.

2. **Write the Home line from that request.** Keep `planDay` as the chooser of the verb. Add a short step in `commandCenter` that, when the winning card has an open request, sets `line` and `why` from `understood` and the transcript. The button stays `call`, `price`, `book`, `calendar`, `text`, `mail`, `done`, or `pay`. The model may phrase the sentence. It may not add a verb.

3. **Open the estimate she already has.** On confirm, apply `NoteFill` the way the estimate's note apply already does, set `clientId`, and land on Today with the price filled. Save then moves the request to `priced` through the existing `saveJob`.

4. **Close the visit.** It's done stores one request (`kind` photo or note, status done) on that `jobId`, then the pay action. That is the last AI touch in this loop: a single closing sentence, checked the same way as `NoteFill.understood`.

Leave marketing, reviews, the ledger, and the card record alone. Texts stay in the thread and the waiting outbox. Pay stays a recorded `paidOn`. Neither needs a carrier or a bank to make this loop true.

## A day, on the phone

Sam texts "Thursday after school, the pantry." She opens Capture, the thread can also start it, and Save files a request. Daybook proposes Sam Reyes and the open pantry job. She taps that. The estimate opens with the pantry and a price from her rates. She saves. Home's next card says the Thursday line and the button is Book. She books Thursday, 1 to 5. On Thursday the card says It's done. She adds one photo of the finished pantry. The request and the job go to done, and the next card is the amount still open, which Home already sums.

## Decisions worth a yes or a no

- A request is its own record on the phone shelf, and `Person.notes` goes back to being her private line.
- Nothing is tied until she taps the proposed person. A guess is labeled a guess.
- The next button stays one of the eight verbs in `planDay`. The model writes the sentence.
- Photos and transcripts live on the request. They stay on this phone unless she shares the book or asks for a reading. The SQL job table waits.
