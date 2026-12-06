"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  MapPin,
  PackageCheck,
  Upload,
  Loader2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type Job = {
  id: string;
  waste_type: string;
  status: string;
  location_lat: number | null;
  location_lng: number | null;
  created_at: string;
  photo_path: string | null;
  resolution_photo_path: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
};

const JOB_COLUMNS =
  "id,waste_type,status,location_lat,location_lng,created_at,photo_path,resolution_photo_path,resolved_at,resolution_notes";

export default function WorkerPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  /*
   * LOAD JOBS
   * - Worker: sirf wahi complaints jo uske naam assign hain
   * - Admin: sabhi complaints (admin ko /worker allowed hai)
   */
  useEffect(() => {
    const db = supabase;

    const load = async () => {
      if (!db) {
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await db.auth.getUser();

      if (!user) {
        setError("Your session has expired. Please sign in again.");
        setLoading(false);
        return;
      }

      const { data: profile } = await db
        .from("users")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      let query = db
        .from("complaints")
        .select(JOB_COLUMNS)
        .order("created_at", { ascending: false });

      if (profile?.role !== "admin") {
        // workers table se is user ka worker id nikalo
        const { data: worker, error: workerError } = await db
          .from("workers")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (workerError || !worker) {
          setError(
            workerError?.message ||
              "No worker profile found for this account. Ask the authority to add you in the workers table."
          );
          setLoading(false);
          return;
        }

        query = query.eq("assigned_worker_id", worker.id);
      }

      const { data, error: loadError } = await query;

      if (loadError) setError(loadError.message);
      setJobs((data as Job[]) || []);
      setLoading(false);
    };

    load();
  }, []);

  /*
   * STATUS UPDATE
   */
  const update = async (id: string, status: string) => {
    if (!supabase) return;

    const previous = jobs;
    setJobs((list) => list.map((x) => (x.id === id ? { ...x, status } : x)));

    const { error: updateError } = await supabase
      .from("complaints")
      .update({ status })
      .eq("id", id);

    if (updateError) {
      setError(updateError.message);
      setJobs(previous); // fail hone par purani status wapas
    }
  };

  /*
   * AFTER PHOTO UPLOAD
   */
  const uploadResolution = async (job: Job, file: File) => {
    if (!supabase) return;

    setUploading(job.id);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      // file ke naam me space ya special characters se storage path kharab na ho
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `complaints/${job.id}/resolution-${Date.now()}-${safeName}`;

      const upload = await supabase.storage
        .from("complaint-photos")
        .upload(path, file, { contentType: file.type, upsert: false });

      if (upload.error) throw upload.error;

      const resolvedAt = new Date().toISOString();
      const note = notes[job.id] || null;

      const { error: updateError } = await supabase
        .from("complaints")
        .update({
          resolution_photo_path: path,
          resolution_notes: note,
          resolved_at: resolvedAt,
          status: "resolved",
        })
        .eq("id", job.id);

      if (updateError) throw updateError;

      setJobs((list) =>
        list.map((x) =>
          x.id === job.id
            ? {
                ...x,
                resolution_photo_path: path,
                resolution_notes: note,
                resolved_at: resolvedAt,
                status: "resolved",
              }
            : x
        )
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not upload resolution evidence."
      );
    } finally {
      setUploading(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-14 lg:px-10">
      <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">
        Field operations
      </p>

      <h1 className="mt-4 text-5xl md:text-6xl">My work queue.</h1>

      <p className="mt-4 text-navy/55">
        After photos are private and visible only to authorized report
        participants.
      </p>

      {error && (
        <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <Stat
          icon={Clock3}
          value={String(jobs.filter((j) => j.status === "in_progress").length)}
          label="In progress"
        />
        <Stat
          icon={PackageCheck}
          value={String(jobs.filter((j) => j.status === "pending").length)}
          label="Queued"
        />
        <Stat
          icon={CheckCircle2}
          value={String(jobs.filter((j) => j.status === "resolved").length)}
          label="Completed"
        />
      </div>

      {loading ? (
        <div className="mt-10 h-32 animate-pulse rounded-2xl bg-navy/5" />
      ) : (
        <div className="mt-10 space-y-4">
          {jobs.length === 0 ? (
            <div className="glass rounded-2xl p-10 text-center text-navy/55">
              No complaints are assigned to your worker account.
            </div>
          ) : (
            jobs.map((job) => (
              <div key={job.id} className="glass rounded-2xl p-5 shadow-luxury">
                <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
                  <div>
                    <p className="font-semibold">{job.waste_type}</p>

                    <p className="mt-2 flex items-center gap-2 text-xs text-navy/50">
                      <MapPin size={13} />
                      {job.location_lat !== null && job.location_lng !== null
                        ? `${Number(job.location_lat).toFixed(5)}, ${Number(
                            job.location_lng
                          ).toFixed(5)}`
                        : "Location unavailable"}{" "}
                      · {new Date(job.created_at).toLocaleDateString()}
                    </p>

                    <p className="mt-2 font-mono text-xs text-gold">
                      #{job.id.slice(0, 8)}
                    </p>
                  </div>

                  <select
                    value={job.status}
                    onChange={(e) => update(job.id, e.target.value)}
                    disabled={Boolean(uploading)}
                    className="rounded-lg border border-gold/30 bg-ivory px-3 py-3 text-xs"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>

                <div className="mt-5 border-t border-gold/15 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-navy/55">
                    Resolution evidence
                  </p>

                  {job.resolution_photo_path ? (
                    <p className="mt-3 text-sm text-green-700">
                      Private after-photo secured
                      {job.resolved_at &&
                        ` · ${new Date(job.resolved_at).toLocaleString()}`}
                    </p>
                  ) : (
                    <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
                      <div>
                        <textarea
                          value={notes[job.id] || ""}
                          onChange={(e) =>
                            setNotes({ ...notes, [job.id]: e.target.value })
                          }
                          rows={2}
                          placeholder="Optional note about the completed work"
                          className="w-full rounded-xl border border-gold/30 bg-ivory p-3 text-sm outline-none focus:border-gold"
                        />

                        <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-semibold text-gold">
                          <Upload size={15} />
                          Upload private after photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={Boolean(uploading)}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) uploadResolution(job, file);
                            }}
                          />
                        </label>
                      </div>

                      {uploading === job.id && (
                        <Loader2 className="animate-spin text-gold" />
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function Stat({
  icon: Icon,
  value,
  label,
}: {
  icon: any;
  value: string;
  label: string;
}) {
  return (
    <div className="glass rounded-2xl p-6 shadow-luxury">
      <Icon size={19} className="text-gold" />
      <p className="serif mt-4 text-4xl">{value}</p>
      <p className="mt-1 text-xs uppercase tracking-widest text-navy/50">
        {label}
      </p>
    </div>
  );
}