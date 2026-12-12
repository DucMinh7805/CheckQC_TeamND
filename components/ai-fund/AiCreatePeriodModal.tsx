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
import { CalendarPlus, Check, Loader2, Users } from "lucide-react";
import { AiBillingPeriod, User } from "@/types";
import { buildTransferContent, formatVnd } from "@/lib/ai-fund";

interface AiCreatePeriodModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: User[];
  defaultAmount: number;
  editingPeriod?: AiBillingPeriod | null;
  onSave: (period: AiBillingPeriod) => Promise<void>;
}

const getDefaultDates = () => {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const yyyy = lastDay.getFullYear();
  const mm = String(lastDay.getMonth() + 1).padStart(2, "0");
  const dd = String(lastDay.getDate()).padStart(2, "0");
  return {
    monthLabel: `${now.getMonth() + 1}/${now.getFullYear()}`,
    dueDate: `${yyyy}-${mm}-${dd}`,
  };
};

const AiCreatePeriodForm: React.FC<{
  users: User[];
  defaultAmount: number;
  editingPeriod?: AiBillingPeriod | null;
  onClose: () => void;
  onSave: (period: AiBillingPeriod) => Promise<void>;
}> = ({ users, defaultAmount, editingPeriod, onClose, onSave }) => {
  const defaults = getDefaultDates();
  const [monthLabel, setMonthLabel] = useState<string>(
    editingPeriod?.monthLabel || defaults.monthLabel
  );
  const [defaultPackage, setDefaultPackage] = useState<string>(
    editingPeriod?.defaultPackage || "Gemini Pro"
  );
  const [amount, setAmount] = useState<string>(
    String(editingPeriod?.defaultAmount || defaultAmount || 50000)
  );
  const [dueDate, setDueDate] = useState<string>(
    editingPeriod?.dueDate || (editingPeriod ? "" : defaults.dueDate)
  );
  const [note, setNote] = useState<string>(editingPeriod?.note || "");
  const [selectedMembers, setSelectedMembers] = useState<string[]>(() =>
    editingPeriod && Array.isArray(editingPeriod.members) && editingPeriod.members.length > 0
      ? editingPeriod.members
      : users.filter((u) => u.ai_required).map((u) => u.name)
  );
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errMsg, setErrMsg] = useState<string>("");

  const toggleMember = (name: string) => {
    setSelectedMembers((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const selectAiRequiredOnly = () => {
    setSelectedMembers(users.filter((u) => u.ai_required).map((u) => u.name));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMonth = monthLabel.trim();
    if (!cleanMonth) {
      setErrMsg("Vui lòng nhập tên tháng / đợt thu (VD: 12/2026)!");
      return;
    }
    if (selectedMembers.length === 0) {
      setErrMsg("Vui lòng chọn ít nhất 1 thành viên cần đóng đợt này!");
      return;
    }

    setIsSaving(true);
    setErrMsg("");
    try {
      const period: AiBillingPeriod = {
        id: editingPeriod?.id || `PERIOD_${Date.now()}`,
        monthLabel: cleanMonth,
        defaultPackage: defaultPackage.trim() || "Gemini Pro",
        defaultAmount: Number(amount) || 50000,
        dueDate: dueDate || undefined,
        members: selectedMembers,
        status: editingPeriod?.status || "OPEN",
        createdAt: editingPeriod?.createdAt || new Date().toISOString(),
        note: note.trim(),
      };
      await onSave(period);
      onClose();
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Không thể lưu đợt thu!");
    } finally {
      setIsSaving(false);
    }
  };

  const previewTransfer = buildTransferContent(
    selectedMembers[0] || "Nhu",
    monthLabel || "12/2026"
  );

  return (
    <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
      {errMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
          {errMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
            Tháng / Nhãn đợt thu (Leader tự ghi) *
          </label>
          <Input
            value={monthLabel}
            onChange={(e) => setMonthLabel(e.target.value)}
            placeholder="VD: 12/2026 hoặc 01/2027"
            className="rounded-xl font-bold"
          />
          <p className="text-[11px] text-slate-500">
            Nội dung CK tự động:{" "}
            <span className="font-bold text-teal-700 dark:text-teal-400">{previewTransfer}</span>
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
            Gói AI mặc định
          </label>
          <Input
            value={defaultPackage}
            onChange={(e) => setDefaultPackage(e.target.value)}
            placeholder="Gemini Pro"
            className="rounded-xl font-bold"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
            Số tiền / người (VNĐ)
          </label>
          <Input
            type="number"
            min={0}
            step={1000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="rounded-xl font-bold"
          />
          <p className="text-[11px] text-slate-500">
            Hiển thị: <span className="font-bold">{formatVnd(amount)}</span>
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
            Hạn đóng (dùng để nhắc chưa thanh toán)
          </label>
          <Input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-xl font-bold"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
          Ghi chú đợt thu (tùy chọn)
        </label>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="VD: Thu tiền gói Gemini Pro tháng 12, hạn cuối tháng..."
          className="rounded-xl"
        />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-teal-600" />
            <span>Thành viên cần đóng đợt này ({selectedMembers.length}/{users.length})</span>
          </label>
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={selectAiRequiredOnly} className="h-7 text-[11px] rounded-lg font-bold">
              Theo cột Quỹ AI
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedMembers(users.map((u) => u.name))} className="h-7 text-[11px] rounded-lg font-bold">
              Chọn tất cả
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedMembers([])} className="h-7 text-[11px] rounded-lg font-bold">
              Bỏ chọn
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          {users.map((u) => {
            const checked = selectedMembers.includes(u.name);
            return (
              <button
                key={u.name}
                type="button"
                onClick={() => toggleMember(u.name)}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left text-xs transition ${
                  checked
                    ? "bg-teal-50 dark:bg-teal-950/50 border-teal-400 dark:border-teal-700 text-teal-900 dark:text-teal-200 font-bold"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate">{u.name}</p>
                  <p className="text-[10px] opacity-70 truncate">
                    {u.role}{u.ai_required ? " • Quỹ AI" : ""}
                  </p>
                </div>
                {checked && <Check className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
        <Button type="button" variant="outline" onClick={onClose} className="rounded-xl font-bold">
          Hủy
        </Button>
        <Button type="submit" disabled={isSaving} className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold px-5">
          {isSaving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
          {editingPeriod ? "Lưu thay đổi" : "Mở đợt thu ngay"}
        </Button>
      </div>
    </form>
  );
};

export const AiCreatePeriodModal: React.FC<AiCreatePeriodModalProps> = ({
  open,
  onOpenChange,
  users,
  defaultAmount,
  editingPeriod,
  onSave,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-slate-900 rounded-3xl">
        <DialogHeader className="p-5 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-lg font-black text-slate-900 dark:text-white">
            <span className="p-2 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
              <CalendarPlus className="w-5 h-5" />
            </span>
            <span>{editingPeriod ? `Cập nhật đợt thu ${editingPeriod.monthLabel}` : "Tạo & gửi đợt thu Quỹ AI mới"}</span>
          </DialogTitle>
        </DialogHeader>

        {open && (
          <AiCreatePeriodForm
            key={editingPeriod?.id || "new"}
            users={users}
            defaultAmount={defaultAmount}
            editingPeriod={editingPeriod}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
