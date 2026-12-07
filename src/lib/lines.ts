import type { QuoteLine, Shipment } from "./types";

/** The lines the client is held to: the accepted firm quote from stage 3, else the instant quote. */
export function baselineLinesPure(s: Pick<Shipment, "firm_status" | "firm_lines">, quoteLines: QuoteLine[] | undefined) {
  return s.firm_status === "accepted" && s.firm_lines ? s.firm_lines : quoteLines ?? [];
}
