"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, Loader2, MailWarning, Send } from "lucide-react";
import { AiBankSettings } from "@/types";
import { ResolvedMemberPaymentRow, buildTransferContent, formatVnd } from "@/lib/ai-fund";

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
  const [selectedNames, setSelectedNames] = useState<string[]>(() =>
    unpaidRows.filter((r) => !!r.memberEmail).map((r) => r.memberName)
  );
  const [customNote, setCustomNote] = useState<string>("");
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

        <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
          <p className="font-bold">
            Mỗi email gửi đi sẽ tự động đính kèm mã VietQR ({bankSettings.bankCode} - {bankSettings.accountNumber}) và nội dung CK riêng của từng bạn:
          </p>
          <p className="font-mono text-[11px]">
            VD: {buildTransferContent(unpaidRows[0]?.memberName || "Nhu", monthLabel)}
          </p>
          {dueDate && <p>Hạn đóng: <strong>{dueDate}</strong></p>}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
              Danh sách thành viên chưa đóng ({selectedNames.length}/{unpaidRows.length})
            </span>
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-[11px] rounded-lg font-bold"
                onClick={() => setSelectedNames(unpaidRows.filter((r) => !!r.memberEmail).map((r) => r.memberName))}
              >
                Chọn tất cả
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-[11px] rounded-lg font-bold"
                onClick={() => setSelectedNames([])}
              >
                Bỏ chọn
              </Button>
            </div>
          </div>

          {unpaidRows.length === 0 ? (
            <div className="p-6 text-center rounded-2xl border border-dashed border-emerald-300 text-emerald-700 text-xs font-bold">
              Tất cả thành viên trong đợt {monthLabel} đã đóng hoặc đang chờ duyệt!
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
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left text-xs transition ${
                      noEmail
                        ? "opacity-50 cursor-not-allowed bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                        : checked
                        ? "bg-teal-50 dark:bg-teal-950/40 border-teal-400 dark:border-teal-700"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {r.memberName} <span className="font-normal text-slate-500">({r.packageName} • {formatVnd(r.amount)})</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {r.memberEmail || "⚠️ Chưa có email trong sheet Users"}
                      </p>
                    </div>
                    {checked && !noEmail && <Check className="w-4 h-4 text-teal-600 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
            Lời nhắn thêm của Admin (tùy chọn)
          </label>
          <Input
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="VD: Mọi người tranh thủ đóng trong hôm nay để mình gia hạn gói nhé!"
            className="rounded-xl"
          />
        </div>
      </div>

      <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose} className="rounded-xl font-bold text-xs">
          Đóng
        </Button>
        <Button
          type="button"
          disabled={isSending || selectedNames.length === 0}
          onClick={handleSend}
          className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4"
        >
          {isSending ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
          Duyệt & Gửi Mail ({selectedNames.length})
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
      <DialogContent className="w-[calc(100%-1rem)] max-w-xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-slate-900 rounded-3xl">
        <DialogHeader className="p-5 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-lg font-black text-slate-900 dark:text-white">
            <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
              <MailWarning className="w-5 h-5" />
            </span>
            <span>Admin duyệt gửi Mail nhắc chưa thanh toán ({monthLabel})</span>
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
