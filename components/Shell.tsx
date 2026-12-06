"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MapPinned,
  ShieldCheck,
  Menu,
  X,
  LogIn,
  Bell,
  History,
} from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type NavLink = {
  href: string;
  label: string;
  Icon: typeof MapPinned;
};

export function Shell({
  children,
}: {
  children: React.ReactNode;
}) {
  const path = usePathname();

  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [isAuthority, setIsAuthority] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const db = supabase;
    if (!db) return;

    // Unread notifications ki ginti
    const loadUnread = async (userId?: string) => {
      if (!userId) {
        setUnread(0);
        return;
      }

      const { count } = await db
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("read", false);

      setUnread(count ?? 0);
    };

    // Logged-in user ka role check
    const checkUser = async () => {
      const {
        data: { session },
      } = await db.auth.getSession();

      const user = session?.user;

      setSignedIn(Boolean(session));

      if (!user) {
        setIsAuthority(false);
        setUnread(0);
        return;
      }

      // public.users se role check
      const { data: profile, error } = await db
        .from("users")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Role check failed:", error);
        setIsAuthority(false);
      } else {
        setIsAuthority(profile?.role === "admin");
      }

      loadUnread(user.id);
    };

    checkUser();

    const {
      data: listener,
    } = db.auth.onAuthStateChange(async (_event, session) => {
      const user = session?.user;

      setSignedIn(Boolean(session));

      if (!user) {
        setIsAuthority(false);
        setUnread(0);
        return;
      }

      // Auth change ke baad bhi role check
      const { data: profile, error } = await db
        .from("users")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Role check failed:", error);
        setIsAuthority(false);
      } else {
        setIsAuthority(profile?.role === "admin");
      }

      loadUnread(user.id);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Page badalne par unread notifications dobara check
  useEffect(() => {
    const db = supabase;
    if (!db) return;

    db.auth.getSession().then(async ({ data }) => {
      const userId = data.session?.user.id;

      if (!userId) {
        setUnread(0);
        return;
      }

      const { count } = await db
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("read", false);

      setUnread(count ?? 0);
    });
  }, [path]);

  const links: NavLink[] = [
    {
      href: "/dashboard",
      label: "Live Map",
      Icon: MapPinned,
    },
    {
      href: "/report",
      label: "Report Waste",
      Icon: ShieldCheck,
    },
    {
      href: "/notifications",
      label: "Notifications",
      Icon: Bell,
    },
    {
      href: "/work-history",
      label: "Work History",
      Icon: History,
    },
  ];

  // Admin/Authority ko Authority Panel par bhejo
  // Citizen ko normal Account page par
  const accountHref = signedIn
    ? isAuthority
      ? "/admin"
      : "/account"
    : "/login";
  return (
    <>
      {/* HEADER */}
      <header className="fixed top-0 z-50 w-full border-b border-gold/20 bg-ivory/85 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10">

          {/* LOGO */}
          <Link
            href="/"
            className="flex items-center gap-3"
            onClick={() => setOpen(false)}
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-navy text-lg text-gold">
              ✦
            </span>

            <span className="serif text-xl font-semibold tracking-wide">
              Safai<span className="text-gold">Setu</span>
            </span>
          </Link>

          {/* NAVIGATION */}
          <nav
            className={`${
              open ? "flex" : "hidden"
            } absolute left-0 top-20 w-full flex-col gap-5 border-b border-gold/20 bg-ivory p-6 md:static md:flex md:w-auto md:flex-row md:border-0 md:bg-transparent md:p-0`}
          >
            {links.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-2 text-sm ${
                  path === href
                    ? "font-semibold text-gold"
                    : "text-navy/65 hover:text-navy"
                }`}
              >
                <Icon size={16} />
                {label}

                {/* Unread badge sirf Notifications link par */}
                {href === "/notifications" && unread > 0 && (
                  <span className="rounded-full bg-red-700 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-ivory">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            ))}

            {/* REPORT BUTTON */}
            <Link
              href="/report"
              onClick={() => setOpen(false)}
              className="rounded-full bg-navy px-5 py-3 text-center text-xs font-semibold uppercase tracking-[.16em] text-ivory shadow-luxury"
            >
              Report an issue
            </Link>

            {/* ACCOUNT / SIGN IN */}
            <Link
              href={accountHref}
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-2 rounded-full border border-gold/40 px-5 py-3 text-center text-xs font-semibold uppercase tracking-[.16em] text-navy"
            >
              <LogIn size={15} />
              {signedIn ? "Account" : "Sign in"}
            </Link>
          </nav>

          {/* MOBILE MENU */}
          <button
            className="md:hidden"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>

      {/* PAGE */}
      <main className="min-h-screen pt-20">
        {children}
      </main>

      {/* FOOTER */}
      <footer className="border-t border-gold/20 py-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-6 text-xs text-navy/50 md:flex-row md:px-10">
          <span>
            © 2026 SafaiSetu Civic Network
          </span>

          <span>
            Built for cleaner, stronger villages.
          </span>
        </div>
      </footer>
    </>
  );
}