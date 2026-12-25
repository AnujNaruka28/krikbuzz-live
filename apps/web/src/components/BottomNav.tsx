"use client";

import { usePathname } from "next/navigation";
import { Home, Target, MessageSquare, HelpCircle, Trophy } from "lucide-react";
import { Dock } from "@/components/ui/dock-two";

const navItems = [
  { href: "/", label: "Live", icon: Home },
  { href: "/predictions", label: "Predict", icon: Target },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/ask", label: "Ask", icon: HelpCircle },
  { href: "/leaderboard", label: "Board", icon: Trophy },
];

export function BottomNav() {
  const pathname = usePathname();

  const dockItems = navItems.map((item) => ({
    href: item.href,
    icon: item.icon,
    label: item.label,
    isActive:
      item.href === "/"
        ? pathname === "/" || pathname.startsWith("/match/")
        : pathname.startsWith(item.href),
  }));

  return <Dock items={dockItems} />;
}
