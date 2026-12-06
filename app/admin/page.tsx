"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock3,
  Users,
  ArrowUpRight,
  UserRound,
  Mail,
  ShieldCheck,
  Building2,
  Image as ImageIcon,
  LogOut,
  Plus,
  X,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { EscalationBadge } from "@/components/EscalationBadge";
import { escalationRank, getEscalation } from "@/lib/escalation";

type Worker = {
  id: string;
  name: string;
  phone: string | null;
  worker_code: string | null;
  assigned_area: string | null;
};

type Complaint = {
  id: string;
  waste_type: string;
  status: string;
  location_lat: number | null;
  location_lng: number | null;
  assigned_worker_id: string | null;
  photo_path: string | null;
  created_at?: string;
};

type PhotoUrls = Record<string, string | undefined>;

// Demo data: sirf tab dikhta hai jab Supabase connect nahi hai
const demo: Complaint[] = [
  {
    id: "SF-24810",
    waste_type: "Garbage",
    status: "pending",
    location_lat: null,
    location_lng: null,
    assigned_worker_id: null,
    photo_path: null,
  },
  {
    id: "SF-24811",
    waste_type: "Water leakage",
    status: "in_progress",
    location_lat: null,
    location_lng: null,
    assigned_worker_id: null,
    photo_path: null,
  },
  {
    id: "SF-24812",
    waste_type: "Pothole",
    status: "resolved",
    location_lat: null,
    location_lng: null,
    assigned_worker_id: null,
    photo_path: null,
  },
];

export default function Admin() {
  // Supabase connected ho to asli data (khali se shuru), warna demo
  const [rows, setRows] = useState<Complaint[]>(supabase ? [] : demo);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [photoUrls, setPhotoUrls] = useState<PhotoUrls>({});
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  // ADD WORKER FORM
  const [showAddWorker, setShowAddWorker] =
    useState(false);

  const [workerName, setWorkerName] =
    useState("");

  const [workerPhone, setWorkerPhone] =
    useState("");

  const [workerCode, setWorkerCode] =
    useState("");

  const [workerArea, setWorkerArea] =
    useState("");

  const [addingWorker, setAddingWorker] =
    useState(false);

  useEffect(() => {
    const load = async () => {
      const db = supabase;

      if (!db) {
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await db.auth.getUser();

      if (user) {
        setEmail(user.email || "");
      }

      const [
        { data: complaints, error: complaintError },
        { data: team, error: workerError },
      ] = await Promise.all([
        db
          .from("complaints")
          .select(
            "id,waste_type,status,location_lat,location_lng,assigned_worker_id,photo_path,created_at"
          )
          .order("created_at", {
            ascending: false,
          }),

        db
          .from("workers")
          .select(
            "id,name,phone,worker_code,assigned_area"
          )
          .order("name"),
      ]);

      if (complaintError) {
        console.error(
          "AUTHORITY COMPLAINT LOAD ERROR:",
          complaintError
        );

        setMessage(complaintError.message);
      }

      if (workerError) {
        console.error(
          "AUTHORITY WORKER LOAD ERROR:",
          workerError
        );

        setMessage(workerError.message);
      }

      // Asli data hamesha set karo (khali ho tab bhi, fake demo na dikhe)
      setRows((complaints as Complaint[]) || []);

      if (complaints?.length) {
        const photoMap: PhotoUrls = {};

        await Promise.all(
          complaints.map(async (complaint: any) => {
            if (!complaint.photo_path) {
              return;
            }

            const {
              data: signedData,
              error: signedError,
            } = await db.storage
              .from("complaint-photos")
              .createSignedUrl(
                complaint.photo_path,
                60 * 60
              );

            if (signedError) {
              console.error(
                `PHOTO URL ERROR FOR ${complaint.id}:`,
                signedError
              );

              return;
            }

            if (signedData?.signedUrl) {
              photoMap[complaint.id] =
                signedData.signedUrl;
            }
          })
        );

        setPhotoUrls(photoMap);
      }

      if (team) {
        setWorkers(team as Worker[]);
      }

      setLoading(false);
    };

    load();
  }, []);

  /* -----------------------------
     ESCALATION: escalated sabse upar,
     phir overdue, phir naye complaints
  ----------------------------- */

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      const byLevel =
        escalationRank[getEscalation(a.created_at, a.status)] -
        escalationRank[getEscalation(b.created_at, b.status)];

      if (byLevel !== 0) return byLevel;

      return (
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
      );
    });
  }, [rows]);

  const needsAttentionCount = rows.filter(
    (row) => getEscalation(row.created_at, row.status) !== "ok"
  ).length;

  // ADD NEW WORKER
  const addWorker = async () => {
    if (!supabase) {
      setMessage("Supabase is not configured.");
      return;
    }

    const name = workerName.trim();
    const phone = workerPhone.trim();
    const code = workerCode.trim();
    const area = workerArea.trim();

    if (!name) {
      setMessage("Please enter worker name.");
      return;
    }

    if (!/^[0-9]{10}$/.test(phone)) {
      setMessage(
        "Please enter a valid 10-digit mobile number."
      );
      return;
    }

    if (!code) {
      setMessage("Please enter worker ID.");
      return;
    }

    if (!area) {
      setMessage("Please enter assigned area.");
      return;
    }

    setAddingWorker(true);
    setMessage("");

    const { data, error } = await supabase
      .from("workers")
      .insert({
        name,
        phone,
        worker_code: code,
        assigned_area: area,
      })
      .select(
        "id,name,phone,worker_code,assigned_area"
      )
      .single();

    if (error) {
      console.error(
        "ADD WORKER ERROR:",
        error
      );

      setMessage(error.message);
      setAddingWorker(false);
      return;
    }

    if (data) {
      setWorkers((current) =>
        [...current, data as Worker].sort(
          (a, b) =>
            a.name.localeCompare(b.name)
        )
      );
    }

    setWorkerName("");
    setWorkerPhone("");
    setWorkerCode("");
    setWorkerArea("");

    setShowAddWorker(false);
    setAddingWorker(false);

    setMessage(
      `Worker ${name} added successfully.`
    );
  };

  const updateStatus = async (
    id: string,
    status: string
  ) => {
    const previousRows = rows;

    setRows((rows) =>
      rows.map((row) =>
        row.id === id
          ? {
              ...row,
              status,
            }
          : row
      )
    );

    const result = await supabase
      ?.from("complaints")
      .update({
        status,
      })
      .eq("id", id);

    if (result?.error) {
      console.error(
        "STATUS UPDATE ERROR:",
        result.error
      );

      setMessage(result.error.message);
      setRows(previousRows); // save fail hua to purani status wapas
    } else {
      setMessage(
        `Complaint status changed to ${status.replace(
          /_/g,
          " "
        )}.`
      );
    }
  };

  const assign = async (
    id: string,
    workerId: string
  ) => {
    const assignedWorkerId =
      workerId || null;

    const previousRows = rows;

    const selectedWorker = workers.find(
      (worker) => worker.id === workerId
    );

    setRows((rows) =>
      rows.map((row) =>
        row.id === id
          ? {
              ...row,
              assigned_worker_id:
                assignedWorkerId,
              status: workerId
                ? "in_progress"
                : "pending",
            }
          : row
      )
    );

    const result = await supabase
      ?.from("complaints")
      .update({
        assigned_worker_id:
          assignedWorkerId,
        status: workerId
          ? "in_progress"
          : "pending",
      })
      .eq("id", id);

    if (result?.error) {
      console.error(
        "WORKER ASSIGNMENT ERROR:",
        result.error?.message,
        result.error?.details,
        result.error?.hint,
        result.error?.code
      );

      setMessage(result.error.message);
      setRows(previousRows); // save fail hua to purani assignment wapas
      return;
    }

    if (selectedWorker) {
      setMessage(
        `Complaint assigned to ${selectedWorker.name}.`
      );
    } else {
      setMessage(
        "Worker assignment removed."
      );
    }
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    window.location.href = "/";
  };

  const pendingCount = rows.filter(
    (row) => row.status === "pending"
  ).length;

  const inProgressCount = rows.filter(
    (row) => row.status === "in_progress"
  ).length;

  const resolvedCount = rows.filter(
    (row) => row.status === "resolved"
  ).length;

  const resolutionRate = rows.length
    ? Math.round(
        (resolvedCount / rows.length) * 100
      )
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
      {/* HEADER */}

      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.25em] text-gold">
            Operations desk
          </p>

          <h1 className="mt-3 text-5xl">
            Authority panel
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-navy/50">
            Review citizen reports, inspect evidence,
            assign workers and monitor resolution
            progress.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <span className="hidden items-center gap-2 text-xs text-navy/50 md:flex">
            <span className="h-2 w-2 rounded-full bg-green-700" />
            System operational
          </span>

          <button
            onClick={signOut}
            className="flex items-center gap-2 rounded-full border border-gold/40 px-5 py-3 text-xs font-semibold uppercase tracking-widest transition hover:bg-gold/10"
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </div>

      {/* AUTHORITY PROFILE */}

      <section className="glass mt-10 rounded-3xl p-6 shadow-luxury md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-navy text-gold shadow-lg">
              <Building2 size={34} />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-3xl">
                  Authority
                </h2>

                <span className="flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                  <ShieldCheck size={13} />
                  Authority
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
              <Check size={16} />
              Active
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 border-t border-gold/15 pt-7 md:grid-cols-3">
          <div className="rounded-2xl border border-gold/15 bg-white/50 p-4">
            <p className="text-xs uppercase tracking-widest text-navy/40">
              Role
            </p>

            <p className="mt-2 text-sm font-semibold">
              Authority
            </p>
          </div>

          <div className="rounded-2xl border border-gold/15 bg-white/50 p-4">
            <p className="text-xs uppercase tracking-widest text-navy/40">
              Access
            </p>

            <p className="mt-2 text-sm font-semibold">
              Operations desk
            </p>
          </div>

          <div className="rounded-2xl border border-gold/15 bg-white/50 p-4">
            <p className="text-xs uppercase tracking-widest text-navy/40">
              Verification
            </p>

            <p className="mt-2 text-sm font-semibold text-green-700">
              Verified account
            </p>
          </div>
        </div>
      </section>

      {/* METRICS */}

      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Metric
          icon={Clock3}
          n={String(pendingCount)}
          l="Pending reports"
        />

        <Metric
          icon={AlertTriangle}
          n={String(needsAttentionCount)}
          l="Overdue / escalated"
          alert={needsAttentionCount > 0}
        />

        <Metric
          icon={Users}
          n={String(workers.length)}
          l="Active workers"
        />

        <Metric
          icon={Clock3}
          n={String(inProgressCount)}
          l="In progress"
        />

        <Metric
          icon={Check}
          n={`${resolutionRate}%`}
          l="Resolution rate"
        />
      </div>

      {/* MESSAGE */}

      {message && (
        <p className="mt-5 rounded-xl bg-gold/10 p-4 text-sm text-navy">
          {message}
        </p>
      )}

      {/* WORKER MANAGEMENT */}

      <section className="mt-10 rounded-2xl border border-gold/20 bg-white/50 p-6 shadow-luxury">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-gold">
              Workforce
            </p>

            <h2 className="mt-2 text-2xl">
              Worker management
            </h2>

            <p className="mt-1 text-sm text-navy/50">
              Add workers so they can be assigned to
              citizen complaints.
            </p>
          </div>

          <button
            onClick={() =>
              setShowAddWorker(
                (current) => !current
              )
            }
            className="flex items-center justify-center gap-2 rounded-xl bg-navy px-5 py-3 text-xs font-semibold uppercase tracking-widest text-ivory transition hover:opacity-90"
          >
            {showAddWorker ? (
              <>
                <X size={16} />
                Close
              </>
            ) : (
              <>
                <Plus size={16} />
                Add Worker
              </>
            )}
          </button>
        </div>

        {showAddWorker && (
          <div className="mt-6 rounded-2xl border border-gold/15 bg-ivory/70 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              {/* NAME */}

              <div>
                <label className="text-xs font-semibold uppercase tracking-widest text-navy/50">
                  Worker Name
                </label>

                <input
                  type="text"
                  value={workerName}
                  onChange={(e) =>
                    setWorkerName(e.target.value)
                  }
                  placeholder="e.g. Rahul Kumar"
                  className="mt-2 w-full rounded-xl border border-gold/30 bg-white px-4 py-3 text-sm outline-none focus:border-gold"
                />
              </div>

              {/* PHONE */}

              <div>
                <label className="text-xs font-semibold uppercase tracking-widest text-navy/50">
                  Mobile Number
                </label>

                <input
                  type="tel"
                  value={workerPhone}
                  onChange={(e) =>
                    setWorkerPhone(
                      e.target.value
                        .replace(/\D/g, "")
                        .slice(0, 10)
                    )
                  }
                  placeholder="10-digit mobile number"
                  className="mt-2 w-full rounded-xl border border-gold/30 bg-white px-4 py-3 text-sm outline-none focus:border-gold"
                />
              </div>

              {/* WORKER ID */}

              <div>
                <label className="text-xs font-semibold uppercase tracking-widest text-navy/50">
                  Worker ID
                </label>

                <input
                  type="text"
                  value={workerCode}
                  onChange={(e) =>
                    setWorkerCode(e.target.value)
                  }
                  placeholder="e.g. WRK-002"
                  className="mt-2 w-full rounded-xl border border-gold/30 bg-white px-4 py-3 text-sm uppercase outline-none focus:border-gold"
                />
              </div>

              {/* AREA */}

              <div>
                <label className="text-xs font-semibold uppercase tracking-widest text-navy/50">
                  Assigned Area
                </label>

                <input
                  type="text"
                  value={workerArea}
                  onChange={(e) =>
                    setWorkerArea(e.target.value)
                  }
                  placeholder="e.g. Ranchi"
                  className="mt-2 w-full rounded-xl border border-gold/30 bg-white px-4 py-3 text-sm outline-none focus:border-gold"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={addWorker}
                disabled={addingWorker}
                className="flex items-center gap-2 rounded-xl bg-gold px-6 py-3 text-xs font-semibold uppercase tracking-widest text-navy transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {addingWorker ? (
                  "Saving..."
                ) : (
                  <>
                    <Check size={16} />
                    Save Worker
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* WORKER LIST */}

        {workers.length > 0 && (
          <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {workers.map((worker) => (
              <div
                key={worker.id}
                className="rounded-xl border border-gold/10 bg-ivory p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold/10 text-gold">
                    <UserRound size={18} />
                  </div>

                  <div className="min-w-0">
                    <p className="font-semibold">
                      {worker.name}
                    </p>

                    <p className="mt-1 text-xs text-navy/50">
                      {worker.worker_code ||
                        "No worker ID"}
                    </p>

                    {worker.assigned_area && (
                      <p className="mt-1 text-xs text-navy/50">
                        Area: {worker.assigned_area}
                      </p>
                    )}

                    {worker.phone && (
                      <p className="mt-1 text-xs text-navy/50">
                        Mobile: {worker.phone}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* COMPLAINT TABLE */}

      <div className="mt-10 overflow-hidden rounded-2xl border border-gold/20 bg-white/50 shadow-luxury">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="border-b border-gold/20 bg-navy text-xs uppercase tracking-widest text-ivory/70">
              <tr>
                <th className="p-5">
                  Reference
                </th>

                <th>
                  Issue
                </th>

                <th>
                  Evidence
                </th>

                <th>
                  Location
                </th>

                <th>
                  Status
                </th>

                <th>
                  Assign worker
                </th>

                <th className="p-5">
                  Update
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="p-10 text-center text-sm text-navy/50"
                  >
                    Loading complaints...
                  </td>
                </tr>
              ) : sortedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="p-10 text-center text-sm text-navy/50"
                  >
                    No complaints found.
                  </td>
                </tr>
              ) : (
                sortedRows.map((row) => {
                  const assignedWorker =
                    workers.find(
                      (worker) =>
                        worker.id ===
                        row.assigned_worker_id
                    );

                  const level = getEscalation(
                    row.created_at,
                    row.status
                  );

                  return (
                    <tr
                      key={row.id}
                      className={`border-b border-gold/10 last:border-0 ${
                        level === "escalated"
                          ? "bg-red-50/60"
                          : level === "overdue"
                          ? "bg-amber-50/60"
                          : ""
                      }`}
                    >
                      {/* REFERENCE */}

                      <td className="p-5 font-mono text-xs text-gold">
                        #{String(row.id).slice(0, 10)}
                      </td>

                      {/* ISSUE */}

                      <td>
                        <p className="font-semibold">
                          {row.waste_type}
                        </p>

                        {row.created_at && (
                          <p className="mt-1 text-xs text-navy/40">
                            {new Date(
                              row.created_at
                            ).toLocaleDateString()}
                          </p>
                        )}
                      </td>

                      {/* PHOTO */}

                      <td>
                        {photoUrls[row.id] ? (
                          <div className="group relative h-20 w-28 overflow-hidden rounded-xl border border-gold/20 bg-navy/5">
                            <img
                              src={
                                photoUrls[row.id]
                              }
                              alt="Citizen complaint evidence"
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />

                            <div className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-1 bg-black/60 px-2 py-1 text-[10px] font-semibold text-white">
                              <ImageIcon size={11} />
                              Evidence
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-navy/35">
                            No photo
                          </span>
                        )}
                      </td>

                      {/* LOCATION */}

                      <td className="text-navy/55">
                        {row.location_lat !==
                          null &&
                        row.location_lng !==
                          null
                          ? `${Number(
                              row.location_lat
                            ).toFixed(
                              3
                            )}, ${Number(
                              row.location_lng
                            ).toFixed(
                              3
                            )}`
                          : "Reported location"}
                      </td>

                      {/* STATUS + ESCALATION TAG */}

                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-mist px-3 py-1 text-xs capitalize">
                            {row.status.replace(
                              /_/g,
                              " "
                            )}
                          </span>

                          <EscalationBadge
                            createdAt={row.created_at}
                            status={row.status}
                          />
                        </div>
                      </td>

                      {/* ASSIGN WORKER */}

                      <td>
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center gap-2">
                            <UserRound
                              size={15}
                              className="text-gold"
                            />

                            <select
                              value={
                                row.assigned_worker_id ||
                                ""
                              }
                              onChange={(e) =>
                                assign(
                                  row.id,
                                  e.target.value
                                )
                              }
                              className="rounded-lg border border-gold/30 bg-ivory px-3 py-2 text-xs"
                            >
                              <option value="">
                                Unassigned
                              </option>

                              {workers.map(
                                (worker) => (
                                  <option
                                    key={
                                      worker.id
                                    }
                                    value={
                                      worker.id
                                    }
                                  >
                                    {worker.name}
                                    {worker.assigned_area
                                      ? ` · ${worker.assigned_area}`
                                      : ""}
                                  </option>
                                )
                              )}
                            </select>
                          </div>

                          {assignedWorker && (
                            <div className="ml-6 rounded-lg bg-gold/5 p-2 text-[11px] leading-5 text-navy/60">
                              <p>
                                <span className="font-semibold">
                                  Name:
                                </span>{" "}
                                {
                                  assignedWorker.name
                                }
                              </p>

                              <p>
                                <span className="font-semibold">
                                  Phone:
                                </span>{" "}
                                {assignedWorker.phone ||
                                  "Not available"}
                              </p>

                              <p>
                                <span className="font-semibold">
                                  Worker ID:
                                </span>{" "}
                                {assignedWorker.worker_code ||
                                  "Not available"}
                              </p>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* UPDATE STATUS */}

                      <td className="p-5">
                        <select
                          value={row.status}
                          onChange={(e) =>
                            updateStatus(
                              row.id,
                              e.target.value
                            )
                          }
                          className="rounded-lg border border-gold/30 bg-ivory px-3 py-2 text-xs"
                        >
                          <option value="pending">
                            Pending
                          </option>

                          <option value="in_progress">
                            In progress
                          </option>

                          <option value="resolved">
                            Resolved
                          </option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FOOTER */}

      <p className="mt-5 flex items-center gap-2 text-xs text-navy/45">
        <ArrowUpRight size={14} />
        Assignments sync with the worker workspace. Complaints unresolved
        for 3+ days are marked overdue; 7+ days are escalated automatically.
      </p>
    </div>
  );
}

function Metric({
  icon: Icon,
  n,
  l,
  alert = false,
}: {
  icon: any;
  n: string;
  l: string;
  alert?: boolean;
}) {
  return (
    <div
      className={`glass rounded-2xl p-6 shadow-luxury ${
        alert ? "border-red-300 ring-1 ring-red-200" : ""
      }`}
    >
      <Icon
        size={19}
        className={alert ? "text-red-700" : "text-gold"}
      />

      <p className="serif mt-5 text-4xl">
        {n}
      </p>

      <p className="mt-1 text-xs uppercase tracking-widest text-navy/50">
        {l}
      </p>
    </div>
  );
}