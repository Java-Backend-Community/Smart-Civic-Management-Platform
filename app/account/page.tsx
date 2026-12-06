"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  LogOut,
  MapPin,
  Image as ImageIcon,
  Loader2,
  User,
  Mail,
  ShieldCheck,
  FileText,
  CheckCircle2,
  CircleDot,
  Settings,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type Complaint = {
  id: string;
  waste_type: string;
  status: string;
  created_at: string;
  location_lat: number | null;
  location_lng: number | null;
  photo_path: string | null;
  resolution_photo_path: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
};

type EvidenceUrls = {
  before?: string;
  after?: string;
};

export default function AccountPage() {
  const [rows, setRows] = useState<Complaint[]>([]);
  const [urls, setUrls] = useState<Record<string, EvidenceUrls>>({});
  const [email, setEmail] = useState("");
  const [userName, setUserName] = useState("Citizen");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!supabase) {
        setError("Supabase is not connected.");
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Please login to view your account.");
        setLoading(false);
        return;
      }

      if (active) {
        setEmail(user.email || "");

        const metadataName =
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.user_metadata?.username;

        if (metadataName) {
          setUserName(metadataName);
        }
      }

      const { data, error: loadError } = await supabase
        .from("complaints")
        .select(
          "id,waste_type,status,created_at,location_lat,location_lng,photo_path,resolution_photo_path,resolved_at,resolution_notes"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (loadError) {
        if (active) {
          setError(loadError.message);
          setLoading(false);
        }
        return;
      }

      const items = (data || []) as Complaint[];

      if (active) {
        setRows(items);
      }

      /*
       * Get signed URLs for private complaint evidence.
       *
       * The existing /api/evidence endpoint is kept here
       * so your current Before/After functionality remains intact.
       */
      const results = await Promise.all(
        items.map(async (row) => {
          try {
            const response = await fetch(
              `/api/evidence?complaintId=${row.id}`
            );

            if (!response.ok) {
              return null;
            }

            const result = await response.json();

            return {
              row,
              urls: result.urls as Record<string, string>,
            };
          } catch (error) {
            console.error(
              `Evidence load failed for complaint ${row.id}:`,
              error
            );

            return null;
          }
        })
      );

      if (active) {
        const map: Record<string, EvidenceUrls> = {};

        results.forEach((item) => {
          if (!item) return;

          const row = item.row;

          map[row.id] = {
            before: row.photo_path
              ? item.urls[row.photo_path]
              : undefined,

            after: row.resolution_photo_path
              ? item.urls[row.resolution_photo_path]
              : undefined,
          };
        });

        setUrls(map);
        setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  const signOut = async () => {
    await supabase?.auth.signOut();
    window.location.href = "/";
  };

  const totalReports = rows.length;

  const pendingReports = rows.filter(
    (row) => row.status === "pending"
  ).length;

  const inProgressReports = rows.filter(
    (row) =>
      row.status === "in_progress" ||
      row.status === "assigned" ||
      row.status === "verified"
  ).length;

  const resolvedReports = rows.filter(
    (row) => row.status === "resolved"
  ).length;

  return (
    <div className="mx-auto max-w-6xl px-6 py-14 lg:px-10">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">
            Citizen account
          </p>

          <h1 className="mt-4 text-5xl md:text-6xl">
            Your civic journey.
          </h1>

          <p className="mt-4 max-w-2xl text-navy/55">
            Manage your profile and track every civic report you have
            submitted.
          </p>
        </div>

        <button
          onClick={signOut}
          className="flex items-center gap-2 self-start rounded-full border border-gold/40 px-5 py-3 text-xs font-semibold uppercase tracking-widest transition hover:bg-gold/10"
        >
          <LogOut size={15} />
          Sign out
        </button>
      </div>

      {/* PROFILE CARD */}
      <section className="glass mt-10 rounded-3xl p-6 shadow-luxury md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            {/* AVATAR */}
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-navy text-gold shadow-lg">
              <User size={34} />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-3xl">
                  {userName}
                </h2>

                <span className="flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                  <ShieldCheck size={13} />
                  Citizen
                </span>
              </div>

              <p className="mt-2 flex items-center gap-2 text-sm text-navy/55">
                <Mail size={15} />
                {email || "Email unavailable"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-gold/15 bg-ivory/70 px-5 py-4">
            <p className="text-xs uppercase tracking-widest text-navy/40">
              Account status
            </p>

            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-green-700">
              <CheckCircle2 size={16} />
              Active
            </p>
          </div>
        </div>

        {/* PROFILE INFORMATION */}
        <div className="mt-8 border-t border-gold/15 pt-7">
          <div className="flex items-center gap-2">
            <Settings size={17} className="text-gold" />

            <h3 className="text-xl">
              Profile information
            </h3>
          </div>

          <p className="mt-2 text-sm text-navy/50">
            Your authenticated account information.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-gold/15 bg-white/50 p-4">
              <p className="text-xs uppercase tracking-widest text-navy/40">
                Name
              </p>

              <p className="mt-2 text-sm font-semibold">
                {userName}
              </p>
            </div>

            <div className="rounded-2xl border border-gold/15 bg-white/50 p-4">
              <p className="text-xs uppercase tracking-widest text-navy/40">
                Email
              </p>

              <p className="mt-2 break-all text-sm font-semibold">
                {email || "Not available"}
              </p>
            </div>

            <div className="rounded-2xl border border-gold/15 bg-white/50 p-4">
              <p className="text-xs uppercase tracking-widest text-navy/40">
                Role
              </p>

              <p className="mt-2 text-sm font-semibold">
                Citizen
              </p>
            </div>

            <div className="rounded-2xl border border-gold/15 bg-white/50 p-4">
              <p className="text-xs uppercase tracking-widest text-navy/40">
                Account
              </p>

              <p className="mt-2 text-sm font-semibold text-green-700">
                Verified / Active
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVITY STATS */}
      <section className="mt-8">
        <h2 className="text-3xl">
          My activity
        </h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* TOTAL */}
          <div className="glass rounded-2xl p-5 shadow-luxury">
            <div className="flex items-center justify-between">
              <FileText size={20} className="text-gold" />

              <span className="text-3xl font-semibold">
                {totalReports}
              </span>
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-navy/50">
              Total reports
            </p>
          </div>

          {/* PENDING */}
          <div className="glass rounded-2xl p-5 shadow-luxury">
            <div className="flex items-center justify-between">
              <CircleDot size={20} className="text-red-600" />

              <span className="text-3xl font-semibold">
                {pendingReports}
              </span>
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-navy/50">
              Pending
            </p>
          </div>

          {/* IN PROGRESS */}
          <div className="glass rounded-2xl p-5 shadow-luxury">
            <div className="flex items-center justify-between">
              <Loader2 size={20} className="text-gold" />

              <span className="text-3xl font-semibold">
                {inProgressReports}
              </span>
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-navy/50">
              In progress
            </p>
          </div>

          {/* RESOLVED */}
          <div className="glass rounded-2xl p-5 shadow-luxury">
            <div className="flex items-center justify-between">
              <CheckCircle2 size={20} className="text-green-700" />

              <span className="text-3xl font-semibold">
                {resolvedReports}
              </span>
            </div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-navy/50">
              Resolved
            </p>
          </div>
        </div>
      </section>

      {/* REPORT HISTORY HEADER */}
      <div className="mt-12 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl">
            Report history
          </h2>

          <p className="mt-2 text-sm text-navy/50">
            Your submitted civic issues and their evidence.
          </p>
        </div>

        <Link
          href="/report"
          className="flex items-center gap-2 text-sm font-semibold text-gold"
        >
          New report
          <ArrowUpRight size={16} />
        </Link>
      </div>

      {/* ERROR */}
      {error && (
        <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* LOADING */}
      {loading ? (
        <div className="mt-6 grid gap-4">
          {[1, 2, 3].map((x) => (
            <div
              key={x}
              className="h-40 animate-pulse rounded-2xl bg-navy/5"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        /* EMPTY */
        <div className="glass mt-6 rounded-2xl p-10 text-center shadow-luxury">
          <p className="serif text-3xl">
            No reports yet.
          </p>

          <p className="mt-3 text-sm text-navy/55">
            Your first report can help make a visible difference.
          </p>

          <Link
            href="/report"
            className="mt-6 inline-block rounded-full bg-navy px-6 py-3 text-sm text-ivory"
          >
            Report an issue
          </Link>
        </div>
      ) : (
        /* REPORT LIST */
        <div className="mt-6 space-y-5">
          {rows.map((row) => (
            <div
              key={row.id}
              className="glass overflow-hidden rounded-2xl p-5 shadow-luxury"
            >
              {/* REPORT HEADER */}
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold">
                    {row.waste_type}
                  </p>

                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-navy/50">
                    <Clock3 size={13} />

                    {new Date(
                      row.created_at
                    ).toLocaleDateString()}

                    {row.location_lat !== null &&
                      row.location_lng !== null && (
                        <>
                          <MapPin size={13} />

                          {Number(row.location_lat).toFixed(3)},{" "}
                          {Number(row.location_lng).toFixed(3)}
                        </>
                      )}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="rounded-full bg-mist px-3 py-1 text-xs capitalize">
                    {row.status.replace("_", " ")}
                  </span>

                  <span className="font-mono text-xs text-gold">
                    #{row.id.slice(0, 8)}
                  </span>
                </div>
              </div>

              {/* ORIGINAL PHOTO */}
              {row.photo_path && (
                <div className="mt-5 border-t border-gold/15 pt-5">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gold">
                    <ImageIcon size={15} />
                    Original report evidence
                  </div>

                  {urls[row.id]?.before ? (
                    <div className="overflow-hidden rounded-xl border border-gold/15 bg-white">
                      <img
                        src={urls[row.id].before}
                        alt="Original issue evidence"
                        className="h-64 w-full object-cover transition duration-300 hover:scale-[1.01]"
                      />
                    </div>
                  ) : (
                    <div className="grid h-48 place-items-center rounded-xl bg-navy/5 text-xs text-navy/40">
                      <div className="text-center">
                        <ImageIcon
                          size={25}
                          className="mx-auto mb-2 opacity-40"
                        />

                        Evidence link expired or unavailable.
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* RESOLUTION / BEFORE & AFTER */}
              {row.resolution_photo_path && (
                <div className="mt-5 border-t border-gold/15 pt-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-green-700">
                    <ImageIcon size={15} />

                    Before & after proof

                    {row.resolved_at && (
                      <span className="font-normal normal-case tracking-normal text-navy/40">
                        ·{" "}
                        {new Date(
                          row.resolved_at
                        ).toLocaleString()}
                      </span>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {/* BEFORE */}
                    <div>
                      <p className="mb-2 text-xs font-semibold text-navy/50">
                        Before
                      </p>

                      {urls[row.id]?.before ? (
                        <img
                          src={urls[row.id].before}
                          alt="Original issue evidence"
                          className="h-52 w-full rounded-xl object-cover"
                        />
                      ) : (
                        <div className="grid h-52 place-items-center rounded-xl bg-navy/5 text-xs text-navy/40">
                          Evidence unavailable
                        </div>
                      )}
                    </div>

                    {/* AFTER */}
                    <div>
                      <p className="mb-2 text-xs font-semibold text-navy/50">
                        After
                      </p>

                      {urls[row.id]?.after ? (
                        <img
                          src={urls[row.id].after}
                          alt="Resolution evidence"
                          className="h-52 w-full rounded-xl object-cover"
                        />
                      ) : (
                        <div className="grid h-52 place-items-center rounded-xl bg-navy/5 text-xs text-navy/40">
                          Evidence unavailable
                        </div>
                      )}
                    </div>
                  </div>

                  {row.resolution_notes && (
                    <div className="mt-4 rounded-xl bg-green-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-widest text-green-700">
                        Resolution notes
                      </p>

                      <p className="mt-2 text-sm leading-6 text-navy/55">
                        {row.resolution_notes}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}