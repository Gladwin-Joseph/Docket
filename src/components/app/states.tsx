import Link from "next/link";
import { FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NotFoundState({ message = "This case doesn't exist. It may have been deleted." }: { message?: string }) {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <FolderOpen className="mx-auto mb-4 size-8 text-ink-3" />
      <p className="text-lg font-semibold">Case not found</p>
      <p className="mt-1 text-sm text-ink-2">{message}</p>
      <Button asChild variant="primary" className="mt-6">
        <Link href="/cases">Back to cases</Link>
      </Button>
    </div>
  );
}
