"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X, LogIn, LogOut, UserPlus, Shield, Radio } from "lucide-react";
import {
  clearSession,
  getStoredUser,
  getToken,
  onSessionChange,
  type SessionUser,
} from "@/lib/api";

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage = pathname === "/auth";
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      setUser(getToken() ? getStoredUser<SessionUser>() : null);
    };
    sync();
    return onSessionChange(sync);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEsc);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  function handleLogout() {
    clearSession();
    setMenuOpen(false);
    router.refresh();
  }

  return (
    <header className="flex items-center justify-between gap-3">
      <Link
        href="/"
        className="flex items-center gap-2.5 rounded-lg py-1 pr-2 transition-colors hover:text-white"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
          <Radio className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-lg font-bold tracking-tight text-slate-100">
          Krikbuzz Live
        </span>
      </Link>

      {!isAuthPage && (
        <div className="flex items-center gap-2">
          {user ? (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200">
              <span className="max-w-[120px] truncate font-medium">{user.name}</span>
              {user.role === "admin" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                  <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                  admin
                </span>
              )}
            </div>
          ) : (
            <Link
              href="/auth"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Sign in
            </Link>
          )}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Close account menu" : "Open account menu"}
              aria-expanded={menuOpen}
              className="rounded-lg p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-xl shadow-black/40"
              >
                {user ? (
                  <>
                    <div className="mb-1.5 border-b border-slate-800 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-slate-100">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-slate-400">{user.email}</p>
                      <span className="mt-1 inline-block rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium uppercase text-emerald-400">
                        {user.role}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sign out
                    </button>
                  </>
                ) : (
                  <div className="space-y-1">
                    <Link
                      href="/auth"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800"
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      Sign in
                    </Link>
                    <Link
                      href="/auth?mode=signup"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      Create account
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
