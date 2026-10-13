"use client";

import { Headset, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./cn";
import { ThemeToggle } from "./theme-toggle";
import { Toaster } from "./toast";

const NAV = [
  { href: "/applicants", label: "Applicants", icon: Users },
  { href: "/calling", label: "Calling", icon: Headset },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen">
      <aside
        className="sticky top-0 flex h-screen shrink-0 flex-col border-r border-line bg-sidebar p-2"
        style={{ width: "var(--sidebar-width)" }}
      >
        <div className="px-2 py-2 text-sm font-semibold">Home Care</div>
        <nav aria-label="Main" className="mt-2 grid gap-0.5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`) || (href === "/applicants" && pathname.startsWith("/candidates"));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-sm transition-colors duration-100",
                  active ? "bg-hover font-medium text-fg" : "text-muted hover:bg-hover hover:text-fg",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto px-1 py-2">
          <ThemeToggle />
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1 px-8 py-8">
        <div className="mx-auto" style={{ maxWidth: "var(--content-width)" }}>{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
