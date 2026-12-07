"use client";

import type { FeedItem } from "../lib/book";
import { commandCenter, type HomeCommand, type HomeJob, type HomeNext } from "../lib/home";
import type { Person } from "../lib/clients";

export function HomeScreen({
  jobs,
  clients,
  today,
  onNext,
  onText,
  onCall,
  onPaid,
  onEstimate,
  onCopy,
  feed = [],
}: {
  jobs: HomeJob[];
  clients: Person[];
  today: string;
  onNext: (step: HomeNext) => void;
  onText: (clientId: string, body: string) => void;
  onCall: (clientId: string) => void;
  onPaid: (jobId: string) => void;
  onEstimate: () => void;
  onCopy: (line: string) => void;
  feed?: FeedItem[];
}) {
  const desk: HomeCommand = commandCenter(jobs, clients, today, feed);
  return (
    <section className="home">
      <h2>Home</h2>
      {desk.next ? (
        <article className="home-next">
          <p className="step-label">Daybook picked this</p>
          <p className="say">{desk.next.line}</p>
          <p className="note-line">{desk.next.why}</p>
          {desk.next.href ? (
            <a
              className="primary"
              href={desk.next.href}
              onClick={(event) => {
                event.preventDefault();
                onNext(desk.next as HomeNext);
              }}
            >
              {desk.next.label}
            </a>
          ) : (
            <button className="primary" type="button" onClick={() => desk.next && onNext(desk.next)}>
              {desk.next.label}
            </button>
          )}
        </article>
      ) : (
        <article className="home-next">
          <p className="say">Nothing is waiting.</p>
        </article>
      )}

      <div className="home-board">
        <article>
          <h3>Calendar</h3>
          {desk.calendar.length === 0 ? <p className="empty">No visit on the books.</p> : null}
          {desk.calendar.map((row) => (
            <div className="home-row" key={row.id}>
              <div>
                <h4>{row.name}</h4>
                <p>{row.detail}</p>
              </div>
              <strong>{row.when}</strong>
            </div>
          ))}
        </article>

        <article>
          <h3>Texts and calls</h3>
          {desk.inbox.length === 0 ? <p className="empty">No new messages.</p> : null}
          {desk.inbox.map((row) => (
            <div className="home-row" key={row.id}>
              <div>
                <h4>{row.name}</h4>
                <p>{row.line}</p>
              </div>
              {row.kind === "text" && row.clientId ? (
                <button className="secondary" type="button" onClick={() => onText(row.clientId, row.reply)}>
                  Reply
                </button>
              ) : row.kind === "call" && row.clientId ? (
                <button className="secondary" type="button" onClick={() => onCall(row.clientId)}>
                  Call
                </button>
              ) : null}
            </div>
          ))}
        </article>

        <article>
          <h3>Booking history</h3>
          {desk.history.map((row) => (
            <div className="home-row" key={row.id}>
              <div>
                <h4>{row.name}</h4>
                <p>
                  {row.detail}
                  {row.detail ? " · " : ""}
                  {row.when}
                </p>
              </div>
              <strong>{row.state}</strong>
            </div>
          ))}
        </article>

        <article>
          <h3>Estimates</h3>
          {desk.estimate ? (
            <>
              <div className="home-row">
                <div>
                  <h4>{desk.estimate.name}</h4>
                  <p>
                    {desk.estimate.from}. {desk.estimate.detail}
                  </p>
                </div>
                <strong>{desk.estimate.amount}</strong>
              </div>
              <p className="note-line">A photo or a short video. The price uses your rates.</p>
            </>
          ) : (
            <p className="empty">No estimate yet.</p>
          )}
          <button className="primary" type="button" onClick={onEstimate}>
            Price from a photo
          </button>
        </article>

        <article>
          <h3>Invoicing</h3>
          {desk.invoices.map((row) => (
            <div className="home-row" key={row.id}>
              <div>
                <h4>{row.name}</h4>
                <p>{row.detail}</p>
              </div>
              <div className="home-money">
                <strong>{row.amount}</strong>
                {row.paid ? null : (
                  <button className="secondary" type="button" onClick={() => onText(clientIdFor(jobs, row.id), row.text)}>
                    Send
                  </button>
                )}
              </div>
            </div>
          ))}
          {desk.invoices.some((row) => !row.paid) ? (
            <button
              className="text-btn"
              type="button"
              onClick={() => {
                const open = desk.invoices.find((row) => !row.paid);
                if (open) onPaid(open.id);
              }}
            >
              Mark the open invoice paid
            </button>
          ) : null}
        </article>

        <article>
          <h3>Financing</h3>
          {desk.financing ? (
            <>
              <div className="home-row">
                <div>
                  <h4>{desk.financing.name}</h4>
                  <p>{desk.financing.plan}</p>
                </div>
                <strong>{desk.financing.amount}</strong>
              </div>
              <button className="secondary" type="button" onClick={() => onText(clientIdFor(jobs, desk.financing?.id ?? ""), desk.financing?.text ?? "")}>
                Text the plan
              </button>
            </>
          ) : (
            <p className="empty">No open price to split.</p>
          )}
        </article>

        <article>
          <h3>Marketing</h3>
          <p className="say">{desk.marketing}</p>
          <button className="secondary" type="button" onClick={() => onCopy(desk.marketing)}>
            Copy
          </button>
        </article>

        <article>
          <h3>Social</h3>
          {desk.social ? (
            <>
              <div className="home-row">
                <div>
                  <h4>{desk.social.name}</h4>
                  <p>
                    {desk.social.where}. {desk.social.line}
                  </p>
                </div>
              </div>
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  const person = clients.find((item) => item.name === desk.social?.name);
                  if (person) onText(person.id, `Hi ${person.name.split(" ")[0]}, I saw your message.`);
                }}
              >
                Reply
              </button>
            </>
          ) : (
            <p className="empty">No new social message.</p>
          )}
        </article>

        <article>
          <h3>Reviews</h3>
          {desk.review ? (
            <>
              <div className="home-row">
                <div>
                  <h4>{desk.review.name}</h4>
                  <p>{desk.review.line}</p>
                </div>
              </div>
              {desk.review.ask ? <p className="note-line">{desk.review.ask}</p> : null}
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  const ask = jobs.find((job) => job.status === "booked" && job.scheduledOn);
                  if (!ask?.clientId) return;
                  onText(ask.clientId, `Hi ${ask.clientName.split(" ")[0]}, if the visit helps, a short review helps the next person find me.`);
                }}
              >
                Ask after the visit
              </button>
            </>
          ) : (
            <p className="empty">No review yet.</p>
          )}
        </article>
      </div>
    </section>
  );
}

function clientIdFor(jobs: readonly HomeJob[], jobId: string): string {
  return jobs.find((job) => job.id === jobId)?.clientId ?? "";
}
