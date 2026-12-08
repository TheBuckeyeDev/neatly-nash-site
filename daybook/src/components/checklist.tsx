"use client";

import { INSTALL_STEPS, checklistFor, toggleStep, withWho, type InstallStep, type SpaceCheck } from "../lib/install";
import { spaceName } from "../lib/plan";

export function InstallList({
  status,
  spaceIds,
  checklist,
  startedAt,
  assigneeId,
  crew,
  onChange,
}: {
  status: string;
  spaceIds: readonly string[];
  checklist?: SpaceCheck[];
  startedAt?: string | null;
  assigneeId?: string | null;
  crew: { id: string; name: string }[];
  onChange: (body: { checklist: SpaceCheck[]; startedAt?: string }) => void;
}) {
  if (status !== "booked" && status !== "in_progress") return null;
  if (spaceIds.length === 0) return null;
  const list = checklistFor(spaceIds, checklist ?? [], assigneeId ?? "");

  function save(next: SpaceCheck[], starting: boolean) {
    onChange(starting && !startedAt ? { checklist: next, startedAt: new Date().toISOString() } : { checklist: next });
  }

  return (
    <div className="install">
      <p className="step-label">Install day</p>
      {list.map((row) => (
        <div className="install-space" key={row.spaceId}>
          <div className="install-head">
            <strong>{spaceName(row.spaceId)}</strong>
            {crew.length > 0 ? (
              <select
                aria-label={`Who has the ${spaceName(row.spaceId).toLowerCase()}`}
                value={row.who}
                onChange={(event) => save(withWho(list, row.spaceId, event.target.value), false)}
              >
                <option value="">Who has it</option>
                {crew.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name.split(" ")[0]}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="chips" role="group" aria-label={`${spaceName(row.spaceId)} steps`}>
            {INSTALL_STEPS.map((step) => (
              <button
                key={step.id}
                type="button"
                aria-pressed={row.done.includes(step.id)}
                onClick={() => save(toggleStep(list, row.spaceId, step.id as InstallStep), !row.done.includes(step.id))}
              >
                {step.name}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="note-line">
        {startedAt ? "The clock is running. How long it took fills in when you mark it done." : "The first check starts the clock."}
      </p>
    </div>
  );
}
