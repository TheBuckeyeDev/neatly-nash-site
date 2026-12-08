import { PRODUCT_NAME } from "./product";

// Tools an organizer can connect when the provider has a public API or an official MCP.
// Grasshopper, Venmo, and the shops with no API are not in this list. Stripe, Square,
// Chime, and Plaid stay on the pay and bank rows. A row stays off until the server has
// that tool's keys. Nothing here signs in by itself.

export const ORGANIZER_TOOLS = [
  {
    id: "quo",
    name: "Quo",
    section: "Phone",
    auth: "api_key",
    off: "Off until the server can keep a Quo key.",
    ready: `Paste an API key from Quo, under Workspace Settings, then API. ${PRODUCT_NAME} checks it with Quo and keeps it on the server. Your password stays on Quo's site.`,
    connected: "Disconnect removes the key here. Delete it in Quo to turn it off there too.",
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    section: "Calendar",
    auth: "oauth",
    off: "Off until Google keys are on the server. A job can still open the calendar on this phone.",
    ready: "Sign in to Google Calendar. The grant stays on the server. A job can still open the calendar on this phone.",
    connected: "",
  },
  {
    id: "outlook-calendar",
    name: "Outlook Calendar",
    section: "Calendar",
    auth: "oauth",
    off: "Off until Microsoft keys are on the server. A job can still open the calendar on this phone.",
    ready: "Sign in to Outlook Calendar. The grant stays on the server.",
    connected: "",
  },
  {
    id: "calendly",
    name: "Calendly",
    section: "Calendar",
    auth: "oauth",
    off: "Off until Calendly keys are on the server.",
    ready: "Sign in to Calendly. The grant stays on the server.",
    connected: "",
  },
  {
    id: "gmail",
    name: "Gmail",
    section: "Mail",
    auth: "oauth",
    off: "Off until Google keys are on the server. A job can still open mail on this phone.",
    ready: "Sign in to Gmail. The grant stays on the server. A job can still open mail on this phone.",
    connected: "",
  },
  {
    id: "outlook",
    name: "Outlook",
    section: "Mail",
    auth: "oauth",
    off: "Off until Microsoft keys are on the server. A job can still open mail on this phone.",
    ready: "Sign in to Outlook. The grant stays on the server. A job can still open mail on this phone.",
    connected: "",
  },
  {
    id: "paypal",
    name: "PayPal",
    section: "Pay",
    auth: "oauth",
    off: "Off until PayPal keys are on the server.",
    ready: "Sign in to PayPal. The account stays on the server. This does not take a payment yet.",
    connected: "This does not take a payment yet.",
  },
  {
    id: "quickbooks",
    name: "QuickBooks Online",
    section: "Books",
    auth: "oauth",
    off: "Off until QuickBooks keys are on the server. The books file still downloads.",
    ready: "Sign in to QuickBooks Online. The company connection stays on the server. The books file still downloads.",
    connected: "The books file still downloads.",
  },
  {
    id: "xero",
    name: "Xero",
    section: "Books",
    auth: "oauth",
    off: "Off until Xero keys are on the server. The books file still downloads.",
    ready: "Sign in to Xero. The company connection stays on the server. The books file still downloads.",
    connected: "The books file still downloads.",
  },
  {
    id: "freshbooks",
    name: "FreshBooks",
    section: "Books",
    auth: "oauth",
    off: "Off until FreshBooks keys are on the server. The books file still downloads.",
    ready: "Sign in to FreshBooks. The account stays on the server. The books file still downloads. This does not send an invoice yet.",
    connected: "This does not send an invoice yet. The books file still downloads.",
  },
  {
    id: "wave",
    name: "Wave",
    section: "Books",
    auth: "oauth",
    off: "Off until Wave keys are on the server. The books file still downloads.",
    ready: "Sign in to Wave. The account stays on the server. The books file still downloads. This does not send an invoice yet.",
    connected: "This does not send an invoice yet. The books file still downloads.",
  },
  {
    id: "honeybook",
    name: "HoneyBook",
    section: "Clients",
    auth: "oauth",
    off: "Off until HoneyBook keys are on the server. The address below still opens.",
    ready: "Sign in to HoneyBook. The grant stays on the server. The address below still opens.",
    connected: "",
  },
  {
    id: "jobber",
    name: "Jobber",
    section: "Clients",
    auth: "oauth",
    off: "Off until Jobber keys are on the server.",
    ready: "Sign in to Jobber. The grant stays on the server.",
    connected: "",
  },
  {
    id: "hubspot",
    name: "HubSpot",
    section: "Clients",
    auth: "oauth",
    off: "Off until HubSpot keys are on the server.",
    ready: "Sign in to HubSpot. The grant stays on the server. This does not push a client yet.",
    connected: "This does not push a client yet.",
  },
  {
    id: "docusign",
    name: "DocuSign",
    section: "Contracts",
    auth: "oauth",
    off: "Off until DocuSign keys are on the server.",
    ready: "Sign in to DocuSign. The grant stays on the server.",
    connected: "",
  },
  {
    id: "google-drive",
    name: "Google Drive",
    section: "Files",
    auth: "oauth",
    off: "Off until Google Drive keys are on the server.",
    ready: "Sign in to Google Drive. The grant stays on the server. This does not upload photos yet.",
    connected: "This does not upload photos yet.",
  },
  {
    id: "dropbox",
    name: "Dropbox",
    section: "Files",
    auth: "oauth",
    off: "Off until Dropbox keys are on the server.",
    ready: "Sign in to Dropbox. The grant stays on the server. This does not upload photos yet.",
    connected: "This does not upload photos yet.",
  },
  {
    id: "onedrive",
    name: "OneDrive",
    section: "Files",
    auth: "oauth",
    off: "Off until Microsoft keys are on the server.",
    ready: "Sign in to OneDrive. The grant stays on the server. This does not upload photos yet.",
    connected: "This does not upload photos yet.",
  },
  {
    id: "google-forms",
    name: "Google Forms",
    section: "Intake",
    auth: "oauth",
    off: "Off until Google Forms keys are on the server.",
    ready: "Sign in to Google Forms. The grant stays on the server. This does not pull answers into a quote yet.",
    connected: "This does not pull answers into a quote yet.",
  },
  {
    id: "jotform",
    name: "Jotform",
    section: "Intake",
    auth: "api_key",
    off: "Off until the server can keep a Jotform key.",
    ready: `Paste an API key from Jotform, under your account, then API. ${PRODUCT_NAME} checks it and keeps it on the server. Your password stays on Jotform's site. This does not pull answers into a quote yet.`,
    connected: "This does not pull answers into a quote yet.",
  },
  {
    id: "typeform",
    name: "Typeform",
    section: "Intake",
    auth: "oauth",
    off: "Off until Typeform keys are on the server.",
    ready: "Sign in to Typeform. The grant stays on the server. This does not pull answers into a quote yet.",
    connected: "This does not pull answers into a quote yet.",
  },
  {
    id: "trello",
    name: "Trello",
    section: "Tasks",
    auth: "oauth",
    off: "Off until a Trello key is on the server.",
    ready: "Sign in to Trello. The grant stays on the server.",
    connected: "",
  },
  {
    id: "notion",
    name: "Notion",
    section: "Tasks",
    auth: "oauth",
    off: "Off until Notion keys are on the server.",
    ready: "Sign in to Notion. The grant stays on the server. This does not push a board yet.",
    connected: "This does not push a board yet.",
  },
  {
    id: "checkr",
    name: "Checkr",
    section: "Helpers",
    auth: "oauth",
    off: "Off until Checkr keys are on the server.",
    ready: "Sign in to Checkr. The grant stays on the server.",
    connected: "",
  },
  {
    id: "google-business",
    name: "Google Business Profile",
    section: "Listing",
    auth: "oauth",
    off: "Off until Google keys are on the server. Google also has to approve this app before reviews connect.",
    ready: "Sign in to Google Business Profile. Google has to approve this app before reviews work for every account. The grant stays on the server.",
    connected: "",
  },
  {
    id: "squarespace",
    name: "Squarespace",
    section: "Website",
    auth: "oauth",
    off: "Off until Squarespace keys are on the server.",
    ready: "Sign in to Squarespace. This connects commerce on the site, not the pages. The grant stays on the server.",
    connected: "This connects commerce, not the pages.",
  },
  {
    id: "google-ads",
    name: "Google Ads",
    section: "Marketing",
    auth: "oauth",
    off: "Off until Google Ads keys, including the developer token, are on the server.",
    ready: "Sign in to Google Ads. Campaigns are not read yet. The grant stays on the server.",
    connected: "Campaigns are not read yet.",
  },
  {
    id: "mailchimp",
    name: "Mailchimp",
    section: "Marketing",
    auth: "oauth",
    off: "Off until Mailchimp keys are on the server.",
    ready: "Sign in to Mailchimp. The grant stays on the server. This does not send a newsletter yet.",
    connected: "This does not send a newsletter yet.",
  },
  {
    id: "gusto",
    name: "Gusto",
    section: "Payroll",
    auth: "oauth",
    off: "Off until Gusto keys are on the server.",
    ready: "Sign in to Gusto. The company connection stays on the server.",
    connected: "",
  },
  {
    id: "ebay",
    name: "eBay",
    section: "Resale",
    auth: "oauth",
    off: "Off until eBay keys are on the server. Pickup charities have no API, so they are not on this page.",
    ready: "Sign in to eBay. The grant stays on the server. This does not list an item yet.",
    connected: "This does not list an item yet.",
  },
] as const;

export type OrganizerTool = (typeof ORGANIZER_TOOLS)[number];
export type ToolId = OrganizerTool["id"];

export const LEAD_SECTIONS = ["Phone", "Calendar", "Mail"] as const;
export const LATER_SECTIONS = ["Contracts", "Files", "Intake", "Tasks", "Helpers", "Payroll", "Listing", "Website", "Marketing", "Resale"] as const;

const TOOL_IDS = new Set<string>(ORGANIZER_TOOLS.map((tool) => tool.id));

export function isToolId(value: unknown): value is ToolId {
  return typeof value === "string" && TOOL_IDS.has(value);
}

export function toolsIn(section: string): OrganizerTool[] {
  return ORGANIZER_TOOLS.filter((tool) => tool.section === section);
}

export type ToolAccount = {
  id: ToolId;
  state: "connected" | "error";
  label: string;
  detail: string;
  connectedAt: string | null;
};

export type ToolStatus = {
  available: Record<ToolId, boolean>;
  accounts: ToolAccount[];
};

export function emptyToolStatus(): ToolStatus {
  const available = {} as Record<ToolId, boolean>;
  for (const tool of ORGANIZER_TOOLS) available[tool.id] = false;
  return { available, accounts: [] };
}

/** The phone keeps the account name and the state. A token in the payload is dropped. */
export function cleanToolStatus(value: unknown): ToolStatus {
  const status = emptyToolStatus();
  const body = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const available = body.available && typeof body.available === "object" ? (body.available as Record<string, unknown>) : {};
  for (const tool of ORGANIZER_TOOLS) status.available[tool.id] = available[tool.id] === true;
  const accounts = Array.isArray(body.accounts) ? body.accounts : [];
  status.accounts = accounts.flatMap((item): ToolAccount[] => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const id = row.id ?? row.provider;
    if (!isToolId(id)) return [];
    return [
      {
        id,
        state: row.state === "connected" ? "connected" : "error",
        label: typeof row.label === "string" ? row.label.slice(0, 120) : "",
        detail: typeof row.detail === "string" ? row.detail.slice(0, 200) : "",
        connectedAt: typeof row.connectedAt === "string" ? row.connectedAt : null,
      },
    ];
  });
  return status;
}

const PAY_BACK: Record<string, readonly [string, string, string]> = {
  stripe: [
    "Stripe is connected. Pay links now come from your account.",
    "Stripe wasn't connected. The pasted link still works.",
    "Stripe didn't connect. Try again, or keep using the pasted link.",
  ],
  square: [
    "Square is connected. Pay links now come from your account.",
    "Square wasn't connected. The pasted link still works.",
    "Square didn't connect. Try again, or keep using the pasted link.",
  ],
};

/** The line after a provider sends her back. Unknown providers say nothing. */
export function connectBanner(search: string): string | null {
  const query = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const id = query.get("connect") ?? "";
  const result = query.get("result");
  const pay = PAY_BACK[id];
  if (pay) {
    if (result === "ok") return pay[0];
    if (result === "denied") return pay[1];
    return pay[2];
  }
  const tool = ORGANIZER_TOOLS.find((item) => item.id === id);
  if (!tool) return null;
  if (result === "ok") return `${tool.name} is connected.`;
  if (result === "denied") return `${tool.name} wasn't connected.`;
  return `${tool.name} didn't connect. Try again.`;
}
