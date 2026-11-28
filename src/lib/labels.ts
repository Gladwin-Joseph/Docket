import type { CaseRecord } from "./fields";

/** How a case is named across the app: Case No, else SR, else customer. */
export function caseLabelOf(c: Pick<CaseRecord, "caseNo" | "sr" | "customerName">): string {
  if (c.caseNo) return c.caseNo;
  if (c.sr != null) return `SR ${c.sr}`;
  return c.customerName ?? "Untitled case";
}
