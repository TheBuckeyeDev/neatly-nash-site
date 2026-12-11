"use client";

import { stateOf } from "../lib/jobstate";
import { INSTALL_STEPS, checklistFor, tallyOf, toggleStep, withAfter, withTally, withWho, type InstallStep, type SpaceCheck, type Tally } from "../lib/install";
import { spaceName } from "../lib/plan";
import { openPhotos } from "../lib/photo";
import { shrinkPhoto } from "../lib/frames";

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
  const state = stateOf({ status });
  if (state !== "scheduled" && state !== "in_progress") return null;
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
          {row.done.includes("photo") ? (
            <label className="secondary file-btn">
              {row.afterId ? "After photo saved" : "Add the after photo"}
              <input
                type="file"
                accept="image/*"
                aria-label={`After photo of the ${spaceName(row.spaceId).toLowerCase()}`}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  void shrinkPhoto(file).then((url) => {
                    const kept = openPhotos().keep(url);
                    if ("id" in kept) save(withAfter(list, row.spaceId, kept.id), false);
                  });
                }}
              />
            </label>
          ) : null}
          {row.done.includes("edit") ? <TallyFields row={row} list={list} save={save} /> : null}
        </div>
      ))}
      <p className="note-line">
        {startedAt ? "The clock is running. How long it took fills in when you mark it done." : "The first check starts the clock."}
      </p>
    </div>
  );
}

const TALLY_LABELS: { id: keyof Pick<Tally, "donate" | "trash" | "back" | "moved" | "aside">; name: string }[] = [
  { id: "donate", name: "Donate" },
  { id: "trash", name: "Trash" },
  { id: "back", name: "Give back" },
  { id: "moved", name: "Moved" },
  { id: "aside", name: "Set aside" },
];

function TallyFields({
  row,
  list,
  save,
}: {
  row: SpaceCheck;
  list: SpaceCheck[];
  save: (next: SpaceCheck[], starting: boolean) => void;
}) {
  const tally = tallyOf(row);
  function set(patch: Partial<Tally>) {
    save(withTally(list, row.spaceId, { ...tally, ...patch }), false);
  }
  return (
    <div className="tally">
      {TALLY_LABELS.map((item) => (
        <label key={item.id}>
          <span>{item.name}</span>
          <input
            inputMode="numeric"
            aria-label={`${item.name} from the ${spaceName(row.spaceId).toLowerCase()}`}
            value={tally[item.id] === 0 ? "" : String(tally[item.id])}
            placeholder="0"
            onChange={(event) => {
              const number = Number(event.target.value);
              set({ [item.id]: Number.isInteger(number) && number >= 0 ? Math.min(99, number) : 0 });
            }}
          />
        </label>
      ))}
      <label>
        <span>Donations go to</span>
        <input aria-label="Where donations go" value={tally.destination} onChange={(event) => set({ destination: event.target.value })} />
      </label>
      <label>
        <span>Check back</span>
        <input type="date" aria-label="Check back about what was set aside" value={tally.asideOn} onChange={(event) => set({ asideOn: event.target.value })} />
      </label>
      <label className="secondary file-btn">
        {tally.receiptId ? "Receipt photo saved" : "Add the donation receipt"}
        <input
          type="file"
          accept="image/*"
          aria-label="Donation receipt"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void shrinkPhoto(file).then((url) => {
              const kept = openPhotos().keep(url);
              if ("id" in kept) set({ receiptId: kept.id });
            });
          }}
        />
      </label>
    </div>
  );
}
