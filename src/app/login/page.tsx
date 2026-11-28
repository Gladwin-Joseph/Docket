import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { Logo } from "@/components/app/shell";

export const metadata: Metadata = { title: "Sign in" };

// Read the .env login at request time, so the demo hint hides once you change the password.
export const dynamic = "force-dynamic";

const TABS = [
  { label: "Notices", offset: "ml-0" },
  { label: "Hearings", offset: "ml-24" },
  { label: "Closed", offset: "ml-48" },
];

export default function LoginPage() {
  const defaultLogin = !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === "admin123";
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-[32px] font-semibold leading-[1.1] tracking-[-0.025em]">Sign in to your case register</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            Track consumer court notices, hearing dates and reminders in one place.
          </p>
          <LoginForm showDemoHint={defaultLogin} />
        </div>
        <p className="text-xs text-ink-3">Data is stored on this computer in data/docket.db.</p>
      </div>

      <div className="relative hidden overflow-hidden bg-ink lg:block" aria-hidden>
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(var(--canvas)_1px,transparent_1px)] [background-size:100%_44px]" />
        <div className="relative flex h-full flex-col justify-center px-16">
          <div className="max-w-md">
            {TABS.map((t, i) => (
              <div key={t.label} className="relative" style={{ marginTop: i === 0 ? 0 : -150 }}>
                <div
                  className={`${t.offset} inline-flex h-9 items-center rounded-t-xl bg-manila px-5 text-sm font-semibold text-[#2a1d00]`}
                  style={{ filter: `brightness(${1 - i * 0.08})` }}
                >
                  {t.label}
                </div>
                <div
                  className="h-56 rounded-2xl rounded-tl-none bg-[#efe6cf] p-6 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]"
                  style={{ filter: `brightness(${1 - i * 0.06})` }}
                >
                  {i === TABS.length - 1 && (
                    <div className="space-y-4">
                      {[72, 54, 64, 40].map((w, j) => (
                        <div key={j} className="flex items-center gap-4">
                          <span className="h-8 w-8 rounded-lg bg-[#141c24]/10" />
                          <span className="h-2.5 rounded-full bg-[#141c24]/20" style={{ width: `${w}%` }} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-14 max-w-md text-[22px] font-medium leading-snug tracking-[-0.015em] text-canvas">
            Every notice, hearing date and remark from your sheet, with a reminder before each date in court.
          </p>
        </div>
      </div>
    </div>
  );
}
