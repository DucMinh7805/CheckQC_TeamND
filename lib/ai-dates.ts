import type { AiBillingPeriod, AiPackageConfig } from "@/types";

export function todayInVietnam(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (name: string) => parts.find(p => p.type === name)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function parseIsoDate(value?: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function parseRenewalDay(value?: string): number | null {
  const match = String(value || "").trim().match(/^(?:ngày\s*)?(\d{1,2})$/i);
  const day = match ? Number(match[1]) : 0;
  return day >= 1 && day <= 31 ? day : null;
}

export function offsetIsoDate(value: string, offset: number): string {
  const date = parseIsoDate(value);
  if (!date) return "";
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function periodDueDate(period: Pick<AiBillingPeriod, "dueDate" | "monthLabel">): string {
  if (parseIsoDate(period.dueDate)) return period.dueDate!;
  const match = period.monthLabel.match(/(?:^|\D)(\d{1,2})[/-](\d{4})(?:$|\D)/);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 12) return "";
  return new Date(Date.UTC(Number(match[2]), Number(match[1]), 0)).toISOString().slice(0, 10);
}

/** The renewal for this bill is the first monthly renewal on/after its deadline. */
export function nextRenewalDate(dueDate?: string, renewalDay?: string): string {
  const due = parseIsoDate(dueDate);
  const day = parseRenewalDay(renewalDay);
  if (!due || !day) return "";
  const candidate = (month: number) => {
    const last = new Date(Date.UTC(due.getUTCFullYear(), month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(due.getUTCFullYear(), month, Math.min(day, last))).toISOString().slice(0, 10);
  };
  const current = candidate(due.getUTCMonth());
  return current >= dueDate! ? current : candidate(due.getUTCMonth() + 1);
}

export function isPackageAvailable(pkg: AiPackageConfig, today = todayInVietnam()): boolean {
  // A subscription remains usable throughout its final calendar day.
  return pkg.isActive && (pkg.autoRenew !== false || !parseIsoDate(pkg.endsAt) || pkg.endsAt! >= today);
}

export function calendarMonths(baseMonth: string, periods: AiBillingPeriod[]): string[] {
  const start = parseIsoDate(`${baseMonth}-01`);
  if (!start) return [];
  const months = new Set([baseMonth]);
  for (let i = 1; i <= 3; i++) months.add(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1)).toISOString().slice(0, 7));
  periods.forEach(period => {
    const due = periodDueDate(period);
    if (due && due.slice(0, 7) < baseMonth) months.add(due.slice(0, 7));
  });
  return [...months].sort();
}
