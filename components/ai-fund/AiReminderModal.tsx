"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ai-fund/AiDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Loader2, MailWarning, Send } from "lucide-react";
import { AiBankSettings } from "@/types";
import { ResolvedMemberPaymentRow, buildTransferContent, formatVnd } from "@/lib/ai-fund";
import { clearAiDraft, useAiDraftState } from "@/lib/use-ai-draft";

interface AiReminderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unpaidRows: ResolvedMemberPaymentRow[];
  monthLabel: string;
  dueDate?: string;
  bankSettings: AiBankSettings;
  onSendReminders: (params: {
    recipients: ResolvedMemberPaymentRow[];
    customNote: string;
  }) => Promise<void>;
}

const AiReminderForm: React.FC<{
  unpaidRows: ResolvedMemberPaymentRow[];
  monthLabel: string;
  dueDate?: string;
  bankSettings: AiBankSettings;
  onClose: () => void;
  onSendReminders: AiReminderModalProps["onSendReminders"];
}> = ({ unpaidRows, monthLabel, dueDate, bankSettings, onClose, onSendReminders }) => {
  const scope = `manual-reminder:${monthLabel}`;
  const [selectedNames, setSelectedNames] = useAiDraftState<string[]>(scope, "names", () =>
    unpaidRows.filter((r) => !!r.memberEmail).map((r) => r.memberName)
  );
  const [customNote, setCustomNote] = useAiDraftState<string>(scope, "note", "");
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errMsg, setErrMsg] = useState<string>("");

  const toggleName = (name: string) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleSend = async () => {
    const targets = unpaidRows.filter((r) => selectedNames.includes(r.memberName));
    if (targets.length === 0) {
      setErrMsg("Vui lòng chọn ít nhất 1 thành viên có email để gửi nhắc!");
      return;
    }
    setIsSending(true);
    setErrMsg("");
    try {
      await onSendReminders({ recipients: targets, customNote: customNote.trim() });
      clearAiDraft(scope);
      onClose();
    } catch (e: unknown) {
      setErrMsg(e instanceof Error ? e.message : "Gửi email nhắc thất bại!");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {errMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
            {errMsg}
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
          <p className="font-semibold">
            Đính kèm VietQR {bankSettings.bankCode} - {bankSettings.accountNumber} · {buildTransferContent(unpaidRows[0]?.memberName || "Nhu", monthLabel)}
          </p>
          {dueDate && <p>Hạn đóng: <strong>{dueDate}</strong></p>}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Chưa đóng ({selectedNames.length}/{unpaidRows.length})
            </span>
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs rounded-lg font-semibold"
                onClick={() => setSelectedNames(unpaidRows.filter((r) => !!r.memberEmail).map((r) => r.memberName))}
              >
                Tất cả
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs rounded-lg font-semibold"
                onClick={() => setSelectedNames([])}
              >
                Bỏ chọn
              </Button>
            </div>
          </div>

          {unpaidRows.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-emerald-300 text-emerald-700 text-xs font-semibold">
              Tất cả đã đóng hoặc đang chờ duyệt.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {unpaidRows.map((r) => {
                const checked = selectedNames.includes(r.memberName);
                const noEmail = !r.memberEmail;
                return (
                  <button
                    key={r.memberName}
                    type="button"
                    disabled={noEmail}
                    onClick={() => toggleName(r.memberName)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left text-xs transition cursor-pointer ${
                      noEmail
                        ? "opacity-50 cursor-not-allowed bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                        : checked
                        ? "bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-700"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {r.memberName} <span className="font-normal text-slate-500">· {r.packageName} · {formatVnd(r.amount)}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {r.memberEmail || "Chưa có email"}
                      </p>
                    </div>
                    {checked && !noEmail && <Check className="w-4 h-4 text-[#0284C7] dark:text-sky-400 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Lời nhắn thêm (tùy chọn)
          </label>
          <Input
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Nhập ghi chú gửi kèm email..."
            className="rounded-xl h-9 text-[13px]"
          />
        </div>
      </div>

      <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose} className="rounded-xl font-semibold text-xs h-9">
          Đóng
        </Button>
        <Button
          type="button"
          disabled={isSending || selectedNames.length === 0}
          onClick={handleSend}
          className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs h-9 px-4"
        >
          {isSending ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
          Gửi nhắc ({selectedNames.length})
        </Button>
      </div>
    </>
  );
};

export const AiReminderModal: React.FC<AiReminderModalProps> = ({
  open,
  onOpenChange,
  unpaidRows,
  monthLabel,
  dueDate,
  bankSettings,
  onSendReminders,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-slate-900 rounded-2xl">
        <DialogHeader className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-base font-bold text-slate-900 dark:text-white">
            <span className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
              <MailWarning className="w-4 h-4" />
            </span>
            <span>Gửi mail nhắc chưa đóng ({monthLabel})</span>
          </DialogTitle>
        </DialogHeader>

        {open && (
          <AiReminderForm
            key={monthLabel}
            unpaidRows={unpaidRows}
            monthLabel={monthLabel}
            dueDate={dueDate}
            bankSettings={bankSettings}
            onClose={() => onOpenChange(false)}
            onSendReminders={onSendReminders}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
