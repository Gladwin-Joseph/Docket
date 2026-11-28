export type ReminderStatus = "due" | "upcoming" | "snoozed" | "dismissed";

export interface ReminderItem {
  key: string;
  kind: "reminder" | "overdue";
  caseId: number;
  caseLabel: string;
  customerName: string | null;
  court: string | null;
  caseStatus: string | null;
  hearingDate: string;
  daysBefore: number; // -1 for "hearing date passed, needs update"
  remindOn: string;
  status: ReminderStatus;
  read: boolean;
  snoozedUntil: string | null;
  isCustom: boolean;
}
