/**
 * Single source of truth for every case field.
 *
 * `excel` is the exact column header in your spreadsheet (row 1), in the
 * exact column order. Import reads by these headers and export writes them
 * back in this order, so a round-trip keeps your format unchanged.
 */

export type FieldType = "text" | "longtext" | "date" | "number" | "select" | "dates";

export type OptionKey = "caseStatus" | "noticeType" | "state" | "hearingStatus" | "legalNoticeFinalStatus";

export interface FieldDef {
  key: CaseFieldKey;
  excel: string;
  col: string; // Excel column letter
  label: string;
  section: SectionId;
  type: FieldType;
  options?: OptionKey;
  hint?: string;
  wide?: boolean;
}

export const SECTIONS = [
  { id: "identification", title: "Case identification" },
  { id: "management", title: "Management" },
  { id: "notice", title: "Notice details" },
  { id: "legal", title: "Legal response" },
  { id: "court", title: "Court details" },
  { id: "hearing", title: "Hearing details" },
  { id: "customer", title: "Customer details" },
  { id: "coordination", title: "Internal coordination" },
  { id: "product", title: "Product details" },
  { id: "service", title: "Service details" },
  { id: "legalTeam", title: "Legal team" },
  { id: "closure", title: "Case closure" },
  { id: "courier", title: "Courier details" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export const CASE_FIELD_KEYS = [
  "sr",
  "caseStatus",
  "zsmName",
  "rsmName",
  "state",
  "mailSubject",
  "dateOfReceipt",
  "mailRecdSendDate",
  "year",
  "noticeType",
  "responseDate",
  "responseToCase",
  "legalNoticeFinalStatus",
  "noticeType2",
  "caseNo",
  "consumerCourtNameArea",
  "caseSummary",
  "hearingStatus",
  "hearingRemarks",
  "nextHearingDate",
  "customerName",
  "oppositeParties",
  "personHandlingCase",
  "zsmRsmCaseDetails",
  "zsmRemark",
  "finalStatusRemarks",
  "caseClosedDate",
  "product",
  "purchaseInvoiceNo",
  "purchaseInvoiceDate",
  "modelNumber",
  "serialNumber",
  "serviceCentreComment",
  "prevHearingDates",
  "advocateName",
  "contactNumber",
  "courierAgency",
  "courierTrackingNumber",
] as const;

export type CaseFieldKey = (typeof CASE_FIELD_KEYS)[number];

/** Excel column order (A → AL). */
export const FIELDS: FieldDef[] = [
  { key: "sr", excel: "SR", col: "A", label: "SR", section: "identification", type: "number" },
  {
    key: "caseStatus",
    excel: "Case Status",
    col: "B",
    label: "Case status",
    section: "identification",
    type: "select",
    options: "caseStatus",
  },
  { key: "zsmName", excel: "ZSM Name", col: "C", label: "ZSM name", section: "management", type: "text" },
  { key: "rsmName", excel: "RSM Name", col: "D", label: "RSM name", section: "management", type: "text" },
  { key: "state", excel: "State", col: "E", label: "State", section: "management", type: "select", options: "state" },
  { key: "mailSubject", excel: "Mail Subject", col: "F", label: "Mail subject", section: "notice", type: "text", wide: true },
  {
    key: "dateOfReceipt",
    excel: "Date of Receipt of Notice",
    col: "G",
    label: "Date of receipt of notice",
    section: "notice",
    type: "date",
  },
  {
    key: "mailRecdSendDate",
    excel: "Mail Recd/Send Date",
    col: "H",
    label: "Mail recd / send date",
    section: "notice",
    type: "date",
  },
  { key: "year", excel: "Year", col: "I", label: "Year", section: "notice", type: "number" },
  {
    key: "noticeType",
    excel: "Notice Type",
    col: "J",
    label: "Notice type",
    section: "identification",
    type: "select",
    options: "noticeType",
  },
  { key: "responseDate", excel: "Response Date", col: "K", label: "Response date", section: "notice", type: "date" },
  {
    key: "responseToCase",
    excel: "Response to Case",
    col: "L",
    label: "Response to case",
    section: "legal",
    type: "longtext",
    wide: true,
  },
  {
    key: "legalNoticeFinalStatus",
    excel: "Legal Notice Final Status",
    col: "M",
    label: "Legal notice final status",
    section: "legal",
    type: "select",
    options: "legalNoticeFinalStatus",
  },
  {
    key: "noticeType2",
    excel: "Notice Type",
    col: "N",
    label: "Notice type (2nd column)",
    section: "identification",
    type: "select",
    options: "noticeType",
    hint: "Your sheet has a second Notice Type column (N). Kept as its own field.",
  },
  { key: "caseNo", excel: "Case No", col: "O", label: "Case no", section: "identification", type: "text" },
  {
    key: "consumerCourtNameArea",
    excel: "Consumer Court Name, Area",
    col: "P",
    label: "Consumer court name, area",
    section: "court",
    type: "text",
    wide: true,
  },
  {
    key: "caseSummary",
    excel: "Case Summary as per Notice",
    col: "Q",
    label: "Case summary as per notice",
    section: "court",
    type: "longtext",
    wide: true,
  },
  {
    key: "hearingStatus",
    excel: "Hearing Status",
    col: "R",
    label: "Hearing status",
    section: "hearing",
    type: "select",
    options: "hearingStatus",
  },
  {
    key: "hearingRemarks",
    excel: "Hearing Remarks",
    col: "S",
    label: "Hearing remarks",
    section: "hearing",
    type: "longtext",
    wide: true,
  },
  {
    key: "nextHearingDate",
    excel: "Notice / Next hearing Date",
    col: "T",
    label: "Next hearing date",
    section: "hearing",
    type: "date",
    hint: "Drives the calendar and reminders.",
  },
  { key: "customerName", excel: "Name of Customer", col: "U", label: "Name of customer", section: "customer", type: "text" },
  {
    key: "oppositeParties",
    excel: "OPPOSITE Parties",
    col: "V",
    label: "Opposite parties",
    section: "customer",
    type: "text",
    wide: true,
  },
  {
    key: "personHandlingCase",
    excel: "Person Handling Case",
    col: "W",
    label: "Person handling case",
    section: "management",
    type: "text",
  },
  {
    key: "zsmRsmCaseDetails",
    excel: "ZSM/RSM Provide Case Details",
    col: "X",
    label: "Case details (from ZSM/RSM)",
    section: "coordination",
    type: "longtext",
    wide: true,
  },
  { key: "zsmRemark", excel: "ZSM Remark", col: "Y", label: "ZSM remark", section: "coordination", type: "longtext", wide: true },
  {
    key: "finalStatusRemarks",
    excel: "Final Status / Remarks",
    col: "Z",
    label: "Final status / remarks",
    section: "coordination",
    type: "longtext",
    wide: true,
  },
  { key: "caseClosedDate", excel: "Case Closed Date", col: "AA", label: "Case closed date", section: "closure", type: "date" },
  { key: "product", excel: "PRODUCT", col: "AB", label: "Product", section: "product", type: "text" },
  { key: "purchaseInvoiceNo", excel: "Purchase Invoice No", col: "AC", label: "Invoice no", section: "product", type: "text" },
  {
    key: "purchaseInvoiceDate",
    excel: "Purchase Invoice Date",
    col: "AD",
    label: "Invoice date",
    section: "product",
    type: "date",
  },
  { key: "modelNumber", excel: "Model Number", col: "AE", label: "Model no", section: "product", type: "text" },
  { key: "serialNumber", excel: "Serial Number", col: "AF", label: "Serial no", section: "product", type: "text" },
  {
    key: "serviceCentreComment",
    excel: "Service Centre Comment",
    col: "AG",
    label: "Service centre comment",
    section: "service",
    type: "longtext",
    wide: true,
  },
  {
    key: "prevHearingDates",
    excel: "Prev hg dates",
    col: "AH",
    label: "Previous hearing dates",
    section: "hearing",
    type: "dates",
    wide: true,
    hint: "Filled automatically when you move a case to its next hearing.",
  },
  { key: "advocateName", excel: "Advocate name", col: "AI", label: "Advocate name", section: "legalTeam", type: "text" },
  {
    key: "contactNumber",
    excel: "Cust/ Lawyer Cont no",
    col: "AJ",
    label: "Customer / lawyer contact no",
    section: "customer",
    type: "text",
  },
  { key: "courierAgency", excel: "Courier Agency", col: "AK", label: "Courier agency", section: "courier", type: "text" },
  {
    key: "courierTrackingNumber",
    excel: "Courier Tracking Number",
    col: "AL",
    label: "Tracking number",
    section: "courier",
    type: "text",
  },
];

/** Field order inside each section, following the section list you gave. */
export const SECTION_FIELD_ORDER: Record<SectionId, CaseFieldKey[]> = {
  identification: ["sr", "caseStatus", "caseNo", "noticeType", "noticeType2"],
  management: ["zsmName", "rsmName", "state", "personHandlingCase"],
  notice: ["mailSubject", "dateOfReceipt", "mailRecdSendDate", "year", "responseDate"],
  legal: ["responseToCase", "legalNoticeFinalStatus"],
  court: ["consumerCourtNameArea", "caseSummary"],
  hearing: ["hearingStatus", "nextHearingDate", "hearingRemarks", "prevHearingDates"],
  customer: ["customerName", "contactNumber", "oppositeParties"],
  coordination: ["zsmRsmCaseDetails", "zsmRemark", "finalStatusRemarks"],
  product: ["product", "modelNumber", "serialNumber", "purchaseInvoiceNo", "purchaseInvoiceDate"],
  service: ["serviceCentreComment"],
  legalTeam: ["advocateName"],
  closure: ["caseClosedDate"],
  courier: ["courierAgency", "courierTrackingNumber"],
};

export const FIELD_BY_KEY: Record<CaseFieldKey, FieldDef> = Object.fromEntries(FIELDS.map((f) => [f.key, f])) as Record<
  CaseFieldKey,
  FieldDef
>;

export const DATE_FIELDS = FIELDS.filter((f) => f.type === "date").map((f) => f.key);

export type CaseValues = {
  sr: number | null;
  year: number | null;
  prevHearingDates: string[];
} & {
  [K in Exclude<CaseFieldKey, "sr" | "year" | "prevHearingDates">]: string | null;
};

export interface CaseRecord extends CaseValues {
  id: number;
  reminderDays: number[] | null; // null = use the default from Settings
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export function emptyCase(): CaseValues {
  const v: Record<string, unknown> = {};
  for (const k of CASE_FIELD_KEYS) v[k] = null;
  v.prevHearingDates = [];
  return v as CaseValues;
}

export const DEFAULT_OPTIONS: Record<OptionKey, string[]> = {
  caseStatus: ["PENDING", "CLOSED"],
  noticeType: ["Court Notice", "Legal Notice"],
  state: [
    "AP",
    "AR",
    "AS",
    "BR",
    "CG",
    "DL",
    "GA",
    "GJ",
    "HP",
    "HR",
    "JH",
    "JK",
    "KA",
    "KL",
    "LA",
    "MH",
    "ML",
    "MN",
    "MP",
    "MZ",
    "NL",
    "OD",
    "PB",
    "PY",
    "RJ",
    "SK",
    "TG",
    "TN",
    "TR",
    "UK",
    "UP",
    "WB",
    "AN",
    "CH",
    "DN",
    "LD",
  ],
  hearingStatus: ["Scheduled", "Adjourned", "Evidence stage", "Arguments", "Order reserved", "Disposed"],
  legalNoticeFinalStatus: ["Replied", "Settled", "Converted to court case", "No action needed"],
};

export const OPTION_LABELS: Record<OptionKey, string> = {
  caseStatus: "Case status",
  noticeType: "Notice type",
  state: "State",
  hearingStatus: "Hearing status",
  legalNoticeFinalStatus: "Legal notice final status",
};

export function isClosed(status: string | null | undefined) {
  return (status ?? "").trim().toUpperCase() === "CLOSED";
}
