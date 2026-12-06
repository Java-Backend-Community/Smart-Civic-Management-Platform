"use client";

import { useEffect, useState } from "react";
import { ListFilter, MapPin, Image as ImageIcon } from "lucide-react";
import { MapView, Issue } from "@/components/MapView";
import { supabase } from "@/lib/supabase";

type DashboardIssue = Issue & {
  photoUrl?: string | null;
};

// Demo data: sirf tab dikhta hai jab Supabase connect nahi hai
const seed: DashboardIssue[] = [
  {
    id: "SF-24810",
    lat: 28.61,
    lng: 77.21,
    type: "Garbage accumulation",
    status: "pending",
    area: "Central market",
    description: "Overflowing collection point",
    photoUrl: null,
  },
  {
    id: "SF-24811",
    lat: 19.07,
    lng: 72.87,
    type: "Water leakage",
    status: "in_progress",
    area: "Ward 4",
    description: "Leakage near community well",
    photoUrl: null,
  },
  {
    id: "SF-24812",
    lat: 12.97,
    lng: 77.59,
    type: "Pothole",
    status: "resolved",
    area: "Main road",
    description: "Road surface repaired",
    photoUrl: null,
  },
];

export default function Dashboard() {
  // Supabase connected ho to khali se shuru karo (fake data nahi), warna demo data
  const [issues, setIssues] = useState<DashboardIssue[]>(supabase ? [] : seed);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const db = supabase;
    if (!db) return;

    let active = true;

    const loadComplaints = async () => {
      const { data, error } = await db
        .from("complaints")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("COMPLAINT LOAD ERROR:", error);
        if (active) setLoading(false);
        return;
      }

      const rows = (data || []).filter(
        (x: any) => x.location_lat !== null && x.location_lng !== null
      );

      /*
       * PRIVACY: public dashboard par sirf RESOLVED complaints ki photo dikhao.
       * Pending/in-progress ki photo me kisi ka ghar, chehra ya gaadi ka number
       * ho sakta hai, isliye wo private rehti hai.
       *
       * Saari photos ke signed URLs ek hi call me banate hain (fast).
       */
      const photoPaths = rows
        .filter((x: any) => x.status === "resolved" && x.photo_path)
        .map((x: any) => x.photo_path as string);

      const urlByPath: Record<string, string> = {};

      if (photoPaths.length > 0) {
        const { data: signed, error: signedError } = await db.storage
          .from("complaint-photos")
          .createSignedUrls(photoPaths, 60 * 60);

        if (signedError) {
          console.error("PHOTO SIGNED URL ERROR:", signedError);
        } else {
          (signed || []).forEach((item: any) => {
            if (item.path && item.signedUrl) {
              urlByPath[item.path] = item.signedUrl;
            }
          });
        }
      }

      const complaints: DashboardIssue[] = rows.map((x: any) => ({
        id: x.id,
        lat: Number(x.location_lat),
        lng: Number(x.location_lng),
        type: x.waste_type || "Civic issue",
        status: x.status || "pending",
        area: "Reported location",
        description: "Community report",
        photoUrl: x.photo_path ? urlByPath[x.photo_path] || null : null,
      }));

      if (active) {
        setIssues(complaints);
        setLoading(false);
      }
    };

    loadComplaints();

    return () => {
      active = false;
    };
  }, []);

  const shown =
    filter === "all"
      ? issues
      : issues.filter((issue) => issue.status === filter);

  return (
    <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">
            Transparency, in real time
          </p>

          <h1 className="mt-3 text-5xl md:text-6xl">Civic live map</h1>
        </div>

        <div className="flex flex-wrap gap-2 rounded-full border border-gold/30 p-1">
          {["all", "pending", "in_progress", "resolved"].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`rounded-full px-4 py-2 text-xs capitalize ${
                filter === status ? "bg-navy text-ivory" : ""
              }`}
            >
              {status.replace(/_/g, " ")}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.5fr_.7fr]">
        {/* MAP (self-start: list ke saath stretch nahi hoga) */}
        <div className="self-start overflow-hidden rounded-2xl border border-gold/20 bg-white p-2 shadow-luxury">
          {/* shown: filter ab map par bhi lagega */}
          <MapView issues={shown} />
        </div>

        {/* ISSUE REGISTER */}
        <div className="glass rounded-2xl p-6 shadow-luxury">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl">Issue register</h2>

            <ListFilter size={18} className="text-gold" />
          </div>

          <p className="mt-2 text-sm text-navy/50">
            {loading ? "Loading reports..." : `${shown.length} visible reports`}
          </p>

          {/* Scrollable list: max height 560px (map ke barabar) */}
          <div className="mt-6 max-h-[560px] space-y-4 overflow-y-auto pr-1">
            {!loading && shown.length === 0 && (
              <p className="text-sm text-navy/50">No reports to show.</p>
            )}

            {shown.map((issue) => (
              <div
                key={issue.id}
                className="overflow-hidden rounded-xl border border-gold/15 bg-white/40 p-4"
              >
                {/* ISSUE HEADER */}
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold">{issue.type}</p>

                    <p className="mt-1 flex items-center gap-1 text-xs text-navy/50">
                      <MapPin size={12} />
                      {issue.area}
                    </p>
                  </div>

                  <span
                    className={`h-2 w-2 rounded-full ${
                      issue.status === "resolved"
                        ? "bg-green-700"
                        : issue.status === "in_progress"
                        ? "bg-gold"
                        : "bg-red-700"
                    }`}
                  />
                </div>

                {/* PHOTO (sirf resolved complaints ki) */}
                {issue.photoUrl && (
                  <div className="mt-4 overflow-hidden rounded-xl border border-gold/20 bg-slate-100">
                    <img
                      src={issue.photoUrl}
                      alt={`${issue.type} complaint`}
                      loading="lazy"
                      className="h-48 w-full object-cover transition duration-300 hover:scale-[1.02]"
                    />

                    <div className="flex items-center gap-2 border-t border-gold/10 bg-white/80 px-3 py-2 text-xs font-medium text-navy/60">
                      <ImageIcon size={14} className="text-gold" />
                      Complaint evidence
                    </div>
                  </div>
                )}

                {/* ISSUE INFO */}
                <p className="mt-3 text-xs text-navy/50">
                  #{issue.id} · {issue.status.replace(/_/g, " ")}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}