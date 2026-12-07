"use client";

export type Section = "home" | "flat" | "people" | "desk";

const SECTIONS: { id: Section; label: string; href: string }[] = [
  { id: "home", label: "Home", href: "/" },
  { id: "flat", label: "Today", href: "/?tab=today" },
  { id: "people", label: "Clients", href: "/?tab=clients" },
  { id: "desk", label: "Business", href: "/?tab=business" },
];

function Icon({ id }: { id: Section }) {
  return (
    <svg className="tab-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {id === "home" ? (
        <>
          <path d="M4 10.5 12 4l8 6.5" />
          <path d="M6 9v10h12V9" />
          <path d="M10 19v-5h4v5" />
        </>
      ) : id === "flat" ? (
        <>
          <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
          <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
          <path d="M9 14.5l2 2 4-4" />
        </>
      ) : id === "people" ? (
        <>
          <circle cx="9" cy="8.5" r="3.2" />
          <path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
          <path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.8c1.6.6 2.7 2.1 3 4.7" />
        </>
      ) : (
        <>
          <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
          <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5" />
          <path d="M3.5 12.5h17" />
        </>
      )}
    </svg>
  );
}

export function Tabs({ on, onPick }: { on: (id: Section) => boolean; onPick: (id: Section) => void }) {
  return (
    <nav className="tabs" aria-label="Sections">
      {SECTIONS.map((section) => (
        <a
          key={section.id}
          href={section.href}
          aria-current={on(section.id) ? "page" : undefined}
          onClick={(event) => {
            event.preventDefault();
            onPick(section.id);
          }}
        >
          <Icon id={section.id} />
          <span>{section.label}</span>
        </a>
      ))}
    </nav>
  );
}
