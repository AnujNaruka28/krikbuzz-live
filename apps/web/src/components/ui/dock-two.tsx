import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DockItem {
  href: string;
  icon: LucideIcon;
  label: string;
  isActive?: boolean;
}

interface DockProps {
  className?: string;
  items: DockItem[];
}

export function Dock({ items, className }: DockProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className={cn(
        "fixed bottom-3 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2",
        className
      )}
    >
      <div className="flex items-center justify-around gap-1 rounded-2xl border border-slate-700/80 bg-slate-900/95 p-1.5 backdrop-blur-md shadow-lg shadow-black/40">
        {items.map(({ href, icon: Icon, label, isActive }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors",
              isActive
                ? "text-emerald-400"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            )}
          >
            {isActive && (
              <motion.span
                layoutId="navActivePill"
                className="absolute inset-0 rounded-xl border border-emerald-500/25 bg-emerald-500/12"
                transition={{ type: "spring", stiffness: 450, damping: 32 }}
              />
            )}
            <Icon className="relative h-4 w-4" aria-hidden="true" />
            <span className="relative leading-none">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
