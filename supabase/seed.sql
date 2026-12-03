-- Starting rate tables. PLACEHOLDER figures from blueprint v1.1: replace with written rate cards.

insert into public.rate_settings (key, label, value, unit, verify, sort) values
  ('fx_rate', 'Customs exchange rate (₦ per US$)', 1356.69, '₦', true, 0),
  ('duty_pct', 'Import duty', 20, '% of CIF', true, 1),
  ('vat_pct', 'VAT', 7.5, '% of value plus charges', true, 2),
  ('levy_used_pct', 'Vehicle levy (NAC), used car', 5, '% of CIF', true, 3),
  ('levy_new_pct', 'Vehicle levy (NAC), new car', 10, '% of CIF', true, 4),
  ('surcharge_pct_of_duty', 'Surcharge', 7, '% of duty', true, 5),
  ('processing_pct', 'Processing charge', 1, '% of CIF', true, 6),
  ('ecowas_pct', 'ECOWAS levy (ETLS)', 0.5, '% of CIF', true, 7),
  ('green_tax_pct', 'Green tax, engines at or above threshold', 4, '% of CIF', true, 8),
  ('green_tax_cc_threshold', 'Green tax engine threshold', 2000, 'cc', true, 9),
  ('max_age_years', 'Age limit from date of manufacture', 12, 'years', true, 10),
  ('export_filing_usd', 'US export filing (EEI, ITN, title, port receiving)', 250, 'US$', false, 11),
  ('non_runner_usd', 'Towing surcharge for non-runners', 150, 'US$', false, 12),
  ('insurance_pct', 'Marine insurance', 1.25, '% of price + freight', false, 13),
  ('insurance_min_usd', 'Marine insurance minimum', 100, 'US$', false, 14),
  ('port_roro_ngn', 'Port, terminal and line charges, RoRo', 400000, '₦', true, 15),
  ('port_container_ngn', 'Port, terminal and line charges, container', 450000, '₦', true, 16),
  ('agent_fee_ngn', 'Licensed agent and exam handling', 450000, '₦', true, 17),
  ('fee_full_ngn', 'Our fee, full service (price to be set)', 400000, '₦', false, 18),
  ('fee_ship_only_ngn', 'Our fee, ship only (price to be set)', 250000, '₦', false, 19),
  ('fee_ship_support_ngn', 'Our fee, ship plus support (price to be set)', 300000, '₦', false, 20),
  ('quote_valid_days', 'Days a quote is held', 7, 'days', false, 21),
  ('range_low_pct', 'Likely range, low side', 7, '% of estimated lines', false, 22),
  ('contingency_pct', 'Likely range, high side (contingency)', 10, '% of estimated lines', false, 23),
  ('bill_due_days', 'Days to pay each bill', 3, 'days', false, 24)
on conflict do nothing;

insert into public.freight_lanes (id, us_port, method, size_class, usd, valid_until) values
  ('fl-0-roro-sedan', 'Houston, TX', 'roro', 'sedan', 1000, null),
  ('fl-0-roro-suv', 'Houston, TX', 'roro', 'suv', 1250, null),
  ('fl-0-roro-pickup', 'Houston, TX', 'roro', 'pickup', 1450, null),
  ('fl-0-container-sedan', 'Houston, TX', 'container', 'sedan', 1200, null),
  ('fl-0-container-suv', 'Houston, TX', 'container', 'suv', 1500, null),
  ('fl-0-container-pickup', 'Houston, TX', 'container', 'pickup', 1800, null),
  ('fl-1-roro-sedan', 'Baltimore, MD', 'roro', 'sedan', 950, null),
  ('fl-1-roro-suv', 'Baltimore, MD', 'roro', 'suv', 1200, null),
  ('fl-1-roro-pickup', 'Baltimore, MD', 'roro', 'pickup', 1400, null),
  ('fl-1-container-sedan', 'Baltimore, MD', 'container', 'sedan', 1150, null),
  ('fl-1-container-suv', 'Baltimore, MD', 'container', 'suv', 1450, null),
  ('fl-1-container-pickup', 'Baltimore, MD', 'container', 'pickup', 1750, null),
  ('fl-2-roro-sedan', 'Newark, NJ', 'roro', 'sedan', 1000, null),
  ('fl-2-roro-suv', 'Newark, NJ', 'roro', 'suv', 1250, null),
  ('fl-2-roro-pickup', 'Newark, NJ', 'roro', 'pickup', 1450, null),
  ('fl-2-container-sedan', 'Newark, NJ', 'container', 'sedan', 1200, null),
  ('fl-2-container-suv', 'Newark, NJ', 'container', 'suv', 1500, null),
  ('fl-2-container-pickup', 'Newark, NJ', 'container', 'pickup', 1800, null),
  ('fl-3-roro-sedan', 'Savannah, GA', 'roro', 'sedan', 975, null),
  ('fl-3-roro-suv', 'Savannah, GA', 'roro', 'suv', 1225, null),
  ('fl-3-roro-pickup', 'Savannah, GA', 'roro', 'pickup', 1425, null),
  ('fl-3-container-sedan', 'Savannah, GA', 'container', 'sedan', 1175, null),
  ('fl-3-container-suv', 'Savannah, GA', 'container', 'suv', 1475, null),
  ('fl-3-container-pickup', 'Savannah, GA', 'container', 'pickup', 1775, null),
  ('fl-4-roro-sedan', 'Jacksonville, FL', 'roro', 'sedan', 1025, null),
  ('fl-4-roro-suv', 'Jacksonville, FL', 'roro', 'suv', 1275, null),
  ('fl-4-roro-pickup', 'Jacksonville, FL', 'roro', 'pickup', 1475, null),
  ('fl-4-container-sedan', 'Jacksonville, FL', 'container', 'sedan', 1225, null),
  ('fl-4-container-suv', 'Jacksonville, FL', 'container', 'suv', 1525, null),
  ('fl-4-container-pickup', 'Jacksonville, FL', 'container', 'pickup', 1825, null)
on conflict do nothing;

insert into public.towing_zones (id, label, zip_from, zip_to, us_port, usd) values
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
  ('tz-13', 'West Coast, Alaska, Hawaii', 900, 999, 'Houston, TX', 1200)
on conflict do nothing;

insert into public.delivery_zones (id, name, ngn, sort) values
  ('dz-island', 'Lagos Island, Lekki, Ajah, VI', 100000, 1),
  ('dz-mainland', 'Lagos Mainland (Ikeja, Surulere, Yaba)', 80000, 2),
  ('dz-outer', 'Outer Lagos (Ikorodu, Badagry, Epe)', 120000, 3),
  ('dz-ogun', 'Ogun State (Ota, Abeokuta)', 150000, 4),
  ('dz-port', 'Collect at the port', 0, 9)
on conflict do nothing;

insert into public.reference_values (id, make, model, year_from, year_to, usd) values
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
  ('rv-14', 'Ford', 'Explorer', 2014, 2026, 13000)
on conflict do nothing;
