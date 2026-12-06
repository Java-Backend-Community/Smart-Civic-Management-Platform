export type EscalationLevel = "ok" | "overdue" | "escalated";

export const OVERDUE_DAYS = 3;
export const ESCALATE_DAYS = 7;

const DAY_MS = 86_400_000;

export function daysOpen(createdAt?: string | null): number {
  if (!createdAt) return 0;
  const t = new Date(createdAt).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((Date.now() - t) / DAY_MS));
}

export function getEscalation(
  createdAt: string | null | undefined,
  status: string
): EscalationLevel {
  if (status === "resolved") return "ok";
  const days = daysOpen(createdAt);
  if (days >= ESCALATE_DAYS) return "escalated";
  if (days >= OVERDUE_DAYS) return "overdue";
  return "ok";
}

export const escalationRank: Record<EscalationLevel, number> = {
  escalated: 0,
  overdue: 1,
  ok: 2,
};