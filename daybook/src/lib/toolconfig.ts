// Server only. A tool stays off until its own keys and DAYBOOK_TOKEN_KEY are set.
// Quo has no platform key: her API key is the connect, and the token key is what lets
// the server seal it. Google Ads also needs the developer token, which is not sent
// until a campaign is read.

import { tokenKey } from "./secrets";
import { ORGANIZER_TOOLS, type ToolId } from "./tools";

type Env = Record<string, string | undefined>;

export type ClientConfig = {
  clientId: string;
  clientSecret: string;
  /** API or account host, with no trailing slash. */
  base: string;
};

function filled(env: Env, key: string): string {
  return env[key]?.trim() ?? "";
}

function pair(env: Env, idKey: string, secretKey: string): boolean {
  return filled(env, idKey) !== "" && filled(env, secretKey) !== "" && Boolean(tokenKey(env.DAYBOOK_TOKEN_KEY));
}

export function toolReady(id: ToolId, env: Env = process.env): boolean {
  switch (id) {
    case "quo":
    case "jotform":
      return Boolean(tokenKey(env.DAYBOOK_TOKEN_KEY));
    case "gmail":
    case "google-calendar":
    case "google-drive":
    case "google-forms":
    case "google-business":
      return pair(env, "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET");
    case "google-ads":
      return pair(env, "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET") && filled(env, "GOOGLE_ADS_DEVELOPER_TOKEN") !== "";
    case "outlook":
    case "outlook-calendar":
    case "onedrive":
      return pair(env, "MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET");
    case "quickbooks":
      return pair(env, "QUICKBOOKS_CLIENT_ID", "QUICKBOOKS_CLIENT_SECRET");
    case "xero":
      return pair(env, "XERO_CLIENT_ID", "XERO_CLIENT_SECRET");
    case "freshbooks":
      return pair(env, "FRESHBOOKS_CLIENT_ID", "FRESHBOOKS_CLIENT_SECRET");
    case "wave":
      return pair(env, "WAVE_CLIENT_ID", "WAVE_CLIENT_SECRET");
    case "paypal":
      return pair(env, "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET");
    case "honeybook":
      return pair(env, "HONEYBOOK_CLIENT_ID", "HONEYBOOK_CLIENT_SECRET");
    case "jobber":
      return pair(env, "JOBBER_CLIENT_ID", "JOBBER_CLIENT_SECRET");
    case "hubspot":
      return pair(env, "HUBSPOT_CLIENT_ID", "HUBSPOT_CLIENT_SECRET");
    case "docusign":
      return pair(env, "DOCUSIGN_CLIENT_ID", "DOCUSIGN_CLIENT_SECRET");
    case "calendly":
      return pair(env, "CALENDLY_CLIENT_ID", "CALENDLY_CLIENT_SECRET");
    case "typeform":
      return pair(env, "TYPEFORM_CLIENT_ID", "TYPEFORM_CLIENT_SECRET");
    case "dropbox":
      return pair(env, "DROPBOX_CLIENT_ID", "DROPBOX_CLIENT_SECRET");
    case "notion":
      return pair(env, "NOTION_CLIENT_ID", "NOTION_CLIENT_SECRET");
    case "mailchimp":
      return pair(env, "MAILCHIMP_CLIENT_ID", "MAILCHIMP_CLIENT_SECRET");
    case "ebay":
      return pair(env, "EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET");
    case "checkr":
      return pair(env, "CHECKR_CLIENT_ID", "CHECKR_CLIENT_SECRET");
    case "squarespace":
      return pair(env, "SQUARESPACE_CLIENT_ID", "SQUARESPACE_CLIENT_SECRET");
    case "gusto":
      return pair(env, "GUSTO_CLIENT_ID", "GUSTO_CLIENT_SECRET");
    case "trello":
      return filled(env, "TRELLO_API_KEY") !== "" && Boolean(tokenKey(env.DAYBOOK_TOKEN_KEY));
    default:
      return false;
  }
}

export function toolAvailability(env: Env = process.env): Record<ToolId, boolean> {
  const available = {} as Record<ToolId, boolean>;
  for (const tool of ORGANIZER_TOOLS) available[tool.id] = toolReady(tool.id, env);
  return available;
}

export function toolConfig(id: ToolId, env: Env = process.env): ClientConfig | null {
  if (!toolReady(id, env)) return null;
  switch (id) {
    case "quo":
      return { clientId: "", clientSecret: "", base: "https://api.quo.com" };
    case "jotform":
      return { clientId: "", clientSecret: "", base: "https://api.jotform.com" };
    case "gmail":
    case "google-calendar":
    case "google-drive":
    case "google-forms":
    case "google-business":
    case "google-ads":
      return { clientId: filled(env, "GOOGLE_CLIENT_ID"), clientSecret: filled(env, "GOOGLE_CLIENT_SECRET"), base: "https://accounts.google.com" };
    case "outlook":
    case "outlook-calendar":
    case "onedrive":
      return { clientId: filled(env, "MICROSOFT_CLIENT_ID"), clientSecret: filled(env, "MICROSOFT_CLIENT_SECRET"), base: "https://login.microsoftonline.com" };
    case "quickbooks":
      return {
        clientId: filled(env, "QUICKBOOKS_CLIENT_ID"),
        clientSecret: filled(env, "QUICKBOOKS_CLIENT_SECRET"),
        base: filled(env, "QUICKBOOKS_ENV") === "sandbox" ? "https://sandbox-quickbooks.api.intuit.com" : "https://quickbooks.api.intuit.com",
      };
    case "xero":
      return { clientId: filled(env, "XERO_CLIENT_ID"), clientSecret: filled(env, "XERO_CLIENT_SECRET"), base: "https://api.xero.com" };
    case "freshbooks":
      return { clientId: filled(env, "FRESHBOOKS_CLIENT_ID"), clientSecret: filled(env, "FRESHBOOKS_CLIENT_SECRET"), base: "https://api.freshbooks.com" };
    case "wave":
      return { clientId: filled(env, "WAVE_CLIENT_ID"), clientSecret: filled(env, "WAVE_CLIENT_SECRET"), base: "https://api.waveapps.com" };
    case "paypal":
      return {
        clientId: filled(env, "PAYPAL_CLIENT_ID"),
        clientSecret: filled(env, "PAYPAL_CLIENT_SECRET"),
        base: filled(env, "PAYPAL_ENV") === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com",
      };
    case "honeybook":
      return { clientId: filled(env, "HONEYBOOK_CLIENT_ID"), clientSecret: filled(env, "HONEYBOOK_CLIENT_SECRET"), base: "https://oauth.honeybook.com" };
    case "jobber":
      return { clientId: filled(env, "JOBBER_CLIENT_ID"), clientSecret: filled(env, "JOBBER_CLIENT_SECRET"), base: "https://api.getjobber.com" };
    case "hubspot":
      return { clientId: filled(env, "HUBSPOT_CLIENT_ID"), clientSecret: filled(env, "HUBSPOT_CLIENT_SECRET"), base: "https://api.hubapi.com" };
    case "docusign":
      return {
        clientId: filled(env, "DOCUSIGN_CLIENT_ID"),
        clientSecret: filled(env, "DOCUSIGN_CLIENT_SECRET"),
        base: filled(env, "DOCUSIGN_ENV") === "demo" ? "https://account-d.docusign.com" : "https://account.docusign.com",
      };
    case "calendly":
      return { clientId: filled(env, "CALENDLY_CLIENT_ID"), clientSecret: filled(env, "CALENDLY_CLIENT_SECRET"), base: "https://auth.calendly.com" };
    case "typeform":
      return { clientId: filled(env, "TYPEFORM_CLIENT_ID"), clientSecret: filled(env, "TYPEFORM_CLIENT_SECRET"), base: "https://api.typeform.com" };
    case "dropbox":
      return { clientId: filled(env, "DROPBOX_CLIENT_ID"), clientSecret: filled(env, "DROPBOX_CLIENT_SECRET"), base: "https://api.dropboxapi.com" };
    case "notion":
      return { clientId: filled(env, "NOTION_CLIENT_ID"), clientSecret: filled(env, "NOTION_CLIENT_SECRET"), base: "https://api.notion.com" };
    case "mailchimp":
      return { clientId: filled(env, "MAILCHIMP_CLIENT_ID"), clientSecret: filled(env, "MAILCHIMP_CLIENT_SECRET"), base: "https://login.mailchimp.com" };
    case "ebay":
      return { clientId: filled(env, "EBAY_CLIENT_ID"), clientSecret: filled(env, "EBAY_CLIENT_SECRET"), base: "https://api.ebay.com" };
    case "checkr":
      return { clientId: filled(env, "CHECKR_CLIENT_ID"), clientSecret: filled(env, "CHECKR_CLIENT_SECRET"), base: "https://api.checkr.com" };
    case "squarespace":
      return { clientId: filled(env, "SQUARESPACE_CLIENT_ID"), clientSecret: filled(env, "SQUARESPACE_CLIENT_SECRET"), base: "https://api.squarespace.com" };
    case "gusto":
      return {
        clientId: filled(env, "GUSTO_CLIENT_ID"),
        clientSecret: filled(env, "GUSTO_CLIENT_SECRET"),
        base: filled(env, "GUSTO_ENV") === "demo" ? "https://api.gusto-demo.com" : "https://api.gusto.com",
      };
    case "trello":
      return { clientId: filled(env, "TRELLO_API_KEY"), clientSecret: "", base: "https://api.trello.com" };
    default:
      return null;
  }
}
