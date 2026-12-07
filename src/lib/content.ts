/**
 * Wording the owner edits in Staff > Wording, applied on top of the built-in defaults.
 * Client-safe (no server imports): the server loads the saved overrides once per request
 * (see syncContent in settings.ts); client components receive the text as props.
 */
import type { PayStage, Service } from "./types";

export type StageText = { title?: string; proof?: string; hint?: string; days?: number };
export type PayText = { title?: string; short?: string; covers?: string };
export type ContentOverrides = {
  services?: Partial<Record<Service, { label?: string; sub?: string }>>;
  stages?: Partial<Record<Service, Record<string, StageText>>>;
  pay?: Partial<Record<Service, Partial<Record<PayStage, PayText>>>>;
  docs?: Record<string, { label?: string; required?: boolean }>;
};

let current: ContentOverrides = {};
export const setContentOverrides = (o: ContentOverrides | null | undefined) => {
  current = o ?? {};
};
export const contentOverrides = () => current;

/** Only non-empty values override a default. */
export function pickSet<T extends object>(base: T, o: Partial<T> | undefined): T {
  if (!o) return base;
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "") out[k] = v;
  return out as T;
}
