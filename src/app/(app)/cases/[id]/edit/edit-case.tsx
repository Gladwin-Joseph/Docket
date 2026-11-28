"use client";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { CaseForm } from "@/components/app/case-form";
import { PageHeader } from "@/components/app/shell";
import { useCase } from "@/lib/client/api";
import { NotFoundState } from "@/components/app/states";

export function EditCase({ id }: { id: number }) {
  const { data, error, isLoading } = useCase(id);
  if (error) return <NotFoundState message={error.message} />;
  if (isLoading || !data) return <div className="h-96 animate-pulse rounded-2xl bg-surface-3/60" />;
  const c = data.case;
  return (
    <>
      <Link
        href={`/cases/${id}`}
        className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink"
      >
        <ChevronLeft className="size-4" /> {c.caseNo ?? c.customerName ?? "Case"}
      </Link>
      <PageHeader
        title={`Edit ${c.caseNo ?? (c.sr != null ? `SR ${c.sr}` : "case")}`}
        description={c.customerName ?? undefined}
      />
      <CaseForm initial={c} />
    </>
  );
}
