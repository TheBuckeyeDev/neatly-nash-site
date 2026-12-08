"use client";

import { useState } from "react";
import { openBook, type SavedJob } from "../lib/book";
import { BIN_SIZES, binCounts, labelList, labelText, planFor, productLines, spaceName, type Group, type SpacePlan } from "../lib/plan";
import type { Settings, SpaceId } from "../lib/pricing";
import { runOf, setBins } from "../lib/run";

type PlanJob = Pick<SavedJob, "id" | "clientName" | "plan" | "visit" | "run" | "lines" | "materialsCents">;

export function PlanPanel({
  job,
  settings,
  onSaved,
}: {
  job: PlanJob;
  settings: Settings;
  onSaved: (job: SavedJob) => void;
}) {
  const spaceIds = (job.visit?.spaceIds ?? []) as SpaceId[];
  const [plans, setPlans] = useState<SpacePlan[]>(() => planFor(spaceIds, job.plan ?? []));
  const [message, setMessage] = useState("");
  if (spaceIds.length === 0) return null;
  const run = runOf(job);
  const buying = run.items.some((item) => item.bought);

  function save(next: SpacePlan[], note = "") {
    setPlans(next);
    const saved = openBook().savePlan(job.id, next);
    if (!saved || "error" in saved) {
      setMessage(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    setMessage(note);
    onSaved(saved.job);
  }

  function change(spaceIndex: number, groupIndex: number, patch: Partial<Group>) {
    save(
      plans.map((plan, i) =>
        i === spaceIndex
          ? { ...plan, groups: plan.groups.map((group, j) => (j === groupIndex ? { ...group, ...patch } : group)) }
          : plan,
      ),
    );
  }

  function putOnList() {
    const saved = openBook().saveRun(job.id, setBins(run, binCounts(plans), settings), new Date().toISOString().slice(0, 10));
    if (!saved || "error" in saved) {
      setMessage(!saved ? "That job isn't in the book." : saved.error);
      return;
    }
    setMessage("The bins are on the product list. The price moved with them.");
    onSaved(saved.job);
  }

  async function copyLabels() {
    try {
      await navigator.clipboard.writeText(labelText(plans));
      setMessage("Copied. Paste it into your label maker's app.");
    } catch {
      setMessage("The labels didn't copy.");
    }
  }

  function printLabels() {
    const sheet = window.open("", "_blank", "width=480,height=640");
    if (!sheet) {
      setMessage("Allow pop-ups to print the labels.");
      return;
    }
    const doc = sheet.document;
    doc.title = `Labels for ${job.clientName}`;
    const style = doc.createElement("style");
    style.textContent =
      "body{font-family:Jost,system-ui,sans-serif;padding:24px;color:#2b2118}h2{font-size:16px;margin:24px 0 8px}p{display:inline-block;margin:4px;padding:8px 16px;border:1px solid #c68a50;border-radius:999px;font-size:16px}";
    doc.head.appendChild(style);
    for (const row of labelList(plans)) {
      const heading = doc.createElement("h2");
      heading.textContent = row.space;
      doc.body.appendChild(heading);
      for (const label of row.labels) {
        const tag = doc.createElement("p");
        tag.textContent = label;
        doc.body.appendChild(tag);
      }
    }
    sheet.focus();
    sheet.print();
  }

  const products = productLines(plans);
  const labels = labelList(plans);
  return (
    <details className="fold plan">
      <summary>Groups, labels, and bins</summary>
      {plans.map((plan, spaceIndex) => (
        <div className="plan-space" key={plan.spaceId}>
          <div className="install-head">
            <p className="step-label">{spaceName(plan.spaceId)}</p>
            <button
              className="chip-toggle"
              type="button"
              aria-pressed={plan.colorOrder === true}
              onClick={() => save(plans.map((item, i) => (i === spaceIndex ? { ...item, colorOrder: !item.colorOrder } : item)))}
            >
              Color order
            </button>
          </div>
          {plan.groups.length === 0 ? <p className="note-line">No groups yet. Add the first thing that will live here.</p> : null}
          {plan.groups.map((group, groupIndex) => (
            <div className="plan-group" key={`${plan.spaceId}-${groupIndex}`}>
              <label className="plan-name">
                <span className="sr">Group</span>
                <input
                  defaultValue={group.name}
                  aria-label={`Group in the ${spaceName(plan.spaceId).toLowerCase()}`}
                  onBlur={(event) => {
                    const name = event.target.value.trim();
                    if (name && name !== group.name) change(spaceIndex, groupIndex, { name, label: group.label === group.name ? name : group.label });
                  }}
                />
              </label>
              <label className="plan-label">
                <span>Label says</span>
                <input
                  defaultValue={group.label}
                  key={group.label}
                  onBlur={(event) => {
                    const label = event.target.value.trim();
                    if (label && label !== group.label) change(spaceIndex, groupIndex, { label });
                  }}
                />
              </label>
              <div className="plan-bin">
                <select
                  aria-label={`Bin for ${group.name}`}
                  value={group.bin}
                  onChange={(event) => change(spaceIndex, groupIndex, { bin: event.target.value as Group["bin"] })}
                >
                  {BIN_SIZES.map((size) => (
                    <option key={size.id} value={size.id}>
                      {size.id === "none" ? "No bin" : size.id === "basket" ? "Basket" : `${size.name[0].toUpperCase()}${size.name.slice(1)} bin`}
                    </option>
                  ))}
                </select>
                {group.bin === "none" ? null : (
                  <>
                    <button
                      className="chip-toggle"
                      type="button"
                      aria-pressed={group.look === "clear"}
                      onClick={() => change(spaceIndex, groupIndex, { look: group.look === "clear" ? "opaque" : "clear" })}
                    >
                      {group.look === "clear" ? "Clear" : "Opaque"}
                    </button>
                    <div className="stepper">
                      <button type="button" aria-label={`One fewer for ${group.name}`} onClick={() => change(spaceIndex, groupIndex, { qty: Math.max(1, group.qty - 1) })}>
                        −
                      </button>
                      <strong>{group.qty}</strong>
                      <button type="button" aria-label={`One more for ${group.name}`} onClick={() => change(spaceIndex, groupIndex, { qty: Math.min(24, group.qty + 1) })}>
                        +
                      </button>
                    </div>
                  </>
                )}
                <button
                  className="text-btn"
                  type="button"
                  aria-label={`Remove ${group.name}`}
                  onClick={() =>
                    save(
                      plans.map((item, i) => (i === spaceIndex ? { ...item, groups: item.groups.filter((_, j) => j !== groupIndex) } : item)),
                      `${group.name} is off the plan.`,
                    )
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          <form
            className="plan-add"
            onSubmit={(event) => {
              event.preventDefault();
              const field = event.currentTarget.elements.namedItem("group") as HTMLInputElement | null;
              const name = field?.value.trim() ?? "";
              if (!name) return;
              const last = plan.groups[plan.groups.length - 1];
              save(
                plans.map((item, i) =>
                  i === spaceIndex
                    ? { ...item, groups: [...item.groups, { name, label: name, bin: last?.bin ?? "medium", look: last?.look ?? "clear", qty: 1 }] }
                    : item,
                ),
                `${name} is on the plan.`,
              );
              if (field) field.value = "";
            }}
          >
            <input name="group" placeholder="Add a group, like Snacks" aria-label={`Add a group to the ${spaceName(plan.spaceId).toLowerCase()}`} />
            <button className="secondary" type="submit">
              Add
            </button>
          </form>
        </div>
      ))}

      <p className="step-label">The labels</p>
      {labels.length === 0 ? (
        <p className="note-line">Add a group and its label shows up here.</p>
      ) : (
        <>
          <ul className="label-list">
            {labels.flatMap((row) => row.labels.map((label, index) => <li key={`${row.space}-${label}-${index}`}>{label}</li>))}
          </ul>
          <p className="note-line">Labels stay one sheet on the price.</p>
          <div className="row-actions">
            <button className="secondary" type="button" onClick={() => void copyLabels()}>
              Copy the labels
            </button>
            <button className="secondary" type="button" onClick={printLabels}>
              Print the labels
            </button>
          </div>
        </>
      )}

      <p className="step-label">The product list</p>
      {products.length === 0 ? (
        <p className="note-line">No bins yet. Give a group a bin and it shows up here.</p>
      ) : (
        <>
          <ul className="product-lines">
            {products.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {buying ? (
            <p className="note-line">Shopping has started, so the list stays as bought.</p>
          ) : (
            <button className="secondary" type="button" onClick={putOnList}>
              Put these bins on the list
            </button>
          )}
        </>
      )}
      {message ? (
        <p className="answer-line" role="status">
          {message}
        </p>
      ) : null}
    </details>
  );
}
