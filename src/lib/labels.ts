import type { CaseRecord } from "./fields";

/** How a case is named across the app: Case No, else SR, else customer. */
export function caseLabelOf(c: Pick<CaseRecord, "caseNo" | "sr" | "customerName">): string {
  if (c.caseNo) return c.caseNo;
  if (c.sr != null) return `SR ${c.sr}`;
  return c.customerName ?? "Untitled case";
}

/** "Rajesh Chowdary (ZSM), Dinesh K (RSM)", or just whichever one is filled in. Null if neither is. */
export function handledBy(zsm: string | null | undefined, rsm: string | null | undefined): string | null {
  const parts = [zsm?.trim() ? `${zsm.trim()} (ZSM)` : null, rsm?.trim() ? `${rsm.trim()} (RSM)` : null].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}
