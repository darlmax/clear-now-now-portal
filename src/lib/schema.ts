/**
 * MySQL / MariaDB schema. The portal runs these on start (CREATE TABLE IF NOT EXISTS),
 * so a fresh empty database is all it needs. `npm run db:schema` writes the same SQL
 * to deploy/schema.sql for anyone who prefers to import it in phpMyAdmin.
 *
 * Dates are stored as ISO-8601 text (UTC), which sorts correctly and reads clearly.
 */
const ID = "VARCHAR(64) NOT NULL";
const TS = "VARCHAR(32)";
const T = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS \`profiles\` (
    \`id\` ${ID} PRIMARY KEY,
    \`email\` VARCHAR(190) NOT NULL,
    \`full_name\` VARCHAR(190) NOT NULL DEFAULT '',
    \`phone\` VARCHAR(40) NOT NULL DEFAULT '',
    \`role\` VARCHAR(16) NOT NULL DEFAULT 'customer',
    \`created_at\` ${TS} NOT NULL,
    UNIQUE KEY \`profiles_email\` (\`email\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`credentials\` (
    \`id\` ${ID} PRIMARY KEY,
    \`email\` VARCHAR(190) NOT NULL,
    \`hash\` VARCHAR(200) NOT NULL,
    \`created_at\` ${TS} NOT NULL,
    UNIQUE KEY \`credentials_email\` (\`email\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`sessions\` (
    \`id\` ${ID} PRIMARY KEY,
    \`user_id\` VARCHAR(64) NOT NULL,
    \`expires_at\` ${TS} NOT NULL,
    \`created_at\` ${TS} NOT NULL,
    KEY \`sessions_user\` (\`user_id\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`auth_tokens\` (
    \`id\` ${ID} PRIMARY KEY,
    \`user_id\` VARCHAR(64) NOT NULL,
    \`kind\` VARCHAR(16) NOT NULL,
    \`expires_at\` ${TS} NOT NULL,
    \`created_at\` ${TS} NOT NULL
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`quotes\` (
    \`id\` ${ID} PRIMARY KEY,
    \`ref\` VARCHAR(32) NOT NULL,
    \`user_id\` VARCHAR(64) NULL,
    \`input\` LONGTEXT NOT NULL,
    \`lines\` LONGTEXT NOT NULL,
    \`total_ngn\` DECIMAL(16,2) NOT NULL,
    \`low_ngn\` DECIMAL(16,2) NOT NULL,
    \`high_ngn\` DECIMAL(16,2) NOT NULL,
    \`fx_rate\` DECIMAL(12,4) NOT NULL,
    \`us_port\` VARCHAR(80) NOT NULL,
    \`created_at\` ${TS} NOT NULL,
    \`expires_at\` ${TS} NOT NULL,
    UNIQUE KEY \`quotes_ref\` (\`ref\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`shipments\` (
    \`id\` ${ID} PRIMARY KEY,
    \`ref\` VARCHAR(32) NOT NULL,
    \`user_id\` VARCHAR(64) NOT NULL,
    \`quote_id\` VARCHAR(64) NOT NULL,
    \`service\` VARCHAR(16) NOT NULL,
    \`method\` VARCHAR(16) NOT NULL,
    \`vehicle\` LONGTEXT NOT NULL,
    \`consignee_name\` VARCHAR(190) NOT NULL,
    \`phone\` VARCHAR(40) NOT NULL DEFAULT '',
    \`pickup_zip\` VARCHAR(10) NOT NULL,
    \`delivery_address\` VARCHAR(255) NOT NULL,
    \`current_stage\` INT NOT NULL DEFAULT 1,
    \`status\` VARCHAR(16) NOT NULL DEFAULT 'active',
    \`terminal\` VARCHAR(80) NULL,
    \`vessel\` VARCHAR(120) NULL,
    \`eta\` ${TS} NULL,
    \`arrived_at\` ${TS} NULL,
    \`firm_lines\` LONGTEXT NULL,
    \`firm_total_ngn\` DECIMAL(16,2) NULL,
    \`firm_status\` VARCHAR(20) NOT NULL DEFAULT 'none',
    \`firm_note\` TEXT NULL,
    \`firm_sent_at\` ${TS} NULL,
    \`firm_decided_at\` ${TS} NULL,
    \`port_alert_day\` INT NOT NULL DEFAULT 0,
    \`created_at\` ${TS} NOT NULL,
    \`updated_at\` ${TS} NOT NULL,
    UNIQUE KEY \`shipments_ref\` (\`ref\`),
    KEY \`shipments_user\` (\`user_id\`),
    KEY \`shipments_quote\` (\`quote_id\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`stage_events\` (
    \`id\` ${ID} PRIMARY KEY,
    \`shipment_id\` VARCHAR(64) NOT NULL,
    \`stage\` INT NOT NULL,
    \`kind\` VARCHAR(16) NOT NULL,
    \`note\` TEXT NOT NULL,
    \`proof_path\` VARCHAR(255) NULL,
    \`proof_name\` VARCHAR(255) NULL,
    \`created_by\` VARCHAR(64) NULL,
    \`created_at\` ${TS} NOT NULL,
    KEY \`stage_events_ship\` (\`shipment_id\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`messages\` (
    \`id\` ${ID} PRIMARY KEY,
    \`shipment_id\` VARCHAR(64) NOT NULL,
    \`stage\` INT NULL,
    \`author_id\` VARCHAR(64) NULL,
    \`author_role\` VARCHAR(16) NOT NULL,
    \`author_name\` VARCHAR(190) NOT NULL,
    \`body\` TEXT NOT NULL,
    \`created_at\` ${TS} NOT NULL,
    KEY \`messages_ship\` (\`shipment_id\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`payments\` (
    \`id\` ${ID} PRIMARY KEY,
    \`shipment_id\` VARCHAR(64) NOT NULL,
    \`pay_stage\` INT NOT NULL,
    \`label\` VARCHAR(255) NOT NULL,
    \`amount_ngn\` DECIMAL(16,2) NOT NULL,
    \`status\` VARCHAR(16) NOT NULL DEFAULT 'due',
    \`reference\` VARCHAR(64) NOT NULL DEFAULT '',
    \`due_at\` ${TS} NOT NULL,
    \`paid_at\` ${TS} NULL,
    \`method\` VARCHAR(16) NULL,
    \`last_reminder_at\` ${TS} NULL,
    \`created_at\` ${TS} NOT NULL,
    KEY \`payments_ship\` (\`shipment_id\`),
    KEY \`payments_ref\` (\`reference\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`cost_actuals\` (
    \`id\` ${ID} PRIMARY KEY,
    \`shipment_id\` VARCHAR(64) NOT NULL,
    \`line_key\` VARCHAR(40) NOT NULL,
    \`amount_ngn\` DECIMAL(16,2) NOT NULL,
    \`receipt_path\` VARCHAR(255) NULL,
    \`updated_at\` ${TS} NOT NULL,
    UNIQUE KEY \`cost_actuals_line\` (\`shipment_id\`, \`line_key\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`documents\` (
    \`id\` ${ID} PRIMARY KEY,
    \`shipment_id\` VARCHAR(64) NOT NULL,
    \`kind\` VARCHAR(32) NOT NULL,
    \`name\` VARCHAR(255) NOT NULL,
    \`path\` VARCHAR(255) NOT NULL,
    \`uploaded_by\` VARCHAR(64) NULL,
    \`created_at\` ${TS} NOT NULL,
    KEY \`documents_ship\` (\`shipment_id\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`notifications\` (
    \`id\` ${ID} PRIMARY KEY,
    \`user_id\` VARCHAR(64) NULL,
    \`channel\` VARCHAR(16) NOT NULL,
    \`to\` VARCHAR(190) NOT NULL,
    \`body\` TEXT NOT NULL,
    \`status\` VARCHAR(16) NOT NULL,
    \`created_at\` ${TS} NOT NULL,
    KEY \`notifications_created\` (\`created_at\`)
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`rate_settings\` (
    \`key\` VARCHAR(64) NOT NULL PRIMARY KEY,
    \`label\` VARCHAR(190) NOT NULL,
    \`value\` DECIMAL(18,4) NOT NULL,
    \`unit\` VARCHAR(40) NOT NULL DEFAULT '',
    \`verify\` TINYINT(1) NOT NULL DEFAULT 0,
    \`sort\` INT NOT NULL DEFAULT 0
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`freight_lanes\` (
    \`id\` ${ID} PRIMARY KEY,
    \`us_port\` VARCHAR(80) NOT NULL,
    \`method\` VARCHAR(16) NOT NULL,
    \`size_class\` VARCHAR(16) NOT NULL,
    \`usd\` DECIMAL(12,2) NOT NULL,
    \`valid_until\` VARCHAR(10) NULL
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`towing_zones\` (
    \`id\` ${ID} PRIMARY KEY,
    \`label\` VARCHAR(190) NOT NULL,
    \`zip_from\` INT NOT NULL,
    \`zip_to\` INT NOT NULL,
    \`us_port\` VARCHAR(80) NOT NULL,
    \`usd\` DECIMAL(12,2) NOT NULL
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`delivery_zones\` (
    \`id\` ${ID} PRIMARY KEY,
    \`name\` VARCHAR(190) NOT NULL,
    \`ngn\` DECIMAL(16,2) NOT NULL,
    \`sort\` INT NOT NULL DEFAULT 0
  ) ${T}`,
  `CREATE TABLE IF NOT EXISTS \`reference_values\` (
    \`id\` ${ID} PRIMARY KEY,
    \`make\` VARCHAR(80) NOT NULL,
    \`model\` VARCHAR(80) NOT NULL,
    \`year_from\` INT NOT NULL,
    \`year_to\` INT NOT NULL,
    \`usd\` DECIMAL(12,2) NOT NULL
  ) ${T}`,
];

/** Columns stored as JSON text. */
export const JSON_COLS: Record<string, string[]> = {
  quotes: ["input", "lines"],
  shipments: ["vehicle", "firm_lines"],
};
/** Columns stored as 0/1. */
export const BOOL_COLS: Record<string, string[]> = {
  rate_settings: ["verify"],
};
/** Primary key column for each table (all "id" except rate_settings). */
export const PK: Record<string, string> = { rate_settings: "key" };
