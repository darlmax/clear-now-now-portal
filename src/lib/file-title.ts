import type { CargoDetails } from "./types";

export const CONTAINER_LABEL: Record<CargoDetails["container"], string> = { "20ft": "20-foot container", "40ft": "40-foot container", shared: "Shared container (part load)" };

/** A short description of what a file carries: the car, or the container and goods. */
export function fileTitle(s: { vehicle: { year: number; make: string; model: string }; cargo?: CargoDetails | null }) {
  if (s.cargo) return `${CONTAINER_LABEL[s.cargo.container]}: ${s.cargo.commodity.slice(0, 60)}`;
  return `${s.vehicle.year || ""} ${s.vehicle.make} ${s.vehicle.model}`.trim();
}
