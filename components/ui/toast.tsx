"use client";

import { Toaster as Sonner, toast } from "sonner";

export { toast };

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      toastOptions={{
        style: { background: "var(--bg)", color: "var(--text)", border: "1px solid var(--border)", boxShadow: "var(--shadow-pop)", fontSize: 14 },
      }}
    />
  );
}
