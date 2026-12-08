-- Clear Now Now portal: MySQL / MariaDB schema and starting rate tables.
-- Rates are PLACEHOLDER figures from blueprint v1.1: replace them in Admin > Quote rate tables.

CREATE TABLE IF NOT EXISTS `profiles` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `email` VARCHAR(190) NOT NULL,
  `full_name` VARCHAR(190) NOT NULL DEFAULT '',
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `role` VARCHAR(16) NOT NULL DEFAULT 'customer',
  `account_type` VARCHAR(16) NOT NULL DEFAULT 'individual',
  `whatsapp_opt_in` TINYINT(1) NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `email_verified_at` VARCHAR(32) NULL,
  `source` VARCHAR(60) NOT NULL DEFAULT '',
  `created_at` VARCHAR(32) NOT NULL,
  UNIQUE KEY `profiles_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `credentials` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `email` VARCHAR(190) NOT NULL,
  `hash` VARCHAR(200) NOT NULL,
  `mfa_secret` VARCHAR(255) NULL,
  `mfa_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `disabled` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` VARCHAR(32) NOT NULL,
  UNIQUE KEY `credentials_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `mfa_ok` TINYINT(1) NOT NULL DEFAULT 0,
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
  `fx_snapshot` TEXT NULL,
  `us_port` VARCHAR(80) NOT NULL,
  `indicative` TINYINT(1) NOT NULL DEFAULT 0,
  `warnings` TEXT NULL,
  `review` TEXT NULL,
  `rate_version` VARCHAR(40) NOT NULL DEFAULT '',
  `followup_opt_in` TINYINT(1) NOT NULL DEFAULT 0,
  `followups_sent` INT NOT NULL DEFAULT 0,
  `followup_email` VARCHAR(190) NOT NULL DEFAULT '',
  `source` VARCHAR(60) NOT NULL DEFAULT '',
  `cargo_enquiry_id` VARCHAR(64) NULL,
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
  `pickup_zip` VARCHAR(10) NOT NULL DEFAULT '',
  `delivery_address` VARCHAR(255) NOT NULL DEFAULT '',
  `current_stage` INT NOT NULL DEFAULT 1,
  `status` VARCHAR(16) NOT NULL DEFAULT 'active',
  `terminal` VARCHAR(80) NULL,
  `vessel` VARCHAR(120) NULL,
  `shipping_line` VARCHAR(120) NULL,
  `bl_number` VARCHAR(80) NULL,
  `eta` VARCHAR(32) NULL,
  `arrived_at` VARCHAR(32) NULL,
  `firm_lines` LONGTEXT NULL,
  `firm_total_ngn` DECIMAL(16,2) NULL,
  `firm_status` VARCHAR(20) NOT NULL DEFAULT 'none',
  `firm_note` TEXT NULL,
  `firm_sent_at` VARCHAR(32) NULL,
  `firm_decided_at` VARCHAR(32) NULL,
  `port_alert_day` INT NOT NULL DEFAULT 0,
  `review_status` VARCHAR(16) NOT NULL DEFAULT 'none',
  `review_reasons` TEXT NULL,
  `review_note` TEXT NULL,
  `assigned_to` VARCHAR(64) NULL,
  `escalation_owner` VARCHAR(64) NULL,
  `agreement_version` VARCHAR(32) NOT NULL DEFAULT '',
  `agreed_at` VARCHAR(32) NULL,
  `free_days_terminal` INT NULL,
  `free_days_line` INT NULL,
  `container_returned_at` VARCHAR(32) NULL,
  `delay_reason` TEXT NULL,
  `delay_party` VARCHAR(80) NULL,
  `revised_eta` VARCHAR(32) NULL,
  `last_doc_reminder_at` VARCHAR(32) NULL,
  `cargo` LONGTEXT NULL,
  `pod` LONGTEXT NULL,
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
  `actor_name` VARCHAR(190) NOT NULL DEFAULT '',
  `corrects_event_id` VARCHAR(64) NULL,
  `reason` TEXT NULL,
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
  `internal` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` VARCHAR(32) NOT NULL,
  KEY `messages_ship` (`shipment_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `shipment_id` VARCHAR(64) NOT NULL,
  `pay_stage` INT NOT NULL,
  `kind` VARCHAR(16) NOT NULL DEFAULT 'stage',
  `label` VARCHAR(255) NOT NULL,
  `amount_ngn` DECIMAL(16,2) NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'due',
  `reference` VARCHAR(64) NOT NULL DEFAULT '',
  `due_at` VARCHAR(32) NOT NULL,
  `paid_at` VARCHAR(32) NULL,
  `method` VARCHAR(16) NULL,
  `reason` TEXT NULL,
  `evidence_path` VARCHAR(255) NULL,
  `contractual` TINYINT(1) NOT NULL DEFAULT 0,
  `bank_reference` VARCHAR(120) NULL,
  `created_by` VARCHAR(64) NULL,
  `approved_by` VARCHAR(64) NULL,
  `client_decided_at` VARCHAR(32) NULL,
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
  `supplier` VARCHAR(120) NOT NULL DEFAULT '',
  `status` VARCHAR(20) NOT NULL DEFAULT 'approved',
  `supplier_paid_at` VARCHAR(32) NULL,
  `supplier_paid_ref` VARCHAR(120) NULL,
  `created_by` VARCHAR(64) NULL,
  `approved_by` VARCHAR(64) NULL,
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
  `encrypted` TINYINT(1) NOT NULL DEFAULT 0,
  `purged_at` VARCHAR(32) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  `review_status` VARCHAR(16) NOT NULL DEFAULT 'pending',
  `review_reason` VARCHAR(500) NULL,
  `reviewed_by` VARCHAR(64) NULL,
  `reviewed_at` VARCHAR(32) NULL,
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
  `sort` INT NOT NULL DEFAULT 0,
  `source` VARCHAR(255) NOT NULL DEFAULT '',
  `effective_date` VARCHAR(10) NULL,
  `evidence_path` VARCHAR(255) NULL,
  `verified_by` VARCHAR(64) NULL,
  `verified_at` VARCHAR(32) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `freight_lanes` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `us_port` VARCHAR(80) NOT NULL,
  `method` VARCHAR(16) NOT NULL,
  `size_class` VARCHAR(16) NOT NULL,
  `usd` DECIMAL(12,2) NOT NULL,
  `supplier` VARCHAR(120) NOT NULL DEFAULT '',
  `currency` VARCHAR(8) NOT NULL DEFAULT 'USD',
  `valid_until` VARCHAR(10) NULL,
  `exclusions` VARCHAR(255) NOT NULL DEFAULT '',
  `verified_at` VARCHAR(32) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `towing_zones` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `label` VARCHAR(190) NOT NULL,
  `zip_from` INT NOT NULL,
  `zip_to` INT NOT NULL,
  `us_port` VARCHAR(80) NOT NULL,
  `usd` DECIMAL(12,2) NOT NULL,
  `supplier` VARCHAR(120) NOT NULL DEFAULT '',
  `currency` VARCHAR(8) NOT NULL DEFAULT 'USD',
  `valid_until` VARCHAR(10) NULL,
  `exclusions` VARCHAR(255) NOT NULL DEFAULT '',
  `verified_at` VARCHAR(32) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `delivery_zones` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `name` VARCHAR(190) NOT NULL,
  `ngn` DECIMAL(16,2) NOT NULL,
  `sort` INT NOT NULL DEFAULT 0,
  `supplier` VARCHAR(120) NOT NULL DEFAULT '',
  `currency` VARCHAR(8) NOT NULL DEFAULT 'USD',
  `valid_until` VARCHAR(10) NULL,
  `exclusions` VARCHAR(255) NOT NULL DEFAULT '',
  `verified_at` VARCHAR(32) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reference_values` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `make` VARCHAR(80) NOT NULL,
  `model` VARCHAR(80) NOT NULL,
  `year_from` INT NOT NULL,
  `year_to` INT NOT NULL,
  `usd` DECIMAL(12,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `fx_rates` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `kind` VARCHAR(16) NOT NULL,
  `rate` DECIMAL(14,4) NOT NULL,
  `source` VARCHAR(255) NOT NULL DEFAULT '',
  `effective_date` VARCHAR(10) NOT NULL,
  `expires_at` VARCHAR(10) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending_approval',
  `created_by` VARCHAR(64) NULL,
  `approved_by` VARCHAR(64) NULL,
  `approved_at` VARCHAR(32) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  KEY `fx_kind` (`kind`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_log` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `actor_id` VARCHAR(64) NULL,
  `actor_name` VARCHAR(190) NOT NULL DEFAULT '',
  `actor_role` VARCHAR(16) NOT NULL DEFAULT '',
  `action` VARCHAR(64) NOT NULL,
  `entity` VARCHAR(40) NOT NULL,
  `entity_id` VARCHAR(64) NOT NULL DEFAULT '',
  `shipment_id` VARCHAR(64) NULL,
  `before` LONGTEXT NULL,
  `after` LONGTEXT NULL,
  `reason` TEXT NULL,
  `created_at` VARCHAR(32) NOT NULL,
  KEY `audit_created` (`created_at`),
  KEY `audit_ship` (`shipment_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `approvals` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `kind` VARCHAR(24) NOT NULL,
  `status` VARCHAR(16) NOT NULL DEFAULT 'pending',
  `summary` VARCHAR(255) NOT NULL,
  `payload` LONGTEXT NOT NULL,
  `shipment_id` VARCHAR(64) NULL,
  `amount_ngn` DECIMAL(16,2) NULL,
  `reason` TEXT NOT NULL,
  `evidence_path` VARCHAR(255) NULL,
  `requested_by` VARCHAR(64) NOT NULL,
  `requested_name` VARCHAR(190) NOT NULL DEFAULT '',
  `decided_by` VARCHAR(64) NULL,
  `decided_name` VARCHAR(190) NULL,
  `decision_note` TEXT NULL,
  `decided_at` VARCHAR(32) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  KEY `approvals_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `refunds` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `shipment_id` VARCHAR(64) NOT NULL,
  `amount_ngn` DECIMAL(16,2) NOT NULL,
  `reason` TEXT NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending_approval',
  `reference` VARCHAR(120) NULL,
  `requested_by` VARCHAR(64) NOT NULL,
  `approved_by` VARCHAR(64) NULL,
  `paid_at` VARCHAR(32) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  KEY `refunds_ship` (`shipment_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `payment_events` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `provider` VARCHAR(16) NOT NULL DEFAULT '',
  `event` VARCHAR(64) NOT NULL DEFAULT '',
  `reference` VARCHAR(64) NOT NULL DEFAULT '',
  `amount_kobo` BIGINT NOT NULL DEFAULT 0,
  `currency` VARCHAR(8) NOT NULL DEFAULT '',
  `result` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` VARCHAR(32) NOT NULL,
  KEY `payment_events_ref` (`reference`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_config` (
  `key` VARCHAR(64) NOT NULL PRIMARY KEY,
  `value` LONGTEXT NOT NULL,
  `updated_by` VARCHAR(64) NULL,
  `updated_at` VARCHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `expenses` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `kind` VARCHAR(10) NOT NULL DEFAULT 'expense',
  `spent_on` VARCHAR(10) NOT NULL,
  `category` VARCHAR(60) NOT NULL DEFAULT '',
  `description` VARCHAR(255) NOT NULL DEFAULT '',
  `amount_ngn` DECIMAL(16,2) NOT NULL,
  `reference` VARCHAR(120) NOT NULL DEFAULT '',
  `receipt_path` VARCHAR(255) NULL,
  `status` VARCHAR(10) NOT NULL DEFAULT 'active',
  `void_reason` VARCHAR(500) NULL,
  `voided_by` VARCHAR(64) NULL,
  `voided_at` VARCHAR(32) NULL,
  `created_by` VARCHAR(64) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  `shipment_id` VARCHAR(64) NULL,
  `approval` VARCHAR(10) NOT NULL DEFAULT 'approved',
  `approved_by` VARCHAR(64) NULL,
  KEY `expenses_date` (`spent_on`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `liabilities` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `kind` VARCHAR(12) NOT NULL DEFAULT 'other',
  `description` VARCHAR(255) NOT NULL DEFAULT '',
  `amount_ngn` DECIMAL(16,2) NOT NULL,
  `due_on` VARCHAR(10) NULL,
  `shipment_id` VARCHAR(64) NULL,
  `payment_id` VARCHAR(64) NULL,
  `status` VARCHAR(8) NOT NULL DEFAULT 'open',
  `paid_at` VARCHAR(32) NULL,
  `paid_ref` VARCHAR(120) NULL,
  `created_by` VARCHAR(64) NULL,
  `created_at` VARCHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bank_lines` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `account` VARCHAR(60) NOT NULL DEFAULT 'Bank',
  `date` VARCHAR(10) NOT NULL,
  `description` VARCHAR(255) NOT NULL DEFAULT '',
  `reference` VARCHAR(120) NOT NULL DEFAULT '',
  `amount_ngn` DECIMAL(16,2) NOT NULL,
  `matched_kind` VARCHAR(16) NULL,
  `matched_id` VARCHAR(64) NULL,
  `match_note` VARCHAR(255) NOT NULL DEFAULT '',
  `matched_by` VARCHAR(64) NULL,
  `matched_at` VARCHAR(32) NULL,
  `created_by` VARCHAR(64) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  KEY `bank_lines_date` (`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `periods` (
  `id` VARCHAR(7) NOT NULL PRIMARY KEY,
  `status` VARCHAR(8) NOT NULL DEFAULT 'open',
  `closed_by` VARCHAR(64) NULL,
  `closed_name` VARCHAR(190) NOT NULL DEFAULT '',
  `closed_at` VARCHAR(32) NULL,
  `summary` LONGTEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `distributions` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `period_from` VARCHAR(7) NOT NULL,
  `period_to` VARCHAR(7) NOT NULL,
  `total_ngn` DECIMAL(16,2) NOT NULL,
  `lines` LONGTEXT NOT NULL,
  `status` VARCHAR(10) NOT NULL DEFAULT 'pending',
  `approval_id` VARCHAR(64) NULL,
  `paid_ref` VARCHAR(120) NULL,
  `paid_at` VARCHAR(32) NULL,
  `created_by` VARCHAR(64) NULL,
  `created_at` VARCHAR(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `complaints` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `ref` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(64) NULL,
  `shipment_id` VARCHAR(64) NULL,
  `name` VARCHAR(190) NOT NULL DEFAULT '',
  `email` VARCHAR(190) NOT NULL DEFAULT '',
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `category` VARCHAR(40) NOT NULL DEFAULT '',
  `subject` VARCHAR(255) NOT NULL DEFAULT '',
  `status` VARCHAR(12) NOT NULL DEFAULT 'open',
  `priority` VARCHAR(8) NOT NULL DEFAULT 'normal',
  `owner_id` VARCHAR(64) NULL,
  `thread` LONGTEXT NOT NULL,
  `due_at` VARCHAR(32) NOT NULL,
  `resolved_at` VARCHAR(32) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  `updated_at` VARCHAR(32) NOT NULL,
  UNIQUE KEY `complaints_ref` (`ref`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cargo_enquiries` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `ref` VARCHAR(32) NOT NULL,
  `user_id` VARCHAR(64) NULL,
  `name` VARCHAR(190) NOT NULL DEFAULT '',
  `email` VARCHAR(190) NOT NULL DEFAULT '',
  `phone` VARCHAR(40) NOT NULL DEFAULT '',
  `service` VARCHAR(20) NOT NULL DEFAULT 'clear_only',
  `container` VARCHAR(10) NOT NULL DEFAULT '20ft',
  `commodity` TEXT NOT NULL,
  `hs_code` VARCHAR(20) NOT NULL DEFAULT '',
  `weight_kg` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `volume_cbm` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `value_usd` DECIMAL(14,2) NOT NULL DEFAULT 0,
  `origin` VARCHAR(120) NOT NULL DEFAULT '',
  `permits` TEXT NOT NULL,
  `notes` TEXT NOT NULL,
  `status` VARCHAR(16) NOT NULL DEFAULT 'new',
  `staff_note` TEXT NOT NULL,
  `quoted_ngn` DECIMAL(16,2) NULL,
  `quote_id` VARCHAR(64) NULL,
  `shipment_id` VARCHAR(64) NULL,
  `created_at` VARCHAR(32) NOT NULL,
  `updated_at` VARCHAR(32) NOT NULL,
  UNIQUE KEY `cargo_ref` (`ref`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `rate_settings` (`key`, `label`, `value`, `unit`, `verify`, `sort`, `source`, `effective_date`, `evidence_path`, `verified_by`, `verified_at`) VALUES
  ('duty_pct', 'Import duty', 20, '% of CIF', 1, 0, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('vat_pct', 'VAT', 7.5, '% of value plus charges', 1, 1, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('levy_used_pct', 'Vehicle levy (NAC), used car', 5, '% of CIF', 1, 2, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('levy_new_pct', 'Vehicle levy (NAC), new car', 10, '% of CIF', 1, 3, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('surcharge_pct_of_duty', 'Surcharge', 7, '% of duty', 1, 4, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('processing_pct', 'Processing charge', 1, '% of CIF', 1, 5, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('ecowas_pct', 'ECOWAS levy (ETLS)', 0.5, '% of CIF', 1, 6, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('green_tax_pct', 'Green tax, engines at or above threshold', 4, '% of CIF', 1, 7, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('green_tax_cc_threshold', 'Green tax engine threshold', 2000, 'cc', 1, 8, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('max_age_years', 'Age limit from date of manufacture', 12, 'years', 1, 9, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('export_filing_usd', 'US export filing (EEI, ITN, title, port receiving)', 250, 'US$', 0, 10, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('non_runner_usd', 'Towing surcharge for non-runners and unknown condition', 150, 'US$', 0, 11, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('accident_usd', 'Towing and handling surcharge, accident-damaged', 250, 'US$', 0, 12, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('insurance_pct', 'Marine insurance', 1.25, '% of price + freight', 0, 13, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('insurance_min_usd', 'Marine insurance minimum', 100, 'US$', 0, 14, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('port_roro_ngn', 'Port, terminal and line charges, RoRo', 400000, '₦', 1, 15, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('port_container_ngn', 'Port, terminal and line charges, container', 450000, '₦', 1, 16, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('agent_fee_ngn', 'Licensed agent and exam handling', 450000, '₦', 1, 17, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('fee_full_ngn', 'Our fee, full service (price to be set)', 400000, '₦', 0, 18, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('fee_ship_only_ngn', 'Our fee, ship only (price to be set)', 250000, '₦', 0, 19, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('fee_ship_support_ngn', 'Our fee, ship plus support (price to be set)', 300000, '₦', 0, 20, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('fee_clear_only_ngn', 'Our fee, clearing only (price to be set)', 250000, '₦', 0, 21, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('fee_clear_deliver_ngn', 'Our fee, clearing and delivery (price to be set)', 300000, '₦', 0, 22, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('clear_default_freight_usd', 'Clearing only: freight assumed until the bill of lading is checked', 1200, 'US$', 0, 23, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('fee_upfront_pct', 'Part of our fee billed with payment 1 (the rest before delivery or release)', 50, '%', 0, 24, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('quote_valid_days', 'Days a quote is held', 7, 'days', 0, 25, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('range_low_pct', 'Likely range, low side', 7, '% of estimated lines', 0, 26, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('contingency_pct', 'Likely range, high side (contingency)', 10, '% of estimated lines', 0, 27, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('bill_due_days', 'Days to pay each bill', 3, 'days', 0, 28, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('reprice_threshold_pct', 'Stage 3: client must re-accept if the total moves more than', 5, '%', 0, 29, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('fx_auto_propose', 'Each morning, propose the market rate as the supplier rate for approval (1 = yes, 0 = no)', 0, '', 0, 30, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL),
  ('doc_reminder_days', 'Remind clients of missing documents every', 2, 'days', 0, 31, 'Blueprint v1.1 placeholder', NULL, NULL, NULL, NULL);

INSERT IGNORE INTO `freight_lanes` (`id`, `us_port`, `method`, `size_class`, `usd`, `supplier`, `currency`, `valid_until`, `exclusions`, `verified_at`) VALUES
  ('fl-0-roro-sedan', 'Houston, TX', 'roro', 'sedan', 1000, '', 'USD', NULL, '', NULL),
  ('fl-0-roro-suv', 'Houston, TX', 'roro', 'suv', 1250, '', 'USD', NULL, '', NULL),
  ('fl-0-roro-pickup', 'Houston, TX', 'roro', 'pickup', 1450, '', 'USD', NULL, '', NULL),
  ('fl-0-container-sedan', 'Houston, TX', 'container', 'sedan', 1200, '', 'USD', NULL, '', NULL),
  ('fl-0-container-suv', 'Houston, TX', 'container', 'suv', 1500, '', 'USD', NULL, '', NULL),
  ('fl-0-container-pickup', 'Houston, TX', 'container', 'pickup', 1800, '', 'USD', NULL, '', NULL),
  ('fl-1-roro-sedan', 'Baltimore, MD', 'roro', 'sedan', 950, '', 'USD', NULL, '', NULL),
  ('fl-1-roro-suv', 'Baltimore, MD', 'roro', 'suv', 1200, '', 'USD', NULL, '', NULL),
  ('fl-1-roro-pickup', 'Baltimore, MD', 'roro', 'pickup', 1400, '', 'USD', NULL, '', NULL),
  ('fl-1-container-sedan', 'Baltimore, MD', 'container', 'sedan', 1150, '', 'USD', NULL, '', NULL),
  ('fl-1-container-suv', 'Baltimore, MD', 'container', 'suv', 1450, '', 'USD', NULL, '', NULL),
  ('fl-1-container-pickup', 'Baltimore, MD', 'container', 'pickup', 1750, '', 'USD', NULL, '', NULL),
  ('fl-2-roro-sedan', 'Newark, NJ', 'roro', 'sedan', 1000, '', 'USD', NULL, '', NULL),
  ('fl-2-roro-suv', 'Newark, NJ', 'roro', 'suv', 1250, '', 'USD', NULL, '', NULL),
  ('fl-2-roro-pickup', 'Newark, NJ', 'roro', 'pickup', 1450, '', 'USD', NULL, '', NULL),
  ('fl-2-container-sedan', 'Newark, NJ', 'container', 'sedan', 1200, '', 'USD', NULL, '', NULL),
  ('fl-2-container-suv', 'Newark, NJ', 'container', 'suv', 1500, '', 'USD', NULL, '', NULL),
  ('fl-2-container-pickup', 'Newark, NJ', 'container', 'pickup', 1800, '', 'USD', NULL, '', NULL),
  ('fl-3-roro-sedan', 'Savannah, GA', 'roro', 'sedan', 975, '', 'USD', NULL, '', NULL),
  ('fl-3-roro-suv', 'Savannah, GA', 'roro', 'suv', 1225, '', 'USD', NULL, '', NULL),
  ('fl-3-roro-pickup', 'Savannah, GA', 'roro', 'pickup', 1425, '', 'USD', NULL, '', NULL),
  ('fl-3-container-sedan', 'Savannah, GA', 'container', 'sedan', 1175, '', 'USD', NULL, '', NULL),
  ('fl-3-container-suv', 'Savannah, GA', 'container', 'suv', 1475, '', 'USD', NULL, '', NULL),
  ('fl-3-container-pickup', 'Savannah, GA', 'container', 'pickup', 1775, '', 'USD', NULL, '', NULL),
  ('fl-4-roro-sedan', 'Jacksonville, FL', 'roro', 'sedan', 1025, '', 'USD', NULL, '', NULL),
  ('fl-4-roro-suv', 'Jacksonville, FL', 'roro', 'suv', 1275, '', 'USD', NULL, '', NULL),
  ('fl-4-roro-pickup', 'Jacksonville, FL', 'roro', 'pickup', 1475, '', 'USD', NULL, '', NULL),
  ('fl-4-container-sedan', 'Jacksonville, FL', 'container', 'sedan', 1225, '', 'USD', NULL, '', NULL),
  ('fl-4-container-suv', 'Jacksonville, FL', 'container', 'suv', 1525, '', 'USD', NULL, '', NULL),
  ('fl-4-container-pickup', 'Jacksonville, FL', 'container', 'pickup', 1825, '', 'USD', NULL, '', NULL);

INSERT IGNORE INTO `towing_zones` (`id`, `label`, `zip_from`, `zip_to`, `us_port`, `usd`, `supplier`, `currency`, `valid_until`, `exclusions`, `verified_at`) VALUES
  ('tz-1', 'New England, New York, New Jersey', 10, 149, 'Newark, NJ', 300, '', 'USD', NULL, '', NULL),
  ('tz-2', 'Pennsylvania, Delaware', 150, 199, 'Baltimore, MD', 350, '', 'USD', NULL, '', NULL),
  ('tz-3', 'DC, Maryland, Virginia, West Virginia', 200, 269, 'Baltimore, MD', 300, '', 'USD', NULL, '', NULL),
  ('tz-4', 'North and South Carolina', 270, 299, 'Savannah, GA', 350, '', 'USD', NULL, '', NULL),
  ('tz-5', 'Georgia', 300, 319, 'Savannah, GA', 250, '', 'USD', NULL, '', NULL),
  ('tz-6', 'Florida', 320, 349, 'Jacksonville, FL', 300, '', 'USD', NULL, '', NULL),
  ('tz-7', 'Alabama, Tennessee, Mississippi', 350, 399, 'Savannah, GA', 450, '', 'USD', NULL, '', NULL),
  ('tz-8', 'Kentucky, Ohio, Indiana, Michigan', 400, 499, 'Baltimore, MD', 550, '', 'USD', NULL, '', NULL),
  ('tz-9', 'Upper Midwest and Montana', 500, 599, 'Baltimore, MD', 750, '', 'USD', NULL, '', NULL),
  ('tz-10', 'Illinois, Missouri, Kansas, Nebraska', 600, 699, 'Houston, TX', 650, '', 'USD', NULL, '', NULL),
  ('tz-11', 'Texas, Louisiana, Arkansas, Oklahoma', 700, 799, 'Houston, TX', 350, '', 'USD', NULL, '', NULL),
  ('tz-12', 'Mountain states', 800, 899, 'Houston, TX', 900, '', 'USD', NULL, '', NULL),
  ('tz-13', 'West Coast, Alaska, Hawaii', 900, 999, 'Houston, TX', 1200, '', 'USD', NULL, '', NULL);

INSERT IGNORE INTO `delivery_zones` (`id`, `name`, `ngn`, `sort`, `supplier`, `currency`, `valid_until`, `exclusions`, `verified_at`) VALUES
  ('dz-island', 'Lagos Island, Lekki, Ajah, VI', 100000, 1, '', 'NGN', NULL, '', NULL),
  ('dz-mainland', 'Lagos Mainland (Ikeja, Surulere, Yaba)', 80000, 2, '', 'NGN', NULL, '', NULL),
  ('dz-outer', 'Outer Lagos (Ikorodu, Badagry, Epe)', 120000, 3, '', 'NGN', NULL, '', NULL),
  ('dz-ogun', 'Ogun State (Ota, Abeokuta)', 150000, 4, '', 'NGN', NULL, '', NULL),
  ('dz-port', 'Collect at the port', 0, 9, '', 'NGN', NULL, '', NULL);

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
