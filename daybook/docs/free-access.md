# Free access

A sketch for Nicholas. No code in this pass.

Daybook’s fee is an App Store subscription. $4.99 a month, the free trial, and any free months from a code all go through StoreKit. Beta is the free app. The trial starts later, when someone subscribes, and Apple charges only after that trial.

## What is already there

The book she actually runs is on the phone. `openBook()` in `daybook/src/lib/book.ts` keeps it in `localStorage` under `neatly-nash-daybook`. Bookings has **Keep a copy** (`exportJson`, a `daybook.json` file) and **Bring a copy back** (`importJson`).

Nothing in that book is an account, a login, or a subscription. The SQL tables behind the site are a second copy keyed by the Cursor viewer of the published app. They are not a customer ledger and they do not bill anyone. The Stripe links in Connections are how a client pays her for a job. They are not Daybook’s price.

A Capacitor iOS shell exists. Its bundle id is `com.neatlynash.daybook`. There is no StoreKit product.

## The recommendation

Ship Daybook on the App Store as a free app, and leave it free for the whole beta. Krista and every other organizer download it and use it. The binary does not include a subscription check, so no trial clock is running.

End beta with one update of the same app. That version adds a single auto-renewable subscription, **$4.99 a month**, in one subscription group. Apple’s introductory offer on that subscription is **one month free**, then $4.99. The month starts when she confirms the subscription, not when she first installed the free app, and not on a date buried in the beta. Apple bills the first $4.99 only after that month, and only if she does not cancel at least a day before it ends.

Longer free stretches are subscription offer codes, created in App Store Connect. The example is **three months free**, then the same $4.99. A code is redeemed in Apple’s sheet or from Apple’s redeem link. Daybook does not mint codes and does not take a card.

## Why beta is the free app

Apple’s other free shape is an introductory offer: a fixed length on the monthly plan (3 days, 1 or 2 weeks, 1, 2, 3, or 6 months, or 1 year). That clock starts when that Apple ID subscribes. It cannot be shortened for people already in it. Removing the offer only stops new people from starting one.

A long intro therefore cannot be the beta. Someone who subscribed in week one would be charged on her own anniversary while the beta was still open, and a calendar flip date would not move her charge. The free app has no subscription, so it has no anniversary. The shared flip is the day the paid version is released.

## Krista during beta

She installs Daybook from the App Store on her own Apple ID. The price is free. She is not in a trial, she has no code, and she is not on a list. Her access is the same download everyone else has.

The home-screen book does not move itself into the App Store app. Before she depends on the new install, she uses **Keep a copy** and then **Bring a copy back** on the new app. After that, the book is in the app container for `com.neatlynash.daybook`.

A new phone with the same Apple ID can download the free app again. Apple restores a subscription later; Apple does not store the book. The book comes back from a device backup or from `daybook.json`. Changing the email on her Apple ID keeps the same Apple ID, so it changes nothing about access. A different Apple ID is a different subscriber.

## The subscription

One group, one product, monthly, $4.99, United States first. Family Sharing stays off, so one plan is not a household of organizers.

The paid version asks StoreKit for current entitlements. An active subscription, an introductory month still in progress, an unexpired offer-code period, or Apple’s billing grace all count as access. Turn billing grace on for the monthly plan so a failed card does not lock her book on the renewal morning while Apple retries.

Until StoreKit has answered, the book already on the phone stays readable and exportable. After an answer of “not subscribed,” jobs already in the book stay readable and exportable. Starting a new job waits on the trial, a code, or the paid month. The book is not deleted for a lapse.

The subscribe screen is StoreKit’s. It shows the price, the month, and that it renews. The same screen links a privacy policy and terms (Apple’s standard EULA or a custom one). Guideline 3.1.2 requires those links in the binary. A Restore Purchases button is on that screen too, because a reinstall with the same Apple ID gets the subscription back from Apple.

Apple pays out $4.99 minus its commission (15% under the Small Business Program, 30% otherwise). There is no second price on a website.

## The trial

Set it up in App Store Connect on that subscription: Introductory Offer, Free, 1 month. Leave the offer so it renews onto the standard price. Start date is the day the paid version is released. End date is one year later, and a new offer is created before that year runs out so the next new subscriber still gets a month. People already in a trial are unaffected by the replacement. Each Apple ID can use one introductory offer per subscription group, ever. One product in one group keeps that simple.

The trial is not armed in the free beta, because that binary has no subscription. On the paid version, Krista’s Apple ID has never subscribed, so Apple treats her as a new subscriber and offers her the month. She is not charged when the update lands. She is charged one month after she taps to start, unless she cancels in Settings → Apple ID → Subscriptions.

The sheet states the charge date before she confirms. That is the notice. There is no separate Daybook checkout.

## Offer codes

These are subscription offer codes, not the older App Store “promo codes” that comp a paid download. A download code does not grant months of a subscription.

Create them after the paid version is Ready for Sale. Real codes do not redeem before that.

**The offer, once.** App Store Connect → the app → Subscriptions → the group → the $4.99 product → Subscription Prices → add → Create Offer Codes.

- Reference name `three-months-free`. This is the name Sales and Trends and the StoreKit transaction use. It cannot be edited later.
- Leave the box unchecked that stops auto-renew. Checked, Apple will only allow a free period that ends with no charge. Unchecked, the three months renew onto $4.99, which is the point of the code.
- Eligibility: **New subscribers** only. Eligibility cannot be edited later. A code for someone already paying would be a second offer, made when that need exists.
- Stacking with the introductory month: **No.** The code is the free period. Those three months are followed by $4.99, and the free month is not added in front. If she later cancels and resubscribes, Apple still allows the introductory month then.
- Countries: match the subscription.
- Type: **Free.** Duration: **3 months.**

**The codes, per batch.** Up to 10 offers can be active on the product. This sketch uses one.

- A person, or a short list: **one-time-use codes.** Apple’s minimum batch is 500 and the maximum is 25,000. They expire at most six months from creation, at midnight Pacific on the date chosen. Download the `.csv` once and keep it private. Send one code at a time. The 500 is a floor, not a promise to give away 500 memberships.
- A public campaign: a **custom code**, up to 64 characters, no special characters, with a redemption cap (up to 25,000 per batch). Set an expiration within six months, or no end date. The same string can be issued again in a later batch. Deactivate the old batch first if it should stop working.

Codes can take up to an hour to become redeemable. Deactivating a batch kills unredeemed codes immediately. Anyone who already redeemed keeps the months. Deactivated codes do not go back onto the 1 million redemptions per app per quarter.

**How someone redeems.** Daybook opens Apple’s offer-code sheet (the StoreKit redeem sheet). A one-time code also works from the App Store’s Redeem Gift Card or Code page, and from the redemption URL on the offer’s page in App Store Connect (the code is appended to the sample link; the downloaded file already contains those URLs). Custom codes redeem from that URL or from the sheet in the app. There is no Daybook text field that grants months.

She redeems a code instead of starting the plain trial. If she has already started the one-month trial, a new-subscribers-only code will not apply to her.

**How they are tracked.** App Store Connect is the ledger: each batch, its expiration, and the codes still unused. Sales and Trends attributes those subscription starts to `three-months-free`. The transaction on the phone carries the same reference name. Apple does not return the person’s email. Who received a one-time code is the note kept at the moment it was sent. Counts of who redeemed live in App Store Connect.

Sandbox codes (10 to 10,000, six months at most) exist on the same offer for review and for a dress rehearsal. A sandbox Apple ID is never charged. Her real Apple ID is not the test account.

## How this sits on the beta

| | Beta | Trial | Three-month code | After that |
| --- | --- | --- | --- | --- |
| Who | Every App Store download | A new subscriber who confirms on the paid version | Whoever redeems a code first | Whoever still has the subscription |
| What she pays | Nothing | Nothing for 1 month | Nothing for 3 months | $4.99 a month |
| When the clock starts | It does not | The moment she confirms | The moment she redeems | Apple renews it |
| Where it is set | No product in the binary | Introductory offer | Offer code `three-months-free` | The subscription price |

Beta is not a trial and not a code. Krista spends beta with no end date on a billing screen. The warning update, still free, tells her the release date of the paid version, the $4.99 price, the free month, and that Apple charges after the month only if she starts it and does not cancel. Her book stays either way.

On the paid version she sees those same terms in Apple’s sheet before any charge. A code, if she is handed one, replaces the month with three months and uses the same Apple ID. Nothing in the app checks her email.

## Timeline

1. **TestFlight, same bundle id,** only to prove the native app. A TestFlight build dies after 90 days. She does not run the business on it.
2. **Free App Store release.** Price Free. No subscription in the binary, no subscribe button, no code sheet. She imports `daybook.json` once. The listing does not promise a future price and does not say the app will stay free forever. The binary is the whole product.
3. **Warning update, still free.** One release before any charge is possible. It names the date the paid version will be released, $4.99 a month, one month free after she confirms, and that the book stays on the phone. Still no purchase button.
4. **Paid version, released by hand.** Submit the subscription with the version. Approval is not the flip. Release it on the announced day, after the warning has been out. Introductory offer starts that day. Her installed free build does not start billing by itself: an old binary has no StoreKit check, and Apple will not move her off it. The charge can begin only after she installs this version and confirms. Plan on that install.
5. **Codes, after Ready for Sale.** Create `three-months-free`, then the batches. Give review a sandbox code with the version in step 4 so redemption is tested before any real code goes out.
6. **First charge.** One month after she confirms, or three months after she redeems a code. There is no single charge morning for the whole beta.

## What review is looking at

The free version is an ordinary free-app review. The app has to work. A subscribe control that does nothing is an unfinished app, so the free versions do not have one. The listing matches the binary: free, with no in-app purchase.

The paid version is a subscription review. Guideline 3.1.1 requires StoreKit for the digital subscription. Guideline 3.1.2 requires the duration, the price, what continues after the free period, and the privacy and terms links, shown before she confirms. The introductory offer also shows on the App Store product page by itself once it exists.

In App Review Information, say that the previous version was free, that this version adds the monthly subscription, that jobs already on the device stay readable, and that the reviewer can subscribe in sandbox without a charge. Attach the sandbox offer code if the redeem sheet is in that build.

## Decisions worth a yes or a no

- Beta is the free App Store app. No subscription check and no trial clock.
- One product: $4.99 a month, auto-renewable, one subscription group, StoreKit only. Family Sharing stays off.
- The trial is Apple’s introductory offer: one month free, then $4.99. It starts when she confirms on the paid version.
- Three free months is the offer code `three-months-free`. It does not stack in front of the introductory month, and it renews onto $4.99.
- Krista’s beta access is that free download. She gets the same trial as every other new subscriber.
- Codes are created in App Store Connect and redeemed in Apple’s sheet or Apple’s link. Daybook does not mint codes or take a card.
- Jobs already on the phone survive the update and a lapse. A new job after the flip waits on a trial, a code, or the subscription.
- The bundle id stays `com.neatlynash.daybook`, and the paid version is released by hand on the day the warning named.
