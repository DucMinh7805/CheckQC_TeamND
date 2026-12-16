"use client";

import React, { useState } from "react";
import type { AiAutoReminderSchedule } from "@/types";
import { formatDueDateVi } from "@/lib/ai-fund";
import { nextRenewalDate, offsetIsoDate, parseIsoDate, todayInVietnam } from "@/lib/ai-dates";
import { clearAiDraft, useAiDraftState } from "@/lib/use-ai-draft";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./AiDialog";
import { CalendarCheck2, Loader2 } from "lucide-react";

interface AiAutoReminderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule?: AiAutoReminderSchedule | null;
  dueDate?: string;
  packageEndsAt?: string;
  renewalDay?: string;
  monthLabel: string;
  unpaidCount: number;
  onSaveSchedule: (next: AiAutoReminderSchedule) => Promise<void>;
  onRunTriggerNow: () => Promise<void>;
}

export function AiAutoReminderModal(props: AiAutoReminderModalProps) {
  return <Dialog open={props.open} onOpenChange={props.onOpenChange}>
    <DialogContent className="w-[calc(100%-1rem)] max-w-lg max-h-[92dvh] !flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-[#111827]">
      <DialogHeader className="shrink-0 border-b border-slate-100 dark:border-slate-800"><DialogTitle className="flex items-center gap-2"><CalendarCheck2 className="size-5 shrink-0 text-amber-600" /><span>Lịch nhắc một lần · {props.monthLabel}</span></DialogTitle></DialogHeader>
      {props.open && <ReminderForm key={props.monthLabel} {...props} />}
    </DialogContent>
  </Dialog>;
}

function ReminderForm({ schedule, dueDate, packageEndsAt, renewalDay, monthLabel, unpaidCount, onSaveSchedule, onRunTriggerNow, onOpenChange }: AiAutoReminderModalProps) {
  const scope = `schedule:${monthLabel}`;
  const [enabled, setEnabled] = useAiDraftState(scope, "enabled", schedule?.enabled ?? true);
  const [scheduledDate, setScheduledDate] = useAiDraftState(scope, "date", schedule?.scheduledDate || offsetIsoDate(dueDate || todayInVietnam(), -3));
  const [notifyMembers, setNotifyMembers] = useAiDraftState(scope, "members", schedule?.notifyMembers ?? true);
  const [notifyAdmin, setNotifyAdmin] = useAiDraftState(scope, "admin", schedule?.notifyAdmin ?? true);
  const [customNote, setCustomNote] = useAiDraftState(scope, "note", schedule?.customNote || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const renewal = nextRenewalDate(offsetIsoDate(packageEndsAt || "", 1) || dueDate, renewalDay);
  async function save(runNow = false) {
    setError("");
    if (enabled && (!parseIsoDate(scheduledDate) || scheduledDate < todayInVietnam())) { setError("Chọn ngày nhắc từ hôm nay trở đi."); return; }
    if (enabled && !notifyMembers && !notifyAdmin) { setError("Chọn ít nhất một nhóm nhận nhắc."); return; }
    setBusy(true);
    try {
      await onSaveSchedule({ enabled, scheduledDate, notifyMembers, notifyAdmin, customNote: customNote.trim() });
      if (runNow) await onRunTriggerNow();
      clearAiDraft(scope);
      onOpenChange(false);
    } catch (error) { setError(error instanceof Error ? error.message : "Không thể lưu lịch nhắc."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={event => { event.preventDefault(); void save(); }} className="flex flex-col flex-1 min-h-0 overflow-hidden">
    <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
      {error && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{error}</p>}
      <label className="flex gap-3 items-start rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3.5"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} className="mt-1 size-4" /><span><strong className="block text-sm">Bật lịch nhắc cho đợt này</strong><span className="block text-xs text-slate-500 mt-1">Gửi một lần từ ngày đã chọn, trong lượt kiểm tra 8–9 giờ sáng (giờ Việt Nam). Sau khi gửi sẽ không nhắc lại vào ngày hôm sau.</span></span></label>
      <label className="block text-sm font-semibold">Ngày gửi nhắc<Input aria-label="Ngày gửi nhắc" type="date" min={todayInVietnam()} value={scheduledDate} onChange={event => setScheduledDate(event.target.value)} className="mt-2 h-10" />{scheduledDate && <span className="block mt-1 text-xs text-sky-700">{formatDueDateVi(scheduledDate)}</span>}</label>
      <div className="flex flex-wrap gap-2 text-xs">
        {renewal && <Button type="button" variant="outline" size="sm" onClick={() => setScheduledDate(offsetIsoDate(renewal, -1))}>Trước gia hạn 1 ngày</Button>}
        {dueDate && <><Button type="button" variant="outline" size="sm" onClick={() => setScheduledDate(offsetIsoDate(dueDate, -3))}>Trước hạn 3 ngày</Button><Button type="button" variant="outline" size="sm" onClick={() => setScheduledDate(dueDate)}>Đúng hạn đóng</Button></>}
      </div>
      <fieldset className="space-y-3"><legend className="text-sm font-semibold mb-2">Người nhận</legend>
        <label className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-sm"><input type="checkbox" checked={notifyMembers} onChange={event => setNotifyMembers(event.target.checked)} className="mt-1" /><span>Thành viên chưa đóng ({unpaidCount})<span className="block text-xs text-slate-500 mt-1">Kèm số tiền và nội dung chuyển khoản riêng. Bỏ qua người đã nộp bill chờ duyệt.</span></span></label>
        <label className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-sm"><input type="checkbox" checked={notifyAdmin} onChange={event => setNotifyAdmin(event.target.checked)} className="mt-1" /><span>Báo cáo tổng hợp cho Admin<span className="block text-xs text-slate-500 mt-1">Gửi cùng lần nhắc; không lặp lại hằng ngày.</span></span></label>
      </fieldset>
      <label className="block text-sm font-semibold">Lời nhắn<Input value={customNote} onChange={event => setCustomNote(event.target.value)} placeholder="Lời nhắn thêm cho đợt thu" className="mt-2" /></label>
      {schedule?.lastTriggeredDate && <p className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3 text-xs">Lần xử lý gần nhất: {formatDueDateVi(schedule.lastTriggeredDate)} · {schedule.lastTriggeredResult || schedule.state}</p>}
      <p className="text-xs text-slate-500">Quay lại giữ bản nhập. Hủy bỏ bản nhập chưa lưu. Đợt đã đóng sẽ không gửi nhắc.</p>
    </div>
    <div className="shrink-0 border-t border-slate-100 dark:border-slate-800 p-4 flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" disabled={busy} onClick={() => { clearAiDraft(scope); onOpenChange(false); }}>Hủy</Button>
      <Button type="button" variant="outline" disabled={busy || !enabled || !unpaidCount || schedule?.state === "SENT"} onClick={() => void save(true)}>Lưu &amp; gửi ngay</Button>
      <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin mr-1" />}Lưu lịch một lần</Button>
    </div>
  </form>;
}
