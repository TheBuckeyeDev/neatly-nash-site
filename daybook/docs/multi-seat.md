# Multi-seat

A sketch for Nicholas. No code in this pass.

Daybook already has two roles and a sign-in. This is how a helper gets a seat, what that seat can open, what it costs, and how Krista’s team keeps the book when the free beta becomes the paid app. It follows [free-access.md](free-access.md): beta is a free App Store app with no subscription check, and the paid update is StoreKit only.

## What is already there

The book on the phone is the shelf in `openBook()` (`daybook/src/lib/book.ts`), stored under `neatly-nash-daybook`. PR #33 (merge `1e4281e`) put a crew on that shelf.

`CrewRole` is `owner` or `helper` (`daybook/src/lib/crew.ts`). The sample crew is You, the owner, and Riley Green, the helper. `cleanCrew` keeps at most eight people. A job with no assignee, or an assignee who is not on the crew, belongs to the owner (`assignedTo`). Sign-in stores a crew id on the shelf (`signIn`). There is no password, no invite, and no App Store product.

Who’s working lists every name. Switch returns to that list, and Back returns to the person who was just working. Home, Today, and Clients then narrow the list: a helper sees jobs assigned to them and the clients on those jobs. The owner’s Home list is also only her own assigned jobs. Her client list keeps people on her jobs and people on nobody’s job, so a client who exists only on Riley’s visit is hidden from her. The open-dollar line on Home is the whole book, split by person, for whoever is signed in.

The crew screen, the ledger, bookings, connections, rates, and Keep a copy still read the whole shelf. Either name can open them. Tapping a name is how two people share this phone. It is not yet a seat on a second phone.

## Roles

Two roles, and one owner. The owner is the organizer who runs the book and whose Apple ID will hold the subscription. Everyone else is a helper. A helper is not a second organizer and does not buy Daybook.

The owner sees every client, every job, every estimate, and every connection. She also sees rates, the ledger, bookings, the crew, and the backup. Home for her is the whole book, including the open dollars and the visits assigned to helpers. That is a wider Home than the one she has today.

A helper sees the jobs assigned to them. On each of those jobs they see the client’s name, phone, and town, the day, the price already written, and the notes for that visit. They can mark that visit done. They do not see the rest of the book.

Eight people is the ceiling already in the book: the owner and up to seven helpers. A ninth person is not a seat.

## Invite, accept, revoke

The owner invites. She adds a helper by name. The row is `helper`, and it stays pending until that person accepts. A pending invite holds a seat so she cannot promise eight people more chairs than the book holds. The sample pair counts as already accepted, which is why You and Riley can sign in today.

Accept binds the helper to that row. On the phone that holds the book, accept is their button on Who’s working. On their own phone, accept is Sign in with Apple, and Daybook keeps Apple’s user id on the crew row. It does not keep a password, and it does not need their email. One Apple ID can hold one seat. The owner’s Apple ID is the subscriber. The helper’s Apple ID is not charged and is not a second subscription.

The invite is not a `daybook.json` file and not an App Store offer code. Keep a copy is the owner’s backup of the whole shelf, clients and connections included. Handing that file to a helper would give them the book the role withholds. A second phone joins this book. It does not start another one. Until the book is one book both phones open, the team test that works is the people on the phone that already holds it.

Revoke is the owner’s. She removes the row, pending or accepted. Open visits assigned to that person return to her, which is what `assignedTo` already does when the id is gone from the crew. The helper’s next open finds no seat. Finished work stays in her book under the name it had. Revoke does not delete the job.

Switch stays on a shared phone so the person holding it can be the right seat. A helper’s button signs in only as that helper. It does not open the owner’s seat.

## What a helper cannot open

- Any job that is not assigned to them, and any client who is not on one of those jobs.
- The client pipeline, a new estimate, and rates. They cannot change a price.
- Connections, including the calendar and the links a client uses to pay her. Those Stripe, Venmo, Cash App, and Square links stay her job payments. They are not a Daybook seat.
- The ledger, bookings as the list of the whole book, Keep a copy, and Bring a copy back.
- The crew board, everyone else’s open dollars, invite, revoke, and Switch into the owner.
- Marketing, reviews, and invoices for visits that are not theirs.

Their Home is their visits and the dollars on those visits. The Team, Books, and Business controls are not on it.

## Price

Sell seats as a higher tier, in the same subscription group as the $4.99 plan. Leave the per-seat add-on out.

An auto-renewable subscription has no quantity. Apple allows one active subscription per group. A per-seat add-on would be a second subscription group with its own renewal date, its own restore, and its own introductory-offer lifetime, or it would be Daybook counting heads and charging the difference. Both break the decision already in free-access: one group, StoreKit only, no card in the app. A higher tier is one purchase. Apple replaces the lower product. The phone reads the new product and knows the seat count.

Three monthly products, United States first. The $4.99 price does not move.

| Product | App Store Connect level | Price | Seats |
| --- | --- | --- | --- |
| Organizer | 3 | $4.99 | The owner |
| Pair | 2 | $7.99 | The owner and one helper |
| Crew | 1 | $12.99 | The owner and up to seven helpers |

In App Store Connect a lower level number is the higher tier. Pair is the two-person book that just shipped: $3 more than the organizer, because the helper cannot see the book. Crew is the cap the shelf already enforces, $8 more than the organizer for every remaining chair, so a third person has a price and an eight-person crew has a ceiling. She holds one of these products, not a stack of them.

## StoreKit

One subscription group, the group free-access already calls for. Family Sharing stays off on all three. A seat is not a family member, and one plan is not a household of organizers. Billing grace stays on for each product so a failed card does not lock the book on renewal morning.

The organizer product is the one in free-access. Its introductory offer is one month free, then $4.99. The same one-month introductory offer is set on Pair and on Crew, so the first product she confirms can be the tier that fits the crew. An Apple ID gets one introductory offer per group, ever. Confirming Organizer spends it. Moving up later does not start a second free month.

The offer code `three-months-free` stays on the organizer product: new subscribers, it does not stack in front of the introductory month, and it renews onto $4.99. A code for Pair or Crew would be a separate offer, made when that need exists, with those same rules. This sketch does not add that offer. A code is not a seat.

How she buys a bigger tier. The screen names the three products and leads with the one that covers the people already on the crew. The purchase is StoreKit’s sheet (`Product.purchase` of that product, or the subscription store). The sheet shows the price, the month, and that it renews, plus the privacy policy and terms. Daybook does not show a second checkout and does not take a card.

Moving from Organizer to Pair, or from Pair to Crew, is an upgrade: she purchases the higher product in the same group, Apple starts it immediately, and one subscription remains. Moving down is Apple’s manage-subscriptions sheet, and it waits until the renewal, so a helper mid-visit is not dropped the morning she downgrades. Restore Purchases on her phone restores the tier. It does not restore a helper. The helper’s seat is the accepted row on the book.

After the transaction, current entitlements name the product. Seat count comes from that product id: Organizer 1, Pair 2, Crew 8. The book stores who the people are. It does not store a paid quantity Daybook could edit.

Until StoreKit has answered, nobody is signed out. After an answer of not subscribed, the lapse rule from free-access holds for the whole crew: jobs already in the book stay readable and exportable, and a new job waits on the trial, a code, or the paid month.

## Beta

Seats in beta are generous, and the number is eight. They are not unlimited.

Eight is the cap `cleanCrew` already applies. Krista can put her real team on the book with room to spare, and she can run invite, accept, and revoke for real. The binary has no subscription check, so those seats have no price and no trial clock. Unlimited would let the crew grow past every tier, and the paid update would then have to invent a limit under people who were already in.

What changes when the paid version turns on:

- The people already on the crew the first time that version opens the book stay on it. The update does not remove them, and it does not sign them out. They keep opening the jobs already assigned to them.
- She has never subscribed, so Apple offers her one free month. The sheet leads with the tier that covers that crew: only her, Organizer; her and Riley, Pair; more than one helper, Crew. Confirming that tier means the month ends on a plan that still has their chairs.
- She can confirm a smaller tier. The people already there still open the work already assigned to them. She picks which of them can receive a new visit, up to the chairs she is paying for. The others finish what they have. She cannot invite someone new past the seat count.
- New invites and newly passed visits after that first open use a free seat on the product she holds. Beta’s “anyone up to eight” stops being the entitlement. Eight remains the hard cap.
- A helper is never asked to subscribe. If her plan lapses, their rule is the same as hers: work already assigned stays openable, and new work waits. The book is not deleted.
- The warning update, still free and still without a purchase button, names the date, all three prices, the one free month, and that the people already on the crew stay. The listing still does not promise a future price beyond what that warning is for.

Her Apple ID is a new subscriber on the day she confirms, same as any other organizer. The free month starts then, not on the day she installed the beta.

## Decisions

- Two roles only. One owner sees every client, job, estimate, and connection. A helper sees assigned jobs, and the client fields on those jobs.
- The owner invites and revokes. Accept binds the helper with Sign in with Apple, or with their name on the shared phone. Revoke sends open visits back to the owner.
- A helper cannot open the pipeline, a new estimate, rates, connections, the ledger, the backup, the crew, or the owner’s seat.
- Seats are Pair and Crew, higher tiers in the one Daybook subscription group. There is no per-seat add-on.
- Organizer stays $4.99. Pair is $7.99 for two people. Crew is $12.99 for up to eight. Level 1 is Crew.
- The free month is once per group, on the tier she confirms first. An upgrade does not start another free month.
- Family Sharing stays off. StoreKit is the only billing. `three-months-free` stays on the $4.99 product.
- Beta allows eight people, free, with no subscription check.
- People already on the crew when the paid version first opens keep signing in. New invites then need a free seat on the tier she confirms.
