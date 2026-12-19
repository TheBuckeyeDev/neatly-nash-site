"use client";

export type Section = "flat" | "price" | "people" | "money" | "settings";

const SECTIONS: { id: Section; label: string; href: string }[] = [
  { id: "flat", label: "Today", href: "/?tab=today" },
  { id: "price", label: "Price a job", href: "/" },
  { id: "people", label: "Clients", href: "/?tab=clients" },
  { id: "money", label: "Money", href: "/?tab=business" },
  { id: "settings", label: "Settings", href: "/" },
];

function Icon({ id }: { id: Section }) {
  return (
    <svg className="tab-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {id === "flat" ? (
        <>
          <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
          <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
          <path d="M9 14.5l2 2 4-4" />
        </>
      ) : id === "price" ? (
        <>
          <circle cx="12" cy="12" r="7.5" />
          <path d="M12 8.2v7.6" />
          <path d="M9.4 10.2h4.2a1.6 1.6 0 0 1 0 3.2h-3.2a1.6 1.6 0 0 0 0 3.2H15" />
        </>
      ) : id === "people" ? (
        <>
          <circle cx="9" cy="8.5" r="3.2" />
          <path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
          <path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.8c1.6.6 2.7 2.1 3 4.7" />
        </>
      ) : id === "money" ? (
        <>
          <rect x="3.5" y="6" width="17" height="12" rx="2" />
          <path d="M3.5 10h17" />
          <path d="M7 14.5h4" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" />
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
