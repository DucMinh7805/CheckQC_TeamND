"use client";

import React, { useRef, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, BellRing, Edit3 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { calendarMonths, nextRenewalDate, offsetIsoDate, parseIsoDate, periodDueDate, todayInVietnam } from "@/lib/ai-dates";
import { formatDueDateVi } from "@/lib/ai-fund";

interface AiDeadlineCalendarCardProps {
  monthLabel: string;
  dueDate?: string;
  renewalDay?: string;
  scheduledRemindDate?: string;
  autoReminderEnabled?: boolean;
  isPaid?: boolean;
  isPeriodClosed?: boolean;
  isAdmin?: boolean;
  compact?: boolean;
  note?: string;
  onEditDeadline?: () => void;
  onQuickRemind?: () => void;
  onScheduleAutoRemind?: () => void;
  unpaidCount?: number;
}

type CalendarEvent = { date: string; label: string; kind: "due" | "renewal" | "end" | "reminder" };
const eventStyles = {
  due: "bg-sky-600 text-white",
  renewal: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  end: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100",
  reminder: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
};

export function AiDeadlineCalendarCard({ monthLabel, dueDate, renewalDay, scheduledRemindDate, autoReminderEnabled = false, isPaid = false, isPeriodClosed = false, isAdmin = false, compact = false, note, onEditDeadline, onQuickRemind, onScheduleAutoRemind, unpaidCount = 0 }: AiDeadlineCalendarCardProps) {
  const { aiPeriods, currentUser } = useApp();
  const today = todayInVietnam();
  const deadline = periodDueDate({ monthLabel, dueDate });
  const baseMonth = (deadline || today).slice(0, 7);
  const selectedPeriod = aiPeriods.find(period => period.monthLabel === monthLabel);
  const renewal = nextRenewalDate(offsetIsoDate(selectedPeriod?.packageEndsAt || "", 1) || deadline, renewalDay);
  const visiblePeriods = aiPeriods.filter(period => isAdmin || !period.members?.length || period.members.some(name => name.toLowerCase() === currentUser?.name.toLowerCase()));
  const months = calendarMonths(baseMonth, visiblePeriods);
  const [browsing, setBrowsing] = useState({ base: baseMonth, month: baseMonth });
  const shownMonth = browsing.base === baseMonth && months.includes(browsing.month) ? browsing.month : baseMonth;
  const index = months.indexOf(shownMonth);
  const move = (direction: number) => {
    const next = months[index + direction];
    if (next) setBrowsing({ base: baseMonth, month: next });
  };
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [year, month] = shownMonth.split("-").map(Number);
  const leading = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const daysLeft = deadline ? Math.round((parseIsoDate(deadline)!.getTime() - parseIsoDate(today)!.getTime()) / 86400000) : null;
  const events = (() => {
    const all: CalendarEvent[] = [];
    const add = (date: string | undefined, label: string, kind: CalendarEvent["kind"]) => { if (parseIsoDate(date)) all.push({ date: date!, label, kind }); };
    visiblePeriods.forEach(period => {
      const due = periodDueDate(period);
      add(due, `Hạn đóng · ${period.monthLabel}`, "due");
      add(nextRenewalDate(offsetIsoDate(period.packageEndsAt || "", 1) || due, period.monthLabel === monthLabel ? renewalDay : period.renewalDay), `Gia hạn · ${period.defaultPackage} (${period.monthLabel})`, "renewal");
      add(period.packageEndsAt, `Kết thúc gói · ${period.defaultPackage} (${period.monthLabel})`, "end");
    });
    if (!visiblePeriods.some(period => period.monthLabel === monthLabel)) {
      add(deadline, `Hạn đóng · ${monthLabel}`, "due");
      add(renewal, `Gia hạn · ${monthLabel}`, "renewal");
    }
    if (isAdmin && autoReminderEnabled) add(scheduledRemindDate, `Nhắc một lần · ${monthLabel}`, "reminder");
    return all.filter(event => event.date.startsWith(shownMonth)).sort((a, b) => a.date.localeCompare(b.date));
  })();
  const badge = isPeriodClosed ? "Đã đóng đợt" : !isAdmin && isPaid ? "Đã hoàn thành" : daysLeft === null ? "Chưa đặt hạn" : daysLeft < 0 ? `Quá hạn ${-daysLeft} ngày` : daysLeft === 0 ? "Đến hạn hôm nay" : `Còn ${daysLeft} ngày`;

  return <section aria-label="Lịch thu và gia hạn" className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] overflow-hidden h-full flex flex-col">
    <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2 bg-sky-50/50 dark:bg-sky-950/20">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-1.5 text-sm font-bold"><CalendarClock className="size-4 text-sky-600" />Lịch thu &amp; gia hạn</h3><span className="text-xs rounded-lg px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">{badge}</span></div>
      <p className="text-xs text-slate-600 dark:text-slate-300">Hạn đóng: <strong>{formatDueDateVi(deadline) || "Chưa đặt"}</strong></p>
      {renewal && <p className="text-xs text-violet-700 dark:text-violet-300">Gia hạn tiếp theo: <strong>{formatDueDateVi(renewal)}</strong></p>}
    </div>
    <div className={`${compact ? "p-3" : "p-4"} flex-1 space-y-2.5`} onTouchStart={event => { const point = event.touches[0]; touch.current = { x: point.clientX, y: point.clientY }; }} onTouchEnd={event => {
      const start = touch.current; touch.current = null;
      if (!start) return;
      const point = event.changedTouches[0];
      if (Math.abs(point.clientX - start.x) > 60 && Math.abs(point.clientY - start.y) < 50) move(point.clientX < start.x ? 1 : -1);
    }}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Tháng trước đã đăng ký" disabled={index <= 0} onClick={() => move(-1)} className="size-9 rounded-xl border border-slate-200 dark:border-slate-700 grid place-items-center disabled:opacity-30"><ChevronLeft className="size-4" /></button>
        <span aria-live="polite" className="text-sm font-bold">Tháng {month}/{year}</span>
        <button type="button" aria-label="Tháng tiếp theo" disabled={index >= months.length - 1} onClick={() => move(1)} className="size-9 rounded-xl border border-slate-200 dark:border-slate-700 grid place-items-center disabled:opacity-30"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-slate-500">{["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map(day => <span key={day}>{day}</span>)}</div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {Array.from({ length: leading }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          const date = `${shownMonth}-${String(day).padStart(2, "0")}`;
          const onDate = events.filter(event => event.date === date);
          return <div key={date} title={onDate.map(event => event.label).join("; ")} className={`h-7 rounded-lg grid place-items-center ${onDate.length ? eventStyles[onDate[0].kind] : "text-slate-700 dark:text-slate-300"} ${date === today ? "ring-2 ring-inset ring-sky-500 font-bold" : ""}`}>{day}</div>;
        })}
      </div>
      <ul className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2 text-[11px]" aria-label="Sự kiện trong tháng">
        {events.map((event, i) => <li key={`${event.date}-${i}`} className="flex items-start gap-2"><span className={`shrink-0 rounded px-1.5 py-0.5 font-semibold ${eventStyles[event.kind]}`}>{formatDueDateVi(event.date)}</span><span className="pt-0.5 break-words">{event.label}</span></li>)}
        {!events.length && <li className="text-slate-500">Chưa có đợt đăng ký hoặc lịch hẹn trong tháng này.</li>}
      </ul>
      <p className="text-[10px] text-slate-500">Lướt ngang hoặc dùng mũi tên. Xem trước 3 tháng; tháng cũ chỉ hiện khi có đợt đăng ký.</p>
      {isAdmin ? <div className="flex flex-wrap gap-2 pt-1">
        {onEditDeadline && <button type="button" onClick={onEditDeadline} className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs"><Edit3 className="size-3" />Đổi hạn đóng</button>}
        {onScheduleAutoRemind && <button type="button" onClick={onScheduleAutoRemind} className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs"><BellRing className="size-3" />Lịch nhắc một lần</button>}
        {!onScheduleAutoRemind && onQuickRemind && <button type="button" disabled={!unpaidCount} onClick={onQuickRemind} className="rounded-xl border px-2.5 py-2 text-xs">Nhắc ngay</button>}
      </div> : note && <p className="text-xs text-slate-500">{note}</p>}
    </div>
  </section>;
}
