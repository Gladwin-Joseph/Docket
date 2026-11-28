import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { CaseForm } from "@/components/app/case-form";
import { PageHeader } from "@/components/app/shell";

export const metadata: Metadata = { title: "Add case" };

export default function NewCasePage() {
  return (
    <>
      <Link href="/cases" className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4" /> Cases
      </Link>
      <PageHeader
        title="Add a case"
        description="Same fields as your Excel register, grouped into sections. Only fill in what you have today."
      />
      <CaseForm />
    </>
  );
}
