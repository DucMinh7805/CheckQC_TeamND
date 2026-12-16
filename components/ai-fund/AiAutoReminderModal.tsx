"use client";

import React, { useState } from "react";
import { AiAutoReminderSchedule } from "@/types";
import { formatDueDateVi } from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ai-fund/AiDialog";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Sparkles,
} from "lucide-react";

interface AiAutoReminderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule?: AiAutoReminderSchedule | null;
  dueDate?: string;
  renewalDay?: string;
  monthLabel: string;
  unpaidCount: number;
  onSaveSchedule: (next: AiAutoReminderSchedule) => Promise<void>;
  onRunTriggerNow: () => Promise<void>;
}

function computeOffsetIsoDate(dueDate: string | undefined, offsetDays: number): string {
  const m = String(dueDate || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    const now = new Date();
    const fallback = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    fallback.setDate(fallback.getDate() - offsetDays);
    return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, "0")}-${String(
      fallback.getDate()
    ).padStart(2, "0")}`;
  }
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  dt.setDate(dt.getDate() - offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

export const AiAutoReminderModal: React.FC<AiAutoReminderModalProps> = ({
  open,
  onOpenChange,
  schedule,
  dueDate,
  renewalDay,
  monthLabel,
  unpaidCount,
  onSaveSchedule,
  onRunTriggerNow,
}) => {
  const formKey = open
    ? `${schedule?.scheduledDate || ""}_${schedule?.enabled ? "1" : "0"}_${dueDate || ""}_${monthLabel}`
    : "closed";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-lg max-h-[92vh] !flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-[#1E293B]">
        <DialogHeader className="shrink-0 px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-[16px] font-bold text-slate-900 dark:text-white">
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <CalendarCheck2 className="w-4 h-4" />
            </span>
            <span>Trigger Lịch Nhắc Tự Động — T{monthLabel}</span>
          </DialogTitle>
        </DialogHeader>

        {open && (
          <AiAutoReminderForm
            key={formKey}
            schedule={schedule}
            dueDate={dueDate}
            renewalDay={renewalDay}
            unpaidCount={unpaidCount}
            onClose={() => onOpenChange(false)}
            onSaveSchedule={onSaveSchedule}
            onRunTriggerNow={onRunTriggerNow}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

interface AiAutoReminderFormProps {
  schedule?: AiAutoReminderSchedule | null;
  dueDate?: string;
  renewalDay?: string;
  unpaidCount: number;
  onClose: () => void;
  onSaveSchedule: (next: AiAutoReminderSchedule) => Promise<void>;
  onRunTriggerNow: () => Promise<void>;
}

const AiAutoReminderForm: React.FC<AiAutoReminderFormProps> = ({
  schedule,
  dueDate,
  renewalDay,
  unpaidCount,
  onClose,
  onSaveSchedule,
  onRunTriggerNow,
}) => {
  const [enabled, setEnabled] = useState<boolean>(schedule?.enabled ?? true);
  const [scheduledDate, setScheduledDate] = useState<string>(
    schedule?.scheduledDate || computeOffsetIsoDate(dueDate, 3)
  );
  const [notifyMembers, setNotifyMembers] = useState<boolean>(schedule?.notifyMembers ?? true);
  const [notifyAdmin, setNotifyAdmin] = useState<boolean>(schedule?.notifyAdmin ?? true);
  const [customNote, setCustomNote] = useState<string>(schedule?.customNote || "");
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const applyRenewalPreset = () => {
    const m = String(renewalDay || "").match(/(\d{1,2})/);
    const renDay = m ? Math.max(1, Math.min(28, Number(m[1]))) : 25;
    const dueMatch = String(dueDate || "").match(/^(\d{4})-(\d{2})-/);
    const now = new Date();
    const y = dueMatch ? Number(dueMatch[1]) : now.getFullYear();
    const mo = dueMatch ? Number(dueMatch[2]) : now.getMonth() + 1;
    const targetDay = Math.max(1, renDay - 1);
    setScheduledDate(`${y}-${String(mo).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enabled && !scheduledDate) {
      setErrorMsg("Vui lòng chọn ngày Admin chốt nhắc tự động.");
      return;
    }
    if (!notifyMembers && !notifyAdmin) {
      setErrorMsg("Cần chọn ít nhất 1 đối tượng nhận thông báo tự động.");
      return;
    }
    setErrorMsg("");
    setIsSaving(true);
    try {
      await onSaveSchedule({
        enabled,
        scheduledDate,
        notifyMembers,
        notifyAdmin,
        customNote: customNote.trim(),
        lastTriggeredDate: schedule?.lastTriggeredDate,
        lastTriggeredResult: schedule?.lastTriggeredResult,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể lưu lịch nhắc tự động.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunNow = async () => {
    setErrorMsg("");
    setIsRunning(true);
    try {
      await onSaveSchedule({
        enabled,
        scheduledDate,
        notifyMembers,
        notifyAdmin,
        customNote: customNote.trim(),
        lastTriggeredDate: schedule?.lastTriggeredDate,
        lastTriggeredResult: schedule?.lastTriggeredResult,
      });
      await onRunTriggerNow();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể chạy trigger nhắc ngay.");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Switch bật/tắt Trigger */}
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] cursor-pointer">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Kích hoạt Trigger tự động nhắc (8:00 sáng hằng ngày)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Khi đến ngày Admin chốt dưới đây, hệ thống tự động quét người chưa đóng ({unpaidCount} người).
              </p>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#0284C7] cursor-pointer"
            />
          </label>

          {/* Ngày Admin chốt nhắc */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Ngày Admin chốt chạy nhắc tự động
              </label>
              {scheduledDate && (
                <span className="text-[11px] font-semibold text-[#0284C7] dark:text-sky-400 tabular-nums">
                  {formatDueDateVi(scheduledDate)}
                </span>
              )}
            </div>
            <Input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="rounded-xl h-10 bg-[#F8FAFC] dark:bg-[#172033] text-sm font-semibold tabular-nums"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={applyRenewalPreset}
                className="px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800 text-[11px] font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-100 cursor-pointer"
              >
                Trước gia hạn 1 ngày
              </button>
              <button
                type="button"
                onClick={() => setScheduledDate(computeOffsetIsoDate(dueDate, 3))}
                className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold text-[#0284C7] dark:text-sky-300 hover:bg-sky-100 cursor-pointer"
              >
                Trước hạn 3 ngày
              </button>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => setScheduledDate(dueDate)}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer"
                >
                  Đúng ngày hạn chốt
                </button>
              )}
            </div>
          </div>

          {/* Đối tượng nhận Email tự động */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
              Hành động khi Trigger kích hoạt
            </span>
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <input
                type="checkbox"
                checked={notifyMembers}
                onChange={(e) => setNotifyMembers(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0284C7]"
              />
              <div className="text-xs">
                <p className="font-bold text-slate-900 dark:text-white">
                  Tự động gửi Email nhắc từng thành viên chưa đóng
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Đính kèm số tiền riêng, cú pháp chuyển khoản và mã VietQR cá nhân.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
              <input
                type="checkbox"
                checked={notifyAdmin}
                onChange={(e) => setNotifyAdmin(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0284C7]"
              />
              <div className="text-xs">
                <p className="font-bold text-slate-900 dark:text-white">
                  Gửi báo cáo tổng hợp danh sách chưa đóng cho Admin
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Tự động gửi mỗi ngày 1 lần từ ngày chốt đến khi hoàn tất đợt thu.
                </p>
              </div>
            </label>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
              Lời nhắn đính kèm khi nhắc tự động
            </label>
            <Input
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="VD: Mọi người chuyển khoản sớm giúp mình kịp gia hạn gói ngày 25 nhé!"
              className="rounded-xl h-9 text-xs bg-[#F8FAFC] dark:bg-[#172033]"
            />
          </div>

          {schedule?.lastTriggeredDate && (
            <div className="p-2.5 rounded-xl bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>
                Lần chạy gần nhất ({schedule.lastTriggeredDate}):{" "}
                <strong>{schedule.lastTriggeredResult || "Hoàn tất"}</strong>
              </span>
            </div>
          )}

          <div className="p-2.5 rounded-xl bg-[#F0F9FF] dark:bg-[#172554]/40 border border-sky-200/70 dark:border-sky-900 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-[#0284C7] dark:text-sky-400 flex-shrink-0 mt-0.5" />
            <span>
              Khi lưu lịch hoặc bấm chạy thử, hệ thống tự động đồng bộ lịch hẹn với hàm{" "}
              <code className="font-semibold">checkAndNotifyUnpaidAiFund</code> trên Apps Script.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              disabled={isRunning || isSaving || unpaidCount === 0}
              onClick={handleRunNow}
              className="rounded-xl h-9 text-xs font-semibold border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200"
            >
              {isRunning ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
              Lưu &amp; Chạy nhắc ngay ({unpaidCount})
            </Button>

            <div className="flex items-center gap-2 ml-auto">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="rounded-xl h-9 text-xs font-semibold"
              >
                Đóng
              </Button>
              <Button
                type="submit"
                disabled={isSaving || isRunning}
                className="rounded-xl h-9 bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold px-4"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Clock className="w-3.5 h-3.5 mr-1.5" />}
                Lưu lịch nhắc Auto
              </Button>
            </div>
          </div>
        </form>
  );
};
