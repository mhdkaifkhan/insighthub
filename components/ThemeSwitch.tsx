"use client";
import { SunMoon } from "lucide-react";
export function ThemeSwitch() {
  return (
    <button
      type="button"
      className="iconbtn"
      aria-label="Switch color theme"
      title="Switch color theme"
      onClick={() => {
        const root = document.documentElement;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        try {
          localStorage.setItem("ih.theme", next);
        } catch {
          /* Private browsing can restrict persistence. */
        }
      }}
    >
      <SunMoon size={17} />
    </button>
  );
}
