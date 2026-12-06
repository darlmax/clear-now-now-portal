-- Clear Now Now portal: MySQL / MariaDB schema and starting rate tables.
-- Rates are PLACEHOLDER figures from blueprint v1.1: replace them in Admin > Quote rate tables.

CREATE TABLE IF NOT EXISTS `profiles` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `email` VARCHAR(190) NOT NULL,
    `full_name` VARCHAR(190) NOT NULL DEFAULT '',
    `phone` VARCHAR(40) NOT NULL DEFAULT '',
    `role` VARCHAR(16) NOT NULL DEFAULT 'customer',
    `created_at` VARCHAR(32) NOT NULL,
    UNIQUE KEY `profiles_email` (`email`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `credentials` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `email` VARCHAR(190) NOT NULL,
    `hash` VARCHAR(200) NOT NULL,
    `created_at` VARCHAR(32) NOT NULL,
    UNIQUE KEY `credentials_email` (`email`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `user_id` VARCHAR(64) NOT NULL,
    `expires_at` VARCHAR(32) NOT NULL,
    `created_at` VARCHAR(32) NOT NULL,
    KEY `sessions_user` (`user_id`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `auth_tokens` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `user_id` VARCHAR(64) NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `expires_at` VARCHAR(32) NOT NULL,
    `created_at` VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `quotes` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `ref` VARCHAR(32) NOT NULL,
    `user_id` VARCHAR(64) NULL,
    `input` LONGTEXT NOT NULL,
    `lines` LONGTEXT NOT NULL,
    `total_ngn` DECIMAL(16,2) NOT NULL,
    `low_ngn` DECIMAL(16,2) NOT NULL,
    `high_ngn` DECIMAL(16,2) NOT NULL,
    `fx_rate` DECIMAL(12,4) NOT NULL,
    `us_port` VARCHAR(80) NOT NULL,
    `created_at` VARCHAR(32) NOT NULL,
    `expires_at` VARCHAR(32) NOT NULL,
    UNIQUE KEY `quotes_ref` (`ref`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `shipments` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `ref` VARCHAR(32) NOT NULL,
    `user_id` VARCHAR(64) NOT NULL,
    `quote_id` VARCHAR(64) NOT NULL,
    `service` VARCHAR(16) NOT NULL,
    `method` VARCHAR(16) NOT NULL,
    `vehicle` LONGTEXT NOT NULL,
    `consignee_name` VARCHAR(190) NOT NULL,
    `phone` VARCHAR(40) NOT NULL DEFAULT '',
    `pickup_zip` VARCHAR(10) NOT NULL,
    `delivery_address` VARCHAR(255) NOT NULL,
    `current_stage` INT NOT NULL DEFAULT 1,
    `status` VARCHAR(16) NOT NULL DEFAULT 'active',
    `terminal` VARCHAR(80) NULL,
    `vessel` VARCHAR(120) NULL,
    `eta` VARCHAR(32) NULL,
    `arrived_at` VARCHAR(32) NULL,
    `firm_lines` LONGTEXT NULL,
    `firm_total_ngn` DECIMAL(16,2) NULL,
    `firm_status` VARCHAR(20) NOT NULL DEFAULT 'none',
    `firm_note` TEXT NULL,
    `firm_sent_at` VARCHAR(32) NULL,
    `firm_decided_at` VARCHAR(32) NULL,
    `port_alert_day` INT NOT NULL DEFAULT 0,
    `created_at` VARCHAR(32) NOT NULL,
    `updated_at` VARCHAR(32) NOT NULL,
    UNIQUE KEY `shipments_ref` (`ref`),
    KEY `shipments_user` (`user_id`),
    KEY `shipments_quote` (`quote_id`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `stage_events` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `shipment_id` VARCHAR(64) NOT NULL,
    `stage` INT NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `note` TEXT NOT NULL,
    `proof_path` VARCHAR(255) NULL,
    `proof_name` VARCHAR(255) NULL,
    `created_by` VARCHAR(64) NULL,
    `created_at` VARCHAR(32) NOT NULL,
    KEY `stage_events_ship` (`shipment_id`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `messages` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `shipment_id` VARCHAR(64) NOT NULL,
    `stage` INT NULL,
    `author_id` VARCHAR(64) NULL,
    `author_role` VARCHAR(16) NOT NULL,
    `author_name` VARCHAR(190) NOT NULL,
    `body` TEXT NOT NULL,
    `created_at` VARCHAR(32) NOT NULL,
    KEY `messages_ship` (`shipment_id`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payments` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `shipment_id` VARCHAR(64) NOT NULL,
    `pay_stage` INT NOT NULL,
    `label` VARCHAR(255) NOT NULL,
    `amount_ngn` DECIMAL(16,2) NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'due',
    `reference` VARCHAR(64) NOT NULL DEFAULT '',
    `due_at` VARCHAR(32) NOT NULL,
    `paid_at` VARCHAR(32) NULL,
    `method` VARCHAR(16) NULL,
    `last_reminder_at` VARCHAR(32) NULL,
    `created_at` VARCHAR(32) NOT NULL,
    KEY `payments_ship` (`shipment_id`),
    KEY `payments_ref` (`reference`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cost_actuals` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `shipment_id` VARCHAR(64) NOT NULL,
    `line_key` VARCHAR(40) NOT NULL,
    `amount_ngn` DECIMAL(16,2) NOT NULL,
    `receipt_path` VARCHAR(255) NULL,
    `updated_at` VARCHAR(32) NOT NULL,
    UNIQUE KEY `cost_actuals_line` (`shipment_id`, `line_key`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `documents` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `shipment_id` VARCHAR(64) NOT NULL,
    `kind` VARCHAR(32) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `path` VARCHAR(255) NOT NULL,
    `uploaded_by` VARCHAR(64) NULL,
    `created_at` VARCHAR(32) NOT NULL,
    KEY `documents_ship` (`shipment_id`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `user_id` VARCHAR(64) NULL,
    `channel` VARCHAR(16) NOT NULL,
    `to` VARCHAR(190) NOT NULL,
    `body` TEXT NOT NULL,
    `status` VARCHAR(16) NOT NULL,
    `created_at` VARCHAR(32) NOT NULL,
    KEY `notifications_created` (`created_at`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `rate_settings` (
    `key` VARCHAR(64) NOT NULL PRIMARY KEY,
    `label` VARCHAR(190) NOT NULL,
    `value` DECIMAL(18,4) NOT NULL,
    `unit` VARCHAR(40) NOT NULL DEFAULT '',
    `verify` TINYINT(1) NOT NULL DEFAULT 0,
    `sort` INT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `freight_lanes` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `us_port` VARCHAR(80) NOT NULL,
    `method` VARCHAR(16) NOT NULL,
    `size_class` VARCHAR(16) NOT NULL,
    `usd` DECIMAL(12,2) NOT NULL,
    `valid_until` VARCHAR(10) NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `towing_zones` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `label` VARCHAR(190) NOT NULL,
    `zip_from` INT NOT NULL,
    `zip_to` INT NOT NULL,
    `us_port` VARCHAR(80) NOT NULL,
    `usd` DECIMAL(12,2) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `delivery_zones` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `name` VARCHAR(190) NOT NULL,
    `ngn` DECIMAL(16,2) NOT NULL,
    `sort` INT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reference_values` (
    `id` VARCHAR(64) NOT NULL PRIMARY KEY,
    `make` VARCHAR(80) NOT NULL,
    `model` VARCHAR(80) NOT NULL,
    `year_from` INT NOT NULL,
    `year_to` INT NOT NULL,
    `usd` DECIMAL(12,2) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `rate_settings` (`key`, `label`, `value`, `unit`, `verify`, `sort`) VALUES
  ('fx_rate', 'Customs exchange rate (₦ per US$)', 1356.69, '₦', 1, 0),
  ('duty_pct', 'Import duty', 20, '% of CIF', 1, 1),
  ('vat_pct', 'VAT', 7.5, '% of value plus charges', 1, 2),
  ('levy_used_pct', 'Vehicle levy (NAC), used car', 5, '% of CIF', 1, 3),
  ('levy_new_pct', 'Vehicle levy (NAC), new car', 10, '% of CIF', 1, 4),
  ('surcharge_pct_of_duty', 'Surcharge', 7, '% of duty', 1, 5),
  ('processing_pct', 'Processing charge', 1, '% of CIF', 1, 6),
  ('ecowas_pct', 'ECOWAS levy (ETLS)', 0.5, '% of CIF', 1, 7),
  ('green_tax_pct', 'Green tax, engines at or above threshold', 4, '% of CIF', 1, 8),
  ('green_tax_cc_threshold', 'Green tax engine threshold', 2000, 'cc', 1, 9),
  ('max_age_years', 'Age limit from date of manufacture', 12, 'years', 1, 10),
  ('export_filing_usd', 'US export filing (EEI, ITN, title, port receiving)', 250, 'US$', 0, 11),
  ('non_runner_usd', 'Towing surcharge for non-runners', 150, 'US$', 0, 12),
  ('insurance_pct', 'Marine insurance', 1.25, '% of price + freight', 0, 13),
  ('insurance_min_usd', 'Marine insurance minimum', 100, 'US$', 0, 14),
  ('port_roro_ngn', 'Port, terminal and line charges, RoRo', 400000, '₦', 1, 15),
  ('port_container_ngn', 'Port, terminal and line charges, container', 450000, '₦', 1, 16),
  ('agent_fee_ngn', 'Licensed agent and exam handling', 450000, '₦', 1, 17),
  ('fee_full_ngn', 'Our fee, full service (price to be set)', 400000, '₦', 0, 18),
  ('fee_ship_only_ngn', 'Our fee, ship only (price to be set)', 250000, '₦', 0, 19),
  ('fee_ship_support_ngn', 'Our fee, ship plus support (price to be set)', 300000, '₦', 0, 20),
  ('quote_valid_days', 'Days a quote is held', 7, 'days', 0, 21),
  ('range_low_pct', 'Likely range, low side', 7, '% of estimated lines', 0, 22),
  ('contingency_pct', 'Likely range, high side (contingency)', 10, '% of estimated lines', 0, 23),
  ('bill_due_days', 'Days to pay each bill', 3, 'days', 0, 24),
  ('reprice_threshold_pct', 'Stage 3: client must re-accept if the total moves more than', 5, '%', 0, 25),
  ('fx_auto_update', 'Update the exchange rate daily from the market feed (1 = yes, 0 = no)', 0, '', 0, 26),
  ('fx_feed_rate', 'Last market rate fetched (for reference)', 0, '₦', 0, 27);

INSERT IGNORE INTO `freight_lanes` (`id`, `us_port`, `method`, `size_class`, `usd`, `valid_until`) VALUES
  ('fl-0-roro-sedan', 'Houston, TX', 'roro', 'sedan', 1000, NULL),
  ('fl-0-roro-suv', 'Houston, TX', 'roro', 'suv', 1250, NULL),
  ('fl-0-roro-pickup', 'Houston, TX', 'roro', 'pickup', 1450, NULL),
  ('fl-0-container-sedan', 'Houston, TX', 'container', 'sedan', 1200, NULL),
  ('fl-0-container-suv', 'Houston, TX', 'container', 'suv', 1500, NULL),
  ('fl-0-container-pickup', 'Houston, TX', 'container', 'pickup', 1800, NULL),
  ('fl-1-roro-sedan', 'Baltimore, MD', 'roro', 'sedan', 950, NULL),
  ('fl-1-roro-suv', 'Baltimore, MD', 'roro', 'suv', 1200, NULL),
  ('fl-1-roro-pickup', 'Baltimore, MD', 'roro', 'pickup', 1400, NULL),
  ('fl-1-container-sedan', 'Baltimore, MD', 'container', 'sedan', 1150, NULL),
  ('fl-1-container-suv', 'Baltimore, MD', 'container', 'suv', 1450, NULL),
  ('fl-1-container-pickup', 'Baltimore, MD', 'container', 'pickup', 1750, NULL),
  ('fl-2-roro-sedan', 'Newark, NJ', 'roro', 'sedan', 1000, NULL),
  ('fl-2-roro-suv', 'Newark, NJ', 'roro', 'suv', 1250, NULL),
  ('fl-2-roro-pickup', 'Newark, NJ', 'roro', 'pickup', 1450, NULL),
  ('fl-2-container-sedan', 'Newark, NJ', 'container', 'sedan', 1200, NULL),
  ('fl-2-container-suv', 'Newark, NJ', 'container', 'suv', 1500, NULL),
  ('fl-2-container-pickup', 'Newark, NJ', 'container', 'pickup', 1800, NULL),
  ('fl-3-roro-sedan', 'Savannah, GA', 'roro', 'sedan', 975, NULL),
  ('fl-3-roro-suv', 'Savannah, GA', 'roro', 'suv', 1225, NULL),
  ('fl-3-roro-pickup', 'Savannah, GA', 'roro', 'pickup', 1425, NULL),
  ('fl-3-container-sedan', 'Savannah, GA', 'container', 'sedan', 1175, NULL),
  ('fl-3-container-suv', 'Savannah, GA', 'container', 'suv', 1475, NULL),
  ('fl-3-container-pickup', 'Savannah, GA', 'container', 'pickup', 1775, NULL),
  ('fl-4-roro-sedan', 'Jacksonville, FL', 'roro', 'sedan', 1025, NULL),
  ('fl-4-roro-suv', 'Jacksonville, FL', 'roro', 'suv', 1275, NULL),
  ('fl-4-roro-pickup', 'Jacksonville, FL', 'roro', 'pickup', 1475, NULL),
  ('fl-4-container-sedan', 'Jacksonville, FL', 'container', 'sedan', 1225, NULL),
  ('fl-4-container-suv', 'Jacksonville, FL', 'container', 'suv', 1525, NULL),
  ('fl-4-container-pickup', 'Jacksonville, FL', 'container', 'pickup', 1825, NULL);

INSERT IGNORE INTO `towing_zones` (`id`, `label`, `zip_from`, `zip_to`, `us_port`, `usd`) VALUES
  ('tz-1', 'New England, New York, New Jersey', 10, 149, 'Newark, NJ', 300),
  ('tz-2', 'Pennsylvania, Delaware', 150, 199, 'Baltimore, MD', 350),
  ('tz-3', 'DC, Maryland, Virginia, West Virginia', 200, 269, 'Baltimore, MD', 300),
  ('tz-4', 'North and South Carolina', 270, 299, 'Savannah, GA', 350),
  ('tz-5', 'Georgia', 300, 319, 'Savannah, GA', 250),
  ('tz-6', 'Florida', 320, 349, 'Jacksonville, FL', 300),
  ('tz-7', 'Alabama, Tennessee, Mississippi', 350, 399, 'Savannah, GA', 450),
  ('tz-8', 'Kentucky, Ohio, Indiana, Michigan', 400, 499, 'Baltimore, MD', 550),
  ('tz-9', 'Upper Midwest and Montana', 500, 599, 'Baltimore, MD', 750),
  ('tz-10', 'Illinois, Missouri, Kansas, Nebraska', 600, 699, 'Houston, TX', 650),
  ('tz-11', 'Texas, Louisiana, Arkansas, Oklahoma', 700, 799, 'Houston, TX', 350),
  ('tz-12', 'Mountain states', 800, 899, 'Houston, TX', 900),
  ('tz-13', 'West Coast, Alaska, Hawaii', 900, 999, 'Houston, TX', 1200);

INSERT IGNORE INTO `delivery_zones` (`id`, `name`, `ngn`, `sort`) VALUES
  ('dz-island', 'Lagos Island, Lekki, Ajah, VI', 100000, 1),
  ('dz-mainland', 'Lagos Mainland (Ikeja, Surulere, Yaba)', 80000, 2),
  ('dz-outer', 'Outer Lagos (Ikorodu, Badagry, Epe)', 120000, 3),
  ('dz-ogun', 'Ogun State (Ota, Abeokuta)', 150000, 4),
  ('dz-port', 'Collect at the port', 0, 9);

INSERT IGNORE INTO `reference_values` (`id`, `make`, `model`, `year_from`, `year_to`, `usd`) VALUES
  ('rv-1', 'Toyota', 'Corolla', 2014, 2018, 6000),
  ('rv-2', 'Toyota', 'Corolla', 2019, 2026, 11000),
  ('rv-3', 'Toyota', 'Camry', 2014, 2018, 8000),
  ('rv-4', 'Toyota', 'Camry', 2019, 2026, 15000),
  ('rv-5', 'Toyota', 'RAV4', 2014, 2026, 13000),
  ('rv-6', 'Toyota', 'Highlander', 2014, 2026, 16000),
  ('rv-7', 'Toyota', 'Sienna', 2014, 2026, 14000),
  ('rv-8', 'Honda', 'Accord', 2014, 2026, 10000),
  ('rv-9', 'Honda', 'Civic', 2014, 2026, 8500),
  ('rv-10', 'Honda', 'CR-V', 2014, 2026, 11000),
  ('rv-11', 'Lexus', 'RX', 2014, 2026, 18000),
  ('rv-12', 'Lexus', 'ES', 2014, 2026, 15000),
  ('rv-13', 'Mercedes-Benz', 'C', 2014, 2026, 14000),
  ('rv-14', 'Ford', 'Explorer', 2014, 2026, 13000);
