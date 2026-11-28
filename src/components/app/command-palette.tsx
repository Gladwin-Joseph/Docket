"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Dialog as D } from "radix-ui";
import { CalendarDays, FolderOpen, LayoutDashboard, Plus, Search, Settings, Bell } from "lucide-react";
import { useCases } from "@/lib/client/api";
import { fmtDate } from "@/lib/dates";
import { StatusPill } from "./status";

const PaletteCtx = React.createContext<{ open: () => void }>({ open: () => {} });
export const usePalette = () => React.useContext(PaletteCtx);

export function CommandPaletteProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { data } = useCases();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const item =
    "flex cursor-default items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink data-[selected=true]:bg-surface-3 [&_svg]:size-4 [&_svg]:text-ink-3";

  return (
    <PaletteCtx.Provider value={{ open: () => setOpen(true) }}>
      {children}
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-[#0b1015]/40 backdrop-blur-[2px]" />
          <D.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl bg-surface shadow-overlay data-[state=open]:animate-in">
            <D.Title className="sr-only">Search cases</D.Title>
            <Command loop className="flex flex-col">
              <div className="flex items-center gap-3 border-b border-line px-4">
                <Search className="size-4 text-ink-3" />
                <Command.Input
                  autoFocus
                  placeholder="Search by case no, customer, SR, court or advocate"
                  className="h-13 w-full bg-transparent py-4 text-[15px] outline-none"
                />
              </div>
              <Command.List className="scrollbar-thin max-h-[60vh] overflow-y-auto p-2">
                <Command.Empty className="px-3 py-6 text-center text-sm text-ink-3">No cases match that search.</Command.Empty>
                <Command.Group
                  heading="Go to"
                  className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-ink-3"
                >
                  <Command.Item className={item} onSelect={() => go("/cases/new")}>
                    <Plus /> Add a case
                  </Command.Item>
                  <Command.Item className={item} onSelect={() => go("/")}>
                    <LayoutDashboard /> Dashboard
                  </Command.Item>
                  <Command.Item className={item} onSelect={() => go("/cases")}>
                    <FolderOpen /> All cases
                  </Command.Item>
                  <Command.Item className={item} onSelect={() => go("/calendar")}>
                    <CalendarDays /> Calendar
                  </Command.Item>
                  <Command.Item className={item} onSelect={() => go("/reminders")}>
                    <Bell /> Reminders
                  </Command.Item>
                  <Command.Item className={item} onSelect={() => go("/settings")}>
                    <Settings /> Settings
                  </Command.Item>
                </Command.Group>
                {data?.cases?.length ? (
                  <Command.Group
                    heading="Cases"
                    className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-ink-3"
                  >
                    {data.cases.map((c) => (
                      <Command.Item
                        key={c.id}
                        value={`${c.id} ${c.caseNo ?? ""} ${c.customerName ?? ""} SR${c.sr ?? ""} ${c.consumerCourtNameArea ?? ""} ${c.advocateName ?? ""} ${c.zsmName ?? ""}`}
                        className={item}
                        onSelect={() => go(`/cases/${c.id}`)}
                      >
                        <FolderOpen />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">
                            {c.caseNo || (c.sr != null ? `SR ${c.sr}` : "No case no")}
                            <span className="font-normal text-ink-2">{c.customerName ? `, ${c.customerName}` : ""}</span>
                          </div>
                          <div className="truncate text-xs text-ink-3">
                            {c.nextHearingDate ? `Next hearing ${fmtDate(c.nextHearingDate)}` : "No hearing date"}
                            {c.consumerCourtNameArea ? ` at ${c.consumerCourtNameArea}` : ""}
                          </div>
                        </div>
                        <StatusPill status={c.caseStatus} />
                      </Command.Item>
                    ))}
                  </Command.Group>
                ) : null}
              </Command.List>
            </Command>
          </D.Content>
        </D.Portal>
      </D.Root>
    </PaletteCtx.Provider>
  );
}
