/**
 * Database migrations. Each runs once, in order, the first time the app
 * starts after it is added. To change the database later (for example
 * adding user accounts for email sign-in), append a new entry with the
 * next version number. Never edit one that has already shipped.
 */
export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sr INTEGER,
  case_status TEXT,
  zsm_name TEXT,
  rsm_name TEXT,
  state TEXT,
  mail_subject TEXT,
  date_of_receipt TEXT,
  mail_recd_send_date TEXT,
  year INTEGER,
  notice_type TEXT,
  response_date TEXT,
  response_to_case TEXT,
  legal_notice_final_status TEXT,
  notice_type_2 TEXT,
  case_no TEXT,
  consumer_court_name_area TEXT,
  case_summary TEXT,
  hearing_status TEXT,
  hearing_remarks TEXT,
  next_hearing_date TEXT,
  customer_name TEXT,
  opposite_parties TEXT,
  person_handling_case TEXT,
  zsm_rsm_case_details TEXT,
  zsm_remark TEXT,
  final_status_remarks TEXT,
  case_closed_date TEXT,
  product TEXT,
  purchase_invoice_no TEXT,
  purchase_invoice_date TEXT,
  model_number TEXT,
  serial_number TEXT,
  service_centre_comment TEXT,
  prev_hearing_dates TEXT NOT NULL DEFAULT '[]',
  advocate_name TEXT,
  contact_number TEXT,
  courier_agency TEXT,
  courier_tracking_number TEXT,
  reminder_days TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cases_next_hearing_idx ON cases (next_hearing_date);
CREATE INDEX IF NOT EXISTS cases_status_idx ON cases (case_status);

CREATE TABLE IF NOT EXISTS reminder_states (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id INTEGER NOT NULL,
  hearing_date TEXT NOT NULL,
  days_before INTEGER NOT NULL,
  read_at TEXT,
  dismissed_at TEXT,
  snoozed_until TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS reminder_state_key ON reminder_states (case_id, hearing_date, days_before);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id INTEGER,
  case_label TEXT,
  action TEXT NOT NULL,
  detail TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_at_idx ON activity (at);
`,
  },
];
