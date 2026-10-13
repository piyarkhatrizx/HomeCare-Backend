"use client";

import { useEffect, useState } from "react";
import { THEME_KEY } from "@/lib/theme";

/** Light/dark toggle. System setting is the default until the first click; the choice is remembered. */
export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // Private mode: the toggle still works for this page view.
    }
    setDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      className="rounded-[var(--radius-md)] px-2 py-1 text-sm text-muted transition-colors hover:bg-hover hover:text-fg"
    >
      {dark === null ? "Theme" : dark ? "Light" : "Dark"}
    </button>
  );
}
