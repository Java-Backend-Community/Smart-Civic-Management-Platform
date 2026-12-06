"use client";

import { useEffect, useState } from "react";
import {
  History,
  MapPin,
  CheckCircle2,
  Clock3,
  Loader2,
  UserRound,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type WorkItem = {
  id: string;
  waste_type: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
  resolution_notes: string | null;
  location_lat: number | null;
  location_lng: number | null;
  assigned_worker_id: string | null;
};

type Worker = {
  id: string;
  name: string;
  phone: string | null;
  worker_code: string | null;
  assigned_area: string | null;
};

export default function WorkHistoryPage() {
  const [items, setItems] = useState<WorkItem[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadHistory = async () => {
      if (!supabase) {
        setLoading(false);
        return;
      }

      const [
        { data: complaints, error: complaintError },
        { data: workerData, error: workerError },
      ] = await Promise.all([
        supabase
          .from("complaints")
          .select(
            "id, waste_type, status, created_at, resolved_at, resolution_notes, location_lat, location_lng, assigned_worker_id"
          )
          .not("assigned_worker_id", "is", null)
          .order("created_at", { ascending: false }),

        supabase
          .from("workers")
          .select(
            "id, name, phone, worker_code, assigned_area"
          )
          .order("name"),
      ]);

      if (complaintError) {
        console.error(
          "WORK HISTORY COMPLAINT ERROR:",
          complaintError
        );
        setItems([]);
      } else {
        setItems((complaints || []) as WorkItem[]);
      }

      if (workerError) {
        console.error(
          "WORK HISTORY WORKER ERROR:",
          workerError
        );
        setWorkers([]);
      } else {
        setWorkers((workerData || []) as Worker[]);
      }

      setLoading(false);
    };

    loadHistory();
  }, []);

  const getWorker = (workerId: string | null) => {
    if (!workerId) return null;

    return workers.find(
      (worker) => worker.id === workerId
    );
  };

  const getStatusLabel = (status: string) => {
    return status.replace("_", " ");
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-14 lg:px-10">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gold/10 text-gold">
          <History size={26} />
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">
            Activity
          </p>

          <h1 className="mt-2 text-4xl">
            Work History
          </h1>

          <p className="mt-2 text-sm text-navy/55">
            Assigned work and completed work.
          </p>
        </div>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="mt-10 flex items-center justify-center rounded-2xl border border-gold/20 bg-ivory p-12">
          <Loader2
            className="animate-spin text-gold"
            size={28}
          />

          <span className="ml-3 text-sm text-navy/60">
            Loading work history...
          </span>
        </div>
      ) : items.length === 0 ? (
        /* Empty */
        <div className="mt-10 rounded-2xl border border-gold/20 bg-ivory p-12 text-center shadow-luxury">
          <History
            size={38}
            className="mx-auto text-gold"
          />

          <h2 className="serif mt-4 text-3xl">
            No work history yet
          </h2>

          <p className="mt-2 text-sm text-navy/55">
            Assigned work will appear here.
          </p>
        </div>
      ) : (
        /* History */
        <div className="mt-10 space-y-5">
          {items.map((item) => {
            const worker = getWorker(
              item.assigned_worker_id
            );

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-gold/20 bg-ivory p-6 shadow-luxury"
              >
                <div className="flex flex-col justify-between gap-5 md:flex-row">
                  <div className="flex gap-4">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold/10 text-gold">
                      {item.status === "resolved" ? (
                        <CheckCircle2 size={22} />
                      ) : (
                        <Clock3 size={22} />
                      )}
                    </div>

                    <div>
                      <h2 className="text-xl font-semibold">
                        {item.waste_type}
                      </h2>

                      <div className="mt-2 flex items-center gap-2 text-sm text-navy/55">
                        <Clock3 size={15} />

                        Assigned{" "}
                        {item.created_at
                          ? new Date(
                              item.created_at
                            ).toLocaleDateString()
                          : "Date unavailable"}
                      </div>

                      {item.resolved_at && (
                        <div className="mt-1 flex items-center gap-2 text-sm text-navy/55">
                          <CheckCircle2 size={15} />

                          Resolved{" "}
                          {new Date(
                            item.resolved_at
                          ).toLocaleDateString()}
                        </div>
                      )}

                      {item.resolution_notes && (
                        <p className="mt-3 text-sm text-navy/60">
                          {item.resolution_notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    className={`flex items-center gap-2 self-start rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[.15em] ${
                      item.status === "resolved"
                        ? "bg-green-50 text-green-700"
                        : item.status === "in_progress"
                        ? "bg-blue-50 text-blue-700"
                        : "bg-gold/10 text-gold"
                    }`}
                  >
                    {item.status === "resolved" ? (
                      <CheckCircle2 size={14} />
                    ) : (
                      <Clock3 size={14} />
                    )}

                    {getStatusLabel(item.status)}
                  </div>
                </div>

                {/* Worker Details */}
                {worker && (
                  <div className="mt-5 rounded-2xl border border-gold/10 bg-white/50 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-gold">
                      <UserRound size={14} />
                      Assigned Worker
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <div>
                        <p className="text-[10px] uppercase tracking-widest text-navy/40">
                          Name
                        </p>

                        <p className="mt-1 text-sm font-semibold">
                          {worker.name}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] uppercase tracking-widest text-navy/40">
                          Worker ID
                        </p>

                        <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                          <ShieldCheck size={13} />
                          {worker.worker_code ||
                            "Not available"}
                        </p>
                      </div>
                    </div>

                    {worker.assigned_area && (
                      <p className="mt-3 text-xs text-navy/50">
                        Area: {worker.assigned_area}
                      </p>
                    )}
                  </div>
                )}

                {/* Location */}
                {item.location_lat !== null &&
                  item.location_lng !== null && (
                    <div className="mt-5 flex items-center gap-2 border-t border-gold/10 pt-4 text-xs text-navy/50">
                      <MapPin size={14} />

                      Location:{" "}
                      {item.location_lat.toFixed(4)},{" "}
                      {item.location_lng.toFixed(4)}
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}