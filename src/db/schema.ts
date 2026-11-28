import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";

/** One row per case. Columns mirror your Excel sheet (A → AL). */
export const cases = sqliteTable(
  "cases",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),

    sr: integer("sr"), // A  SR
    caseStatus: text("case_status"), // B  Case Status
    zsmName: text("zsm_name"), // C  ZSM Name
    rsmName: text("rsm_name"), // D  RSM Name
    state: text("state"), // E  State
    mailSubject: text("mail_subject"), // F  Mail Subject
    dateOfReceipt: text("date_of_receipt"), // G  Date of Receipt of Notice
    mailRecdSendDate: text("mail_recd_send_date"), // H  Mail Recd/Send Date
    year: integer("year"), // I  Year
    noticeType: text("notice_type"), // J  Notice Type
    responseDate: text("response_date"), // K  Response Date
    responseToCase: text("response_to_case"), // L  Response to Case
    legalNoticeFinalStatus: text("legal_notice_final_status"), // M  Legal Notice Final Status
    noticeType2: text("notice_type_2"), // N  Notice Type (second column)
    caseNo: text("case_no"), // O  Case No
    consumerCourtNameArea: text("consumer_court_name_area"), // P  Consumer Court Name, Area
    caseSummary: text("case_summary"), // Q  Case Summary as per Notice
    hearingStatus: text("hearing_status"), // R  Hearing Status
    hearingRemarks: text("hearing_remarks"), // S  Hearing Remarks
    nextHearingDate: text("next_hearing_date"), // T  Notice / Next hearing Date
    customerName: text("customer_name"), // U  Name of Customer
    oppositeParties: text("opposite_parties"), // V  OPPOSITE Parties
    personHandlingCase: text("person_handling_case"), // W  Person Handling Case
    zsmRsmCaseDetails: text("zsm_rsm_case_details"), // X  ZSM/RSM Provide Case Details
    zsmRemark: text("zsm_remark"), // Y  ZSM Remark
    finalStatusRemarks: text("final_status_remarks"), // Z  Final Status / Remarks
    caseClosedDate: text("case_closed_date"), // AA Case Closed Date
    product: text("product"), // AB PRODUCT
    purchaseInvoiceNo: text("purchase_invoice_no"), // AC Purchase Invoice No
    purchaseInvoiceDate: text("purchase_invoice_date"), // AD Purchase Invoice Date
    modelNumber: text("model_number"), // AE Model Number
    serialNumber: text("serial_number"), // AF Serial Number
    serviceCentreComment: text("service_centre_comment"), // AG Service Centre Comment
    prevHearingDates: text("prev_hearing_dates", { mode: "json" }).$type<string[]>().notNull().default([]), // AH Prev hg dates
    advocateName: text("advocate_name"), // AI Advocate name
    contactNumber: text("contact_number"), // AJ Cust/ Lawyer Cont no
    courierAgency: text("courier_agency"), // AK Courier Agency
    courierTrackingNumber: text("courier_tracking_number"), // AL Courier Tracking Number

    // App-only columns (not exported to Excel)
    reminderDays: text("reminder_days", { mode: "json" }).$type<number[] | null>(),
    isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("cases_next_hearing_idx").on(t.nextHearingDate), index("cases_status_idx").on(t.caseStatus)],
);

/**
 * Reminders are worked out from each case's next hearing date and its
 * reminder offsets. This table only stores what the user did with one:
 * read, dismissed or snoozed. Moving the hearing date gives fresh reminders.
 */
export const reminderStates = sqliteTable(
  "reminder_states",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    caseId: integer("case_id").notNull(),
    hearingDate: text("hearing_date").notNull(),
    daysBefore: integer("days_before").notNull(),
    readAt: text("read_at"),
    dismissedAt: text("dismissed_at"),
    snoozedUntil: text("snoozed_until"),
  },
  (t) => [uniqueIndex("reminder_state_key").on(t.caseId, t.hearingDate, t.daysBefore)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).notNull(),
});

export const activity = sqliteTable(
  "activity",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    caseId: integer("case_id"),
    caseLabel: text("case_label"),
    action: text("action").notNull(), // created | updated | deleted | hearing | imported | reminders
    detail: text("detail"),
    at: text("at").notNull(),
  },
  (t) => [index("activity_at_idx").on(t.at)],
);

export type CaseRow = typeof cases.$inferSelect;
export type NewCaseRow = typeof cases.$inferInsert;
