"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { Bell, CalendarDays, FolderOpen, LayoutDashboard, LogOut, Menu, Plus, Search, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConfirmProvider } from "@/components/ui/confirm";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { ThemeToggle } from "./theme-toggle";
import { ReminderBell } from "./bell";
import { CommandPaletteProvider, usePalette } from "./command-palette";
import { useReminders } from "@/lib/client/api";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/cases", label: "Cases", icon: FolderOpen },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/reminders", label: "Reminders", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 28 24" className="h-6 w-7" aria-hidden>
        <path
          d="M2 6.5A2.5 2.5 0 0 1 4.5 4h6.2l2.3 2.6h10.5A2.5 2.5 0 0 1 26 9.1V19.5A2.5 2.5 0 0 1 23.5 22h-19A2.5 2.5 0 0 1 2 19.5z"
          fill="var(--manila)"
        />
        <path d="M2 10h24v9.5a2.5 2.5 0 0 1-2.5 2.5h-19A2.5 2.5 0 0 1 2 19.5z" fill="var(--ink)" />
        <path d="M7 15.5h8M7 18.5h5" stroke="var(--canvas)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="text-[17px] font-bold tracking-tight">Docket</span>
    </span>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data } = useReminders();
  const dueCount = (data?.reminders ?? []).filter((r) => r.status === "due" && !r.read).length;
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors",
              active ? "bg-surface text-ink shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:bg-surface-3/70 hover:text-ink",
            )}
          >
            {active && <span className="absolute -left-3 top-2 bottom-2 w-1.5 rounded-r-md bg-manila" aria-hidden />}
            <Icon className={cn("size-[18px]", active ? "text-ink" : "text-ink-3 group-hover:text-ink-2")} />
            {label}
            {href === "/reminders" && dueCount > 0 && (
              <span className="ml-auto rounded-full bg-critical-soft px-2 py-0.5 text-xs font-semibold text-critical tabular">
                {dueCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 px-5 py-5 lg:flex">
      <Link href="/" className="px-1">
        <Logo />
      </Link>
      <Button asChild variant="primary" className="w-full justify-start">
        <Link href="/cases/new">
          <Plus /> Add case
        </Link>
      </Button>
      <NavLinks />
      <div className="mt-auto rounded-xl border border-dashed border-line-2 p-3 text-xs leading-relaxed text-ink-3">
        Press <kbd className="rounded border border-line-2 bg-surface px-1 font-sans text-[11px] text-ink-2">Ctrl</kbd>{" "}
        <kbd className="rounded border border-line-2 bg-surface px-1 font-sans text-[11px] text-ink-2">K</kbd> to find any case.
      </div>
    </aside>
  );
}

function MobileNav() {
  const [open, setOpen] = React.useState(false);
  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
          <Menu />
        </Button>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-[#0b1015]/40" />
        <D.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-6 bg-canvas px-5 py-5 shadow-overlay data-[state=open]:animate-in">
          <D.Title className="sr-only">Menu</D.Title>
          <Logo />
          <Button asChild variant="primary" className="w-full justify-start">
            <Link href="/cases/new" onClick={() => setOpen(false)}>
              <Plus /> Add case
            </Link>
          </Button>
          <NavLinks onNavigate={() => setOpen(false)} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Header() {
  const palette = usePalette();
  const router = useRouter();
  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    try {
      sessionStorage.removeItem("docket-nudged");
    } catch {}
    router.replace("/login");
    router.refresh();
  }
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <MobileNav />
      <span className="lg:hidden">
        <Logo />
      </span>
      <button
        onClick={palette.open}
        className="ml-auto hidden h-9 w-full max-w-sm items-center gap-2.5 rounded-xl border border-line-2 bg-surface px-3 text-sm text-ink-3 transition-colors hover:border-ink-3 sm:flex lg:ml-0"
      >
        <Search className="size-4" />
        Search cases
        <span className="ml-auto flex gap-1 text-[11px]">
          <kbd className="rounded border border-line px-1">Ctrl</kbd>
          <kbd className="rounded border border-line px-1">K</kbd>
        </span>
      </button>
      <div className="ml-auto flex items-center gap-1 sm:ml-auto">
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={palette.open} aria-label="Search cases">
          <Search />
        </Button>
        <ThemeToggle />
        <ReminderBell />
        <Dropdown>
          <DropdownTrigger asChild>
            <button
              className="ml-1 flex size-9 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-canvas"
              aria-label="Account"
            >
              AD
            </button>
          </DropdownTrigger>
          <DropdownContent>
            <DropdownLabel>
              Signed in as <span className="font-semibold text-ink">admin</span>
            </DropdownLabel>
            <DropdownSeparator />
            <DropdownItem onSelect={() => router.push("/settings")}>
              <Settings /> Settings
            </DropdownItem>
            <DropdownItem onSelect={signOut}>
              <LogOut /> Sign out
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <ConfirmProvider>
        <CommandPaletteProvider>
          <div className="flex min-h-screen">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <Header />
              <main className="flex-1 px-4 pb-16 pt-2 sm:px-6 lg:px-8">{children}</main>
            </div>
          </div>
        </CommandPaletteProvider>
      </ConfirmProvider>
    </TooltipProvider>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <section className={cn("rounded-2xl border border-line bg-surface", className)} {...props} />;
}
