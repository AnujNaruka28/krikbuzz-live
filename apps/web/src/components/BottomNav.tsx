"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/predictions", label: "Predictions", icon: "🎯" },
  { href: "/chat", label: "Chat", icon: "💬" },
  { href: "/ask", label: "Ask Match", icon: "❓" },
  { href: "/leaderboard", label: "Leaderboard", icon: "🏆" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 border-t border-zinc-800 bg-zinc-900 px-2 py-2 sm:hidden">
      <ul className="flex justify-around">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex flex-col items-center px-3 py-1 text-xs ${
                  isActive ? "text-emerald-400" : "text-zinc-400"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
