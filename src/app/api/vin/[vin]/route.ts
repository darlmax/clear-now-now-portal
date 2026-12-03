import { NextResponse } from "next/server";

/** Decodes a VIN with the free NHTSA vPIC service. */
export async function GET(_: Request, { params }: { params: Promise<{ vin: string }> }) {
  const { vin } = await params;
  if (!/^[A-HJ-NPR-Z0-9]{17}$/i.test(vin)) return NextResponse.json({ error: "A VIN has 17 letters and numbers (no I, O or Q)." }, { status: 400 });
  try {
    const res = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`, {
      signal: AbortSignal.timeout(8000),
    });
    const r = (await res.json()).Results?.[0] ?? {};
    const litres = parseFloat(r.DisplacementL);
    const body = String(r.BodyClass ?? "").toLowerCase();
    const fuel = String(r.FuelTypePrimary ?? "").toLowerCase();
    return NextResponse.json({
      make: r.Make ? r.Make.charAt(0) + r.Make.slice(1).toLowerCase() : "",
      model: r.Model ?? "",
      year: Number(r.ModelYear) || null,
      engine_cc: Number.isFinite(litres) ? Math.round(litres * 1000) : null,
      fuel: fuel.includes("electric") ? (r.ElectrificationLevel?.includes("HEV") ? "hybrid" : "electric") : fuel.includes("diesel") ? "diesel" : "petrol",
      size_class: body.includes("pickup") ? "pickup" : body.includes("sport utility") || body.includes("minivan") ? "suv" : "sedan",
      steering: r.SteeringLocation ?? "",
    });
  } catch {
    return NextResponse.json({ error: "VIN lookup is not available right now. Enter the details by hand." }, { status: 502 });
  }
}
