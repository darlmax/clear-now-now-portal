/* crypto.randomUUID only exists on https pages. Add it so the demo also works over plain http. */
if (typeof crypto.randomUUID !== "function") {
  (crypto as { randomUUID: () => string }).randomUUID = () => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` as `${string}-${string}-${string}-${string}-${string}`;
  };
}

/* The portal's VIN lookup calls its own /api/vin route. With no server, call NHTSA's free
   vPIC service straight from the browser and shape the answer the same way. */
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const m = url.match(/^\/api\/vin\/([^/?#]+)/);
  if (!m) return realFetch(input, init);
  const vin = decodeURIComponent(m[1]);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  if (!/^[A-HJ-NPR-Z0-9]{17}$/i.test(vin)) return json({ error: "A VIN has 17 letters and numbers (no I, O or Q)." }, 400);
  try {
    const res = await realFetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`, { signal: AbortSignal.timeout(8000) });
    const r = (await res.json()).Results?.[0] ?? {};
    const litres = parseFloat(r.DisplacementL);
    const body = String(r.BodyClass ?? "").toLowerCase();
    const fuel = String(r.FuelTypePrimary ?? "").toLowerCase();
    return json({
      make: r.Make ? r.Make.charAt(0) + r.Make.slice(1).toLowerCase() : "",
      model: r.Model ?? "",
      year: Number(r.ModelYear) || null,
      engine_cc: Number.isFinite(litres) ? Math.round(litres * 1000) : null,
      fuel: fuel.includes("electric") ? (r.ElectrificationLevel?.includes("HEV") ? "hybrid" : "electric") : fuel.includes("diesel") ? "diesel" : "petrol",
      size_class: body.includes("pickup") ? "pickup" : body.includes("sport utility") || body.includes("minivan") ? "suv" : "sedan",
      steering: r.SteeringLocation ?? "",
    });
  } catch {
    return json({ error: "VIN lookup is not available right now. Enter the details by hand." }, 502);
  }
};

/* Plain links to "/something" in the portal become in-app links. */
document.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement | null)?.closest?.("a");
  const href = a?.getAttribute("href");
  if (!a || !href || !href.startsWith("/") || href.startsWith("//") || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  if (a.target === "_blank") window.open("#" + href, "_blank");
  else {
    history.pushState(null, "", "#" + href);
    window.dispatchEvent(new Event("cnn-route"));
    window.scrollTo(0, 0);
  }
});
