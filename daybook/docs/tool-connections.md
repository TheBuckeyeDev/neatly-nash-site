# Tool connections

A sketch for Nicholas. No code in this pass.

Daybook already opens the tools an organizer uses. A booked job can open Google Calendar or an `.ics` file, a text or a call opens the phone, a payment opens a Venmo, Cash App, Stripe, or Square link, and the books download as a CSV a bookkeeper can open. Business → Connections stores those handles and links. Nothing on that page signs in, and no password is stored.

The next step is a place for any tool, plus the public pages she types herself. A calendar, an invoicing app, a CRM, a phone system, or a payment tool can be connected when it has an account. A website, a Google Business listing, or a Facebook page is a link she pastes. Both live on the Connections page. They do not share a record.

## One page, two sections

Business → Connections stays the only settings screen. It renders two sections from one list, so a new tool or a new kind of link does not need a new form.

**Connected tools.** Accounts. Each row is a tool that can sign in or take a key. The row shows the account name, the last sync, and one state: Connected, Not connected, or Needs attention.

**Your links.** Pages she owns on the public web. Each row is a name and an https address. The row shows Saved, Empty, or Check the link. There is no sign-in.

One Save covers Your links, which is the save already on this page. Connect and Disconnect on a tool happen on that row and do not wait for the link form. A bad Facebook URL must not block Google Calendar, and connecting a calendar must not wipe a pasted listing.

## The connection interface

A tool is a module with the same shape. The page and the sync moments call the shape. They do not mention QuickBooks, Grasshopper, Google, or Outlook by name.

```ts
type ConnectorCategory = "calendar" | "invoicing" | "crm" | "communication" | "payment";

type AuthKind = "oauth" | "api_key" | "webhook" | "link";

type Connector = {
  id: string;                         // "google-calendar", "outlook-calendar", "quickbooks"
  name: string;
  category: ConnectorCategory;
  auth: AuthKind[];                   // first entry is the one the button uses
  syncs: Array<"event" | "invoice" | "payment" | "customer" | "message" | "call">;
  connect(owner: string): Promise<void>;
  disconnect(owner: string): Promise<void>;
  push(owner: string, change: BookChange): Promise<void>;
  pull(owner: string, notice: InboundNotice): Promise<void>;
};
```

`BookChange` is a moment Daybook already has: a job was booked or moved, a visit was marked done, a text was sent, a payment was recorded. `InboundNotice` is the reverse: a calendar time changed, an invoice was paid, a text arrived.

The registry is a list of these modules. Connections maps the list into the two sections. Shipping a second calendar is a new module. The settings screen stays.

Link-style tools already on the page stay in that list with `auth: ["link"]`: Venmo, Cash App, Stripe payment link, Square link, HoneyBook, Dubsado, the bookkeeper email, and the books CSV. They keep working when nothing is signed in.

## How an account connects

**OAuth, when the provider has it.** Google Calendar, Outlook Calendar, and QuickBooks Online all do. Connect opens the provider, she approves the smallest scope that does the job, and Daybook stores the refresh token on the server for that organizer. The phone shelf never sees the token. Disconnect revokes the grant when the provider allows it, then deletes the token. The jobs, clients, and prices stay.

**API key, when there is no OAuth.** She pastes a key once. The server stores it the same way as a refresh token, encrypted, and the phone only hears "saved." The field does not echo the key back.

**Webhook, for events she does not pull.** Daybook gives each connected tool a signed URL. Inbound SMS, a paid invoice, or a moved event hits that URL. The signature is checked before any job changes. An event Daybook does not recognize is logged in one line and ignored.

A provider can use more than one. Grasshopper is the practical case: a key or vendor login to send, and a webhook so a client's text lands in the thread. The row still has one Connect button, using whichever `auth` entry is first.

If the account is missing or in Needs attention, the button she already has is the fallback. Put it on the calendar still opens the Google template or the `.ics` file. Text still opens `sms:`. Call still opens `tel:`. Pay still opens the pasted payment link. Download the books file still produces the CSV.

## States

Accounts use three states.

| State | What she sees | What Daybook does |
| --- | --- | --- |
| Not connected | Connect | The handoff link or file runs, as it does today |
| Connected | Account name, last sync, Disconnect | Push on the book moment, pull on the webhook or the next open |
| Needs attention | The provider's reason in plain words, Reconnect | Leave the job as it was. Offer the handoff link on the same card |

A failed refresh, a missing scope, or a 401 sets Needs attention. Home, the price, and the client book keep working.

Links use three different states, because they have no token to refresh.

| State | What she sees |
| --- | --- |
| Empty | The field, and a short example |
| Saved | The name, the site, Open |
| Check the link | The sentence the page already uses, such as "That Facebook link has to be on facebook.com." |

## What each category syncs

Daybook owns the client, the price, and the job status. The other tool owns its own object after the push, and Daybook writes back only the field that tool is the source for.

**Calendar.** Push a booked or in-progress job that has a date. The event gets the service, the client's first name, the town, the start and end already stored on the job, and a line back to Daybook. The price and her private notes stay off the event. If she moves the event, pull the new start and end onto `scheduledOn`, `startsAt`, and `endsAt`. `onCalendar` becomes true when the push succeeds. She picks one calendar on the row. A second calendar app can be connected. One of them is the calendar that receives new visits. Daybook does not sync two calendars to each other.

**Communication.** Push a text she sends from a thread, from the business number. Pull an inbound text onto `BookMessage` for that client, which is the capture path in [capture-to-done.md](capture-to-done.md). A call starts on that number and the thread keeps the note she already logs. The waiting outbox remains the list of texts not yet handed to the provider.

**Invoicing.** Push a customer and one invoice when she sends the invoice or marks the visit done. The invoice uses the number `invoiceNumber` already builds (`DB-` plus the tail of the job id), the labor, materials, and travel lines, and the total. Pull a payment onto `paidOn`. Draft quotes stay in Daybook. Expenses stay in the ledger until she asks for them.

**CRM.** Push the person and the open job once, as a contact and a project. Daybook remains the client book. A CRM does not create people on its own in this version.

**Payment.** The pasted pay links stay the way she gets paid. A webhook may set `paidOn` when Stripe or Square reports that the invoice was paid. Daybook does not charge a card.

## Your links

Google Business, Instagram, and Facebook are already fields on `Connections` in `daybook/src/lib/connections.ts`. Instagram and Facebook open from Marketing when she taps Post it. The host checks are already written: a Google listing has to be `g.page`, `business.google.com`, `maps.app.goo.gl`, or a Google Maps place; Instagram has to be `instagram.com`; Facebook has to be `facebook.com` or `fb.com`. A website she types is the general case of the same idea.

These are her public pages, not accounts. Daybook does not read her listing, her page insights, or her follower count.

### Where they sit

Same Connections page, in **Your links**, under Connected tools. They are not rows in Connected tools, and they do not become OAuth later by being reclassified. A Facebook page link and a Facebook ads account would be different records if she ever connects ads. The page link stays a link.

### How they are stored

On the phone shelf, beside the handles and payment links, because that book is the one she runs and these values are not secrets. They do not go in the server token table.

Replace the three fixed fields with a list, and keep reading the old fields into that list so a shelf already saved does not lose them.

```ts
type TrackedLink = {
  id: string;
  label: string;                  // "Google Business", "Facebook", "Website"
  url: string;                    // https, no username or password in the URL
  kind: "listing" | "social" | "website";
  opens: number;                  // times she opened it from Daybook
  lastOpenedAt: string | null;
};
```

Presets ship in the same registry as connectors, with `auth: ["link"]` and a host check:

| Preset | Kind | Accepted hosts |
| --- | --- | --- |
| Website | website | any https host |
| Google Business | listing | the hosts `businessLink` already allows |
| Facebook | social | `facebook.com`, `fb.com` |
| Instagram | social | `instagram.com` |

Add a link lets her type a label and an address that is not in the list: Nextdoor, Yelp, TikTok, her own site. A custom link uses the website rule, https only. Adding Yelp as a suggested preset is a registry entry, the same way a new calendar is a module. The section does not grow a new hand-built form.

Empty presets stay off the shelf. A saved link is one `TrackedLink`. She can have one Google Business listing and also a website.

### How they are shown

On Connections, each preset is a row with the name, the address, Open, and Saved or Empty. A custom link is the same row with her label. Check the link uses the sentence `connectionProblem` already returns.

On Marketing, Post it opens the saved Instagram and Facebook addresses, which is what the publish sheet does now. A preset with no address falls back to the public home of that site, as the sheet does today. Extra saved links show as more buttons on that sheet, using the label she typed.

Home does not list the links. They are not a next action.

A client's lead source stays the source already on `Person`: a text, Instagram, Facebook, Google, or a friend. When that source matches a preset she has saved, the client page can say "From Facebook" and Open the saved page. The source is how the client arrived. The link is her page. They point at each other. They are not the same field.

### What "trackable" means

Daybook counts opens from inside Daybook: Post it, Open on the row, and Open from a client whose source matches. `opens` and `lastOpenedAt` are that count.

Daybook does not report visits, calls, or reviews that happen on Google or Facebook. Those numbers belong to those sites. A later connector could pull them. A pasted link never does.

## Data model

Two stores, on purpose.

**Phone shelf**, the book she already has, key `neatly-nash-daybook`.

- `Connections` keeps the link-auth tools: pay handles, payment URLs, bookkeeper email, HoneyBook or Dubsado URL.
- `links: TrackedLink[]` is Your links. The current `googleBusiness`, `instagram`, and `facebook` strings fold into this list.
- `onCalendar` and `paidOn` on the job stay the local result of a sync.

**Server**, one row per organizer per connector. The phone receives the safe fields only.

```ts
type ConnectionRecord = {
  owner: string;
  connectorId: string;
  category: ConnectorCategory;
  state: "disconnected" | "connected" | "error";
  authKind: "oauth" | "api_key" | "webhook";
  accountLabel: string;             // the email or company name, safe to show
  externalAccountId: string;        // Google calendar id, Outlook calendar id, QuickBooks realm id, Grasshopper number
  settings: Record<string, string>; // non-secret choices, such as which calendar
  statusDetail: string;             // empty while connected
  connectedAt: string | null;
  lastSyncAt: string | null;
};

type ExternalLink = {
  owner: string;
  connectorId: string;
  localKind: "job" | "person" | "message" | "invoice";
  localId: string;
  externalId: string;
  syncedAt: string;
};
```

The token or API key sits in a separate encrypted column on `ConnectionRecord` and is never copied into `settings` or onto the shelf. `ExternalLink` makes a retry update the same event, invoice, or message.

A `TrackedLink` has no `ConnectionRecord`.

## What to build first

1. **The registry and the two sections.** Connections reads modules and link presets. Your links shows Google Business, Facebook, Instagram, Website, and Add a link, stored as `TrackedLink`. Marketing opens whatever she saved. This removes the fixed social fields without a new screen.
2. **Calendar.** Google Calendar is the first OAuth module, because Put it on the calendar is already the action and the visit is lost when it never lands on her real calendar. Outlook is the second module on the same `event` sync. Shipping Outlook without editing the settings form is the test that the registry works.
3. **Communication.** A business number, with Grasshopper as the first module: send, inbound webhook onto `BookMessage`, and click-to-call. Until it is connected, `sms:` and `tel:` stay.
4. **Invoicing.** QuickBooks Online pushes the customer and the invoice, and a payment sets `paidOn`. The CSV and the bookkeeper email stay the disconnected path.
5. **CRM, then payment webhooks.** One-way contact push, then a paid event from a provider she already links. Neither comes before the calendar and the phone.

Crew uses the organizer's connections. Helpers do not connect their own calendars or numbers in this version.

## Decisions worth a yes or a no

- Connected tools and Your links share the Connections page and no storage. Accounts and tokens stay on the server. Pasted pages stay on the phone shelf.
- A new tool is a module. A new suggested page is a preset. A page the preset list does not know is a label and an https URL.
- One calendar receives new visits. Daybook does not mirror Google and Outlook onto each other.
- A link counts opens inside Daybook. It does not pretend to know her page traffic.
- When an account needs attention, the button she already has still opens the calendar template, the text, the call, the pay link, or the books file.
