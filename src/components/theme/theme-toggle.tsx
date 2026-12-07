"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme/theme-provider";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
      className={cn(
        "group relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border border-border bg-muted p-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className
      )}
    >
      <span
        aria-hidden="true"
        data-theme-thumb=""
        className="absolute left-1 top-1 h-6 w-6 rounded-full bg-primary shadow-sm ring-1 ring-black/5 transition-transform duration-300 ease-out dark:translate-x-6 dark:ring-white/10"
      />
      <Sun
        aria-hidden="true"
        className="absolute left-[7px] h-3.5 w-3.5 text-amber-400 transition-colors dark:text-muted-foreground/50"
      />
      <Moon
        aria-hidden="true"
        className="absolute right-[7px] h-3.5 w-3.5 text-muted-foreground/50 transition-colors dark:text-primary-foreground"
      />
    </button>
  );
}
