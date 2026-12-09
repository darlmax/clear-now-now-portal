import { stagesFor } from "./stages";
import type { Shipment } from "./types";

/** The four big steps a client recognises, worked out from the detailed stage list. */
export type Phase = "booked" | "in_transit" | "at_port" | "delivered";
export const PHASE_LABEL: Record<Phase, string> = { booked: "Booked", in_transit: "In transit", at_port: "At the port", delivered: "Delivered" };
export const PHASE_TONE: Record<Phase, string> = {
  booked: "bg-sea/15 text-sea",
  in_transit: "bg-amber/30 text-navy",
  at_port: "bg-navy/10 text-navy",
  delivered: "bg-green/15 text-green",
};

const TRANSIT = new Set(["us_pickup", "export_filed", "sailed", "paar", "duty_paid"]);
const PORT = new Set(["arrived", "examination", "customs_release", "terminal_release", "gate_out"]);
const DONE = new Set(["delivered", "docs_handover", "released_port", "empty_returned"]);

export function phaseOf(s: Pick<Shipment, "service" | "current_stage" | "status" | "cargo">): { phase: Phase; pct: number; stageKey: string | null } {
  const list = stagesFor(s.service, s.cargo);
  const done = list.filter((x) => x.no <= s.current_stage);
  const last = done.at(-1)?.key ?? null;
  const pct = Math.round((s.current_stage / Math.max(1, list.length)) * 100);
  if (s.status === "completed" || (last && DONE.has(last))) return { phase: "delivered", pct: s.status === "completed" ? 100 : pct, stageKey: last };
  if (last && PORT.has(last)) return { phase: "at_port", pct, stageKey: last };
  if (last && TRANSIT.has(last)) return { phase: "in_transit", pct, stageKey: last };
  return { phase: "booked", pct, stageKey: last };
}

/** 0..1 position along the route US port -> ocean -> Lagos port -> door, for the route map. */
export function routePosition(s: Pick<Shipment, "service" | "current_stage" | "status" | "cargo">): number {
  const { phase, stageKey } = phaseOf(s);
  if (phase === "delivered") return 1;
  // Clearing files: the cargo was shipped by the client, so we show it nearing Lagos until it arrives.
  if ((s.service === "clear_only" || s.service === "clear_deliver") && phase !== "at_port") return 0.6;
  if (phase === "at_port") return stageKey === "gate_out" ? 0.85 : 0.72;
  if (phase === "in_transit") return stageKey === "sailed" || stageKey === "paar" || stageKey === "duty_paid" ? 0.45 : 0.12;
  return 0.03;
}
