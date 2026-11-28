"use client";
import useSWR, { mutate as globalMutate } from "swr";
import type { CaseRecord } from "@/lib/fields";
import type { ReminderItem } from "@/lib/reminders-types";
import type { DashboardData } from "@/lib/server/dashboard";
import type { AppSettings } from "@/lib/server/cases";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

async function parse(res: Response) {
  if (res.status === 401 && typeof window !== "undefined") {
    // Full reload on purpose: the session is gone, so start clean at the login page.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login?next=" + encodeURIComponent(window.location.pathname);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status, data.fields);
  return data;
}

export const fetcher = (url: string) => fetch(url, { cache: "no-store" }).then(parse);

export async function api<T = unknown>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parse(res);
}

/** Refresh everything that depends on case data. */
export function refreshAll() {
  return globalMutate((key) => typeof key === "string" && key.startsWith("/api/"), undefined, { revalidate: true });
}

export interface ActivityRow {
  id: number;
  caseId: number | null;
  caseLabel: string | null;
  action: string;
  detail: string | null;
  at: string;
}

export function useCases() {
  return useSWR<{ cases: CaseRecord[] }>("/api/cases", fetcher);
}

export function useCase(id: number | null) {
  return useSWR<{ case: CaseRecord; activity: ActivityRow[]; reminders: ReminderItem[] }>(
    id ? `/api/cases/${id}` : null,
    fetcher,
  );
}

export function useReminders() {
  return useSWR<{ reminders: ReminderItem[] }>("/api/reminders", fetcher, { refreshInterval: 60_000 });
}

export function useDashboard() {
  return useSWR<DashboardData>("/api/dashboard", fetcher);
}

export interface Meta {
  settings: AppSettings;
  nextSr: number;
  suggestions: Record<string, string[]>;
}

export function useMeta() {
  return useSWR<Meta>("/api/meta", fetcher);
}

export async function downloadExport(ids?: number[], fileName?: string) {
  const res = await fetch("/api/export", {
    method: ids ? "POST" : "GET",
    headers: ids ? { "Content-Type": "application/json" } : undefined,
    body: ids ? JSON.stringify({ ids }) : undefined,
  });
  if (!res.ok) await parse(res);
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "cases.xlsx";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName ?? name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
