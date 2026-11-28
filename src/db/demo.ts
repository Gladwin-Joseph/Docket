import type { NewCaseRow } from "./schema";
import { addDaysISO, todayISO } from "@/lib/dates";

/**
 * Sample cases so you can see the dashboard and calendar with some volume.
 * They are flagged as sample data and can be removed in Settings with one click.
 * The customers, managers and advocates named below are made up.
 */

const ZSMS = [
  ["Rajesh Chowdary", "Dinesh K", "TG"],
  ["Vishal Gulati", "Rajeev Ranjan", "HP"],
  ["Anita Deshmukh", "Prakash Jadhav", "MH"],
  ["Suresh Iyer", "Karthik Raman", "TN"],
  ["Meera Banerjee", "Sourav Dutta", "WB"],
  ["Harpreet Sandhu", "Amandeep Gill", "PB"],
  ["Nikhil Joshi", "Ravi Patel", "GJ"],
  ["Lakshmi Rao", "Venkat Reddy", "KA"],
] as const;

const COURTS: Record<string, string[]> = {
  TG: ["CDRC - R.R.DIST", "DCDRC - Hyderabad I"],
  HP: ["DCDRC - Shimla", "DCDRC - Kangra at Dharamshala"],
  MH: ["DCDRC - Pune", "DCDRC - Mumbai Suburban"],
  TN: ["DCDRC - Chennai North", "DCDRC - Coimbatore"],
  WB: ["DCDRC - Kolkata Unit II", "DCDRC - Howrah"],
  PB: ["DCDRC - Ludhiana", "DCDRC - Amritsar"],
  GJ: ["DCDRC - Ahmedabad (Addl.)", "DCDRC - Surat"],
  KA: ["DCDRC - Bengaluru Urban", "DCDRC - Mysuru"],
};

const CUSTOMERS = [
  "Arjun Mehta",
  "Priya Nair",
  "Rohit Verma",
  "Sneha Kulkarni",
  "Imran Shaikh",
  "Kavya Menon",
  "Deepak Yadav",
  "Pooja Agarwal",
  "Manoj Pillai",
  "Ritu Saxena",
  "Farhan Qureshi",
  "Nandini Hegde",
  "Gaurav Malhotra",
  "Shalini Das",
  "Vikram Chauhan",
  "Ayesha Khan",
  "Sandeep Bhatt",
  "Divya Krishnan",
  "Tarun Bose",
  "Rekha Singh",
  "Aditya Kapoor",
  "Neha Sharma",
  "Kiran Gowda",
  "Sunil Mishra",
];

const PRODUCTS = [
  ['LED TV 55"', "55P8K"],
  ['LED TV 43"', "43S5400"],
  ['QLED TV 65"', "65C755"],
  ["Split AC 1.5T", "TAC-18CSD"],
  ["Washing Machine 8kg", "F708FLW"],
  ['Mini LED TV 75"', "75C855"],
  ['Smart TV 32"', "32S5400A"],
];

const ADVOCATES = ["Adv. S. Kulkarni", "Adv. R. Menon", "Adv. P. Bhattacharya", "Adv. N. Grewal", "Adv. A. Rao"];
const HEARING_STATUSES = ["Scheduled", "Adjourned", "Evidence stage", "Arguments", "Order reserved"];
const SUMMARIES = [
  "Panel developed lines within warranty; complainant seeks replacement and compensation.",
  "No picture after software update; service visit delayed beyond promised TAT.",
  "Unit dead on arrival; dealer refused replacement after 7 days.",
  "Repeated cooling failure; complainant seeks refund with interest.",
  "Remote and Wi-Fi module faulty; claims deficiency in service.",
  "Installation not done for 3 weeks after delivery.",
];

function pick<T>(arr: readonly T[], i: number): T {
  return arr[i % arr.length];
}

export function generateDemoCases(startSr: number): Omit<NewCaseRow, "createdAt" | "updatedAt">[] {
  const today = todayISO();
  // Offsets (days from today) for next hearings; null = still at legal-notice stage.
  const offsets: (number | null)[] = [
    2,
    4,
    6,
    9,
    12,
    15,
    19,
    23,
    27,
    33,
    38,
    44,
    52,
    61,
    -3,
    -9,
    null,
    null,
    1,
    7,
    17,
    29,
    null,
    48,
  ];

  return offsets.map((off, i) => {
    const [zsm, rsm, state] = pick(ZSMS, i);
    const [product, model] = pick(PRODUCTS, i * 3);
    const closed = i % 6 === 5;
    const year = 2023 + (i % 4);
    const receipt = addDaysISO(today, -(40 + i * 23));
    const isCourt = off !== null;
    const next = off === null ? null : addDaysISO(today, off);
    const prev = isCourt && next ? Array.from({ length: (i % 4) + 1 }, (_, k) => addDaysISO(next, -45 * (k + 1))).reverse() : [];
    const caseNo = isCourt ? `CC/${100 + ((i * 37) % 800)}/${year}` : null;

    return {
      sr: startSr + i,
      caseStatus: closed ? "CLOSED" : "PENDING",
      zsmName: zsm,
      rsmName: rsm,
      state,
      mailSubject: `${isCourt ? "Court notice" : "Advocate notice"} from ${pick(CUSTOMERS, i)}`,
      dateOfReceipt: receipt,
      mailRecdSendDate: addDaysISO(receipt, 1),
      year,
      noticeType: isCourt ? "Court Notice" : "Legal Notice",
      responseDate: i % 3 === 0 ? addDaysISO(receipt, 12) : null,
      responseToCase: i % 3 === 0 ? "Reply sent through advocate denying deficiency in service." : null,
      legalNoticeFinalStatus: isCourt ? "Converted to court case" : null,
      noticeType2: isCourt ? "Court Notice" : null,
      caseNo,
      consumerCourtNameArea: isCourt ? pick(COURTS[state], i) : null,
      caseSummary: pick(SUMMARIES, i),
      hearingStatus: isCourt ? pick(HEARING_STATUSES, i) : null,
      hearingRemarks: isCourt ? "Next date given for filing written version." : null,
      nextHearingDate: next,
      customerName: pick(CUSTOMERS, i),
      oppositeParties: "OP1: Manufacturer, OP2: Dealer",
      personHandlingCase: pick(["Legal desk", "Service head", "Regional legal"], i),
      zsmRsmCaseDetails: "Service history shared with legal team.",
      zsmRemark: closed ? "Unit replaced" : pick(["Visit scheduled", "Awaiting part", "Customer not reachable"], i),
      finalStatusRemarks: closed ? "Settled; complainant withdrew." : null,
      caseClosedDate: closed ? addDaysISO(today, -(i + 3)) : null,
      product,
      purchaseInvoiceNo: `INV-${24000 + i * 17}`,
      purchaseInvoiceDate: addDaysISO(receipt, -200),
      modelNumber: model,
      serialNumber: `SN${(9100000 + i * 7919).toString()}`,
      serviceCentreComment: pick(["Panel replaced once", "Mainboard issue", "No fault found", "Part on order"], i),
      prevHearingDates: closed ? prev : prev,
      advocateName: isCourt ? pick(ADVOCATES, i) : null,
      contactNumber: `98${(10000000 + i * 1234567).toString().slice(0, 8)}`,
      courierAgency: i % 2 === 0 ? pick(["Blue Dart", "DTDC", "India Post"], i) : null,
      courierTrackingNumber: i % 2 === 0 ? `TRK${700000 + i * 311}` : null,
      reminderDays: i === 3 ? [7, 1] : null,
      isDemo: true,
    };
  });
}
