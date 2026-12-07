/** Server helpers that read the wording saved in Staff > Wording, merged over the defaults. */
import { HOMEPAGE_DEFAULT, PAGES_DEFAULT, QUOTE_DEFAULT, type HomepageText, type PagesText, type QuoteText } from "./content-defaults";
import { getConfig, syncContent } from "./settings";
import { ALL_SERVICES, payStagesFor, SERVICE_LABEL, type PayStageInfo } from "./stages";
import type { PayStage, Service } from "./types";

const keep = (v: unknown) => v !== undefined && v !== null && !(typeof v === "string" && v.trim() === "");

/** Fills gaps in saved wording from the defaults, so a blank field never shows as blank. */
function merge<T extends object>(base: T, saved: Partial<T> | undefined): T {
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(saved ?? {})) {
    const b = (base as Record<string, unknown>)[k];
    if (b && typeof b === "object" && !Array.isArray(b) && v && typeof v === "object" && !Array.isArray(v)) out[k] = merge(b as object, v as object);
    else if (Array.isArray(v)) out[k] = v.length ? v : b;
    else if (keep(v)) out[k] = v;
  }
  return out as T;
}

export async function homepageText(): Promise<HomepageText> {
  await syncContent();
  return merge(HOMEPAGE_DEFAULT, await getConfig("homepage"));
}
export async function pagesText(): Promise<PagesText> {
  return merge(PAGES_DEFAULT, await getConfig("pages"));
}
export async function quoteText(): Promise<QuoteText> {
  return merge(QUOTE_DEFAULT, await getConfig("quote_text"));
}

/** Service names and payment names for client components, with the saved wording applied. */
export async function serviceWording() {
  await syncContent();
  const serviceLabels = Object.fromEntries(ALL_SERVICES.map((s) => [s, SERVICE_LABEL[s]])) as Record<Service, string>;
  const payNames = Object.fromEntries(ALL_SERVICES.map((s) => [s, payStagesFor(s)])) as Record<Service, Record<PayStage, PayStageInfo>>;
  return { serviceLabels, payNames };
}
