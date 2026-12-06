import { AlertTriangle, Flame } from "lucide-react";
import { daysOpen, getEscalation } from "@/lib/escalation";

export function EscalationBadge({
  createdAt,
  status,
}: {
  createdAt?: string | null;
  status: string;
}) {
  const level = getEscalation(createdAt, status);
  if (level === "ok") return null;

  const days = daysOpen(createdAt);

  if (level === "escalated") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-red-800">
        <Flame size={11} /> Escalated · {days}d
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-800">
      <AlertTriangle size={11} /> Overdue · {days}d
    </span>
  );
}