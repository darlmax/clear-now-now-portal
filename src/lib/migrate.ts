import type { Db } from "./db";
import { PLACEHOLDER_FX, RETIRED_SETTINGS } from "./seed-rates";
import { migrateStageV1 } from "./stages";
import type { FxKind } from "./types";

const now = () => new Date().toISOString();
const STAGE_LAYOUT = 2;

/**
 * One-off data upgrades for a database created by an older version. Each step checks
 * whether it is needed, so running it on every start is safe.
 */
export async function migrateData(raw: Db, opts: { seededNow: boolean }) {
  // 1. v1 had one staff role, "admin": it becomes owner.
  for (const p of await raw.list("profiles", { where: { role: "admin" } })) await raw.update("profiles", { id: p.id }, { role: "owner" });

  // 2. Three separate exchange rates replace v1's single rate (which the market feed could overwrite).
  const old = await raw.get("rate_settings", { key: "fx_rate" });
  if ((await raw.list("fx_rates", { limit: 1 })).length === 0) {
    const rate = old ? Number(old.value) : PLACEHOLDER_FX;
    for (const kind of ["customs", "supplier", "customer"] as FxKind[]) {
      await raw.insert("fx_rates", {
        id: `fx-start-${kind}`,
        kind,
        rate,
        source: "Starting placeholder (not verified): replace with an approved rate",
        effective_date: "2026-01-01",
        expires_at: null,
        status: "approved",
        created_by: null,
        approved_by: null,
        approved_at: now(),
        created_at: now(),
      });
    }
  }
  for (const key of RETIRED_SETTINGS) if (await raw.get("rate_settings", { key })) await raw.remove("rate_settings", { key });

  // 3. Stage order fix: Form M now comes before shipping, so v1 stage numbers move.
  const layout = await raw.get("app_config", { key: "stage_layout" });
  if (!layout || Number(layout.value) < STAGE_LAYOUT) {
    if (!opts.seededNow) {
      for (const s of await raw.list("shipments")) {
        await raw.update("shipments", { id: s.id }, { current_stage: migrateStageV1(s.service, s.current_stage) });
        for (const e of await raw.list("stage_events", { where: { shipment_id: s.id } })) await raw.update("stage_events", { id: e.id }, { stage: migrateStageV1(s.service, e.stage) });
        for (const m of await raw.list("messages", { where: { shipment_id: s.id } })) if (m.stage) await raw.update("messages", { id: m.id }, { stage: migrateStageV1(s.service, m.stage) });
      }
    }
    const row = { key: "stage_layout", value: STAGE_LAYOUT, updated_by: null, updated_at: now() };
    if (layout) await raw.update("app_config", { key: "stage_layout" }, row);
    else await raw.insert("app_config", row);
  }
}
