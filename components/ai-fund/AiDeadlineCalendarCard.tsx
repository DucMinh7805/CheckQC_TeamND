"use client";

import React, { useMemo } from "react";
import { CalendarClock, Clock, Edit3, BellRing, CheckCircle2, Sparkles } from "lucide-react";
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

function parsePeriodCalendarMeta(
  monthLabel: string,
  dueDate?: string,
  renewalDay?: string,
  scheduledRemindDate?: string
) {
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();

  let year = todayYear;
  let month = todayMonth;
  let dueDayNum: number | null = null;

  const dueMatch = String(dueDate || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dueMatch) {
    year = Number(dueMatch[1]);
    month = Number(dueMatch[2]);
    dueDayNum = Number(dueMatch[3]);
  } else {
    const labelMatch = String(monthLabel || "").match(/(\d{1,2})\s*[\/-]\s*(\d{4})/);
    if (labelMatch) {
      month = Number(labelMatch[1]);
      year = Number(labelMatch[2]);
    }
  }

  let renewalDayNum: number | null = null;
  const renMatch = String(renewalDay || "").match(/(\d{1,2})/);
  if (renMatch) {
    const parsed = Number(renMatch[1]);
    if (parsed >= 1 && parsed <= 31) renewalDayNum = parsed;
  }

  let autoRemindDayNum: number | null = null;
  const remMatch = String(scheduledRemindDate || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (remMatch && Number(remMatch[1]) === year && Number(remMatch[2]) === month) {
    autoRemindDayNum = Number(remMatch[3]);
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  if (dueDayNum === null) {
    dueDayNum = daysInMonth;
  }

  // Monday = 0 ... Sunday = 6
  const firstJsDay = new Date(year, month - 1, 1).getDay();
  const leadingBlanks = (firstJsDay + 6) % 7;

  const todayMidnight = new Date(todayYear, todayMonth - 1, todayDay).getTime();
  const dueMidnight = new Date(year, month - 1, dueDayNum).getTime();
  const daysLeft = Math.round((dueMidnight - todayMidnight) / (1000 * 60 * 60 * 24));

  const isCurrentMonth = year === todayYear && month === todayMonth;

  return {
    year,
    month,
    daysInMonth,
    leadingBlanks,
    dueDayNum,
    renewalDayNum,
    autoRemindDayNum,
    todayDay: isCurrentMonth ? todayDay : null,
    daysLeft,
  };
}

export const AiDeadlineCalendarCard: React.FC<AiDeadlineCalendarCardProps> = ({
  monthLabel,
  dueDate,
  renewalDay,
  scheduledRemindDate,
  autoReminderEnabled = false,
  isPaid = false,
  isPeriodClosed = false,
  isAdmin = false,
  compact = false,
  note,
  onEditDeadline,
  onQuickRemind,
  onScheduleAutoRemind,
  unpaidCount = 0,
}) => {
  const meta = useMemo(
    () => parsePeriodCalendarMeta(monthLabel, dueDate, renewalDay, scheduledRemindDate),
    [monthLabel, dueDate, renewalDay, scheduledRemindDate]
  );

  const cells = useMemo(() => {
    const list: (number | null)[] = [];
    for (let i = 0; i < meta.leadingBlanks; i++) list.push(null);
    for (let d = 1; d <= meta.daysInMonth; d++) list.push(d);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [meta.leadingBlanks, meta.daysInMonth]);

  const formattedDue = dueDate
    ? formatDueDateVi(dueDate)
    : `${String(meta.dueDayNum).padStart(2, "0")}/${String(meta.month).padStart(2, "0")}/${meta.year}`;

  const countdownBadge = useMemo(() => {
    if (isPeriodClosed) {
      return {
        text: "Đã chốt sổ",
        cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      };
    }
    if (!isAdmin && isPaid) {
      return {
        text: "Đã hoàn thành",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
      };
    }
    if (meta.daysLeft < 0) {
      return {
        text: `Quá hạn ${Math.abs(meta.daysLeft)} ngày`,
        cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      };
    }
    if (meta.daysLeft === 0) {
      return {
        text: "Hạn chót hôm nay",
        cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      };
    }
    if (meta.daysLeft <= 5) {
      return {
        text: `Còn ${meta.daysLeft} ngày`,
        cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
      };
    }
    return {
      text: `Còn ${meta.daysLeft} ngày`,
      cls: "bg-sky-50 text-[#0284C7] border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    };
  }, [isAdmin, isPaid, isPeriodClosed, meta.daysLeft]);

  const monthProgressPercent = useMemo(() => {
    if (meta.todayDay === null) return meta.daysLeft < 0 ? 100 : 10;
    const totalWindow = Math.max(1, meta.dueDayNum);
    return Math.min(100, Math.max(6, Math.round((meta.todayDay / totalWindow) * 100)));
  }, [meta.todayDay, meta.dueDayNum, meta.daysLeft]);

  return (
    <div
      className={`bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col ${
        compact ? "h-full justify-between" : ""
      }`}
    >
      {/* Top Countdown Banner */}
      <div
        className={`${
          compact ? "px-3.5 py-2.5 space-y-2" : "p-3.5 sm:p-4 space-y-2.5"
        } bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-white dark:from-[#172554]/55 dark:via-[#172033] dark:to-[#111827] border-b border-slate-100 dark:border-slate-800`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0C4A6E] dark:text-sky-200">
            <CalendarClock className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
            <span>{isAdmin ? "Lịch hẹn thu & gia hạn" : "Lịch đếm ngược hạn chốt"}</span>
          </span>
          <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold whitespace-nowrap ${countdownBadge.cls}`}>
            {countdownBadge.text}
          </span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
              Hạn đóng kỳ Tháng {meta.month}/{meta.year}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-[22px] font-extrabold text-[#0C4A6E] dark:text-white tabular-nums tracking-tight leading-none">
                {formattedDue}
              </span>
            </div>
          </div>

          <div className="text-right">
            {meta.daysLeft >= 0 && !isPeriodClosed && (isAdmin || !isPaid) ? (
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-sky-200/80 dark:border-slate-700 shadow-2xs">
                <Clock className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" />
                <span className="text-xs font-extrabold text-[#0C4A6E] dark:text-white tabular-nums">
                  {meta.daysLeft === 0 ? "Hôm nay" : `${meta.daysLeft}d`}
                </span>
              </div>
            ) : !isAdmin && isPaid ? (
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="text-xs font-bold">Xong</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Time elapsed progress */}
        <div className="space-y-1">
          <div className="h-1.5 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                !isAdmin && isPaid
                  ? "bg-emerald-500"
                  : meta.daysLeft <= 3
                  ? "bg-amber-500"
                  : "bg-[#0284C7] dark:bg-[#3B82F6]"
              }`}
              style={{ width: `${monthProgressPercent}%` }}
            />
          </div>
          {!compact && (
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{meta.todayDay ? `Hôm nay: ${meta.todayDay}/${meta.month}` : `Tháng ${meta.month}/${meta.year}`}</span>
              {meta.renewalDayNum && (
                <span className="font-semibold text-violet-700 dark:text-violet-300">
                  Gia hạn gói: {meta.renewalDayNum}/{meta.month}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interactive-feel Monthly Calendar Grid */}
      <div className={compact ? "px-3 py-2.5 space-y-1.5" : "p-3.5 sm:p-4 space-y-2.5"}>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          <span>T2</span>
          <span>T3</span>
          <span>T4</span>
          <span>T5</span>
          <span>T6</span>
          <span>T7</span>
          <span>CN</span>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {cells.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className={compact ? "h-5.5" : "h-7"} />;
            }

            const isToday = meta.todayDay === day;
            const isDue = meta.dueDayNum === day;
            const isRenewal = meta.renewalDayNum === day;
            const isAutoRemind = isAdmin && autoReminderEnabled && meta.autoRemindDayNum === day;
            const isCountdownRange =
              meta.todayDay !== null && day > meta.todayDay && day < meta.dueDayNum;

            let cellCls =
              "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70";

            if (isDue) {
              cellCls =
                !isAdmin && isPaid
                  ? "bg-emerald-600 text-white font-extrabold shadow-xs"
                  : meta.daysLeft <= 0 && !isPeriodClosed
                  ? "bg-rose-600 text-white font-extrabold shadow-xs"
                  : "bg-[#0284C7] dark:bg-[#3B82F6] text-white font-extrabold shadow-xs";
            } else if (isToday) {
              cellCls =
                "bg-[#EFF6FF] dark:bg-sky-950/80 text-[#0284C7] dark:text-sky-300 font-extrabold ring-1.5 ring-[#0284C7] dark:ring-[#3B82F6]";
            } else if (isAutoRemind) {
              cellCls =
                "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold border border-amber-300 dark:border-amber-700";
            } else if (isRenewal) {
              cellCls =
                "bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 font-bold border border-violet-200 dark:border-violet-800";
            } else if (isCountdownRange) {
              cellCls =
                "bg-[#F0F9FF]/90 dark:bg-[#172554]/30 text-[#0369A1] dark:text-sky-200 font-medium";
            }

            return (
              <div
                key={day}
                title={
                  isDue
                    ? `Hạn đóng Quỹ AI: ${day}/${meta.month}`
                    : isAutoRemind
                    ? `Lịch tự động nhắc: ${day}/${meta.month}`
                    : isRenewal
                    ? `Ngày gia hạn gói AI: ${day}/${meta.month}`
                    : isToday
                    ? `Hôm nay: ${day}/${meta.month}`
                    : undefined
                }
                className={`${
                  compact ? "h-5.5 text-[11px]" : "h-7 text-xs"
                } rounded-lg flex items-center justify-center tabular-nums relative transition select-none ${cellCls}`}
              >
                <span>{day}</span>
                {isRenewal && !isDue && (
                  <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-violet-500" />
                )}
              </div>
            );
          })}
        </div>

        {/* Legend (zero bullet dots in prose, crisp square swatches) */}
        <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs border border-[#0284C7] dark:border-sky-500 bg-[#EFF6FF] dark:bg-sky-950" />
              Hôm nay
            </span>
            {meta.renewalDayNum && (
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs border border-violet-300 dark:border-violet-700 bg-violet-100 dark:bg-violet-950" />
                Gia hạn ({meta.renewalDayNum})
              </span>
            )}
            {isAdmin && autoReminderEnabled && meta.autoRemindDayNum && (
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs border border-amber-300 dark:border-amber-700 bg-amber-100 dark:bg-amber-950" />
                Auto nhắc ({meta.autoRemindDayNum})
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0284C7] dark:bg-[#3B82F6]" />
              Hạn chốt ({meta.dueDayNum})
            </span>
          </div>
        </div>

        {/* Bottom Note or Admin Quick Schedule Controls */}
        {isAdmin ? (
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {onEditDeadline && (
              <button
                type="button"
                onClick={onEditDeadline}
                className="h-8 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/80 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3 h-3 text-[#0284C7]" />
                Đổi hạn đóng
              </button>
            )}
            {onScheduleAutoRemind ? (
              <button
                type="button"
                onClick={onScheduleAutoRemind}
                className="h-8 px-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/75 dark:bg-amber-950/40 hover:bg-amber-100 text-[11px] font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
              >
                <BellRing className="w-3 h-3" />
                {autoReminderEnabled && meta.autoRemindDayNum
                  ? `Nhắc Auto (${meta.autoRemindDayNum}/${meta.month})`
                  : "Lịch nhắc Auto"}
              </button>
            ) : onQuickRemind ? (
              <button
                type="button"
                disabled={unpaidCount === 0}
                onClick={onQuickRemind}
                className="h-8 px-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 hover:bg-amber-100 disabled:opacity-45 text-[11px] font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
              >
                <BellRing className="w-3 h-3" />
                Nhắc lịch ({unpaidCount})
              </button>
            ) : null}
          </div>
        ) : (
          <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400 flex-shrink-0 mt-0.5" />
            <span>
              {note
                ? note
                : isPaid
                ? "Bạn đã hoàn thành kỳ này trước hạn. Cảm ơn bạn!"
                : meta.renewalDayNum
                ? `Nên hoàn tất trước ngày ${meta.renewalDayNum}/${meta.month} để Admin kịp gia hạn gói.`
                : `Vui lòng hoàn tất và gửi ảnh bill trước ${formattedDue}.`}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
