import type { NewCaseRow } from "./schema";

/** The two rows from your Test.xlsx, loaded on first start. */
export const SEED_CASES: Omit<NewCaseRow, "createdAt" | "updatedAt">[] = [
  {
    sr: 2,
    caseStatus: "CLOSED",
    zsmName: "Rajesh Chowdary",
    rsmName: "Dinesh K",
    state: "TG",
    dateOfReceipt: "2021-06-16",
    year: 2022,
    noticeType: "Court Notice",
    noticeType2: "Court Notice",
    caseNo: "CC/169/2021",
    consumerCourtNameArea: "CDRC - R.R.DIST",
    nextHearingDate: "2022-07-13",
    customerName: "Suri Mahesh Reddy",
    oppositeParties: "TCL India Business Center, Bng & Amazon India, Bng",
    zsmRemark: "Unit Replaced",
    finalStatusRemarks:
      "Both not present. As a last chance time extended for evidence affidavit and marking documents of Opposite party No.2 on costs of Rs.1000 to the complainant call on 13/07/2022",
    prevHearingDates: ["2021-04-23", "2021-06-16", "2021-08-04", "2021-10-05", "2021-12-28", "2022-03-07", "2022-05-18"],
  },
  {
    sr: 319,
    caseStatus: "PENDING",
    zsmName: "Vishal Gulati",
    rsmName: "Rajeev Ranjan",
    state: "HP",
    mailSubject: "RE: **IMPORTANT**_   Advocate notice from Mr. Sarabjit Khurmi",
    dateOfReceipt: "2026-11-16",
    mailRecdSendDate: "2026-11-17",
    year: 2026,
    noticeType: "Legal Notice",
    customerName: "SARBJIT KHURMI",
    oppositeParties: "TTE/ASC/RIL",
    prevHearingDates: [],
  },
];
