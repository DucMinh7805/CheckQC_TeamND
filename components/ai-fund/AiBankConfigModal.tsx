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
import { AiBankSettings } from "@/types";
import { Loader2, QrCode } from "lucide-react";

interface AiBankConfigModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSettings: AiBankSettings;
  onSave: (settings: AiBankSettings) => Promise<void>;
}

const AiBankConfigForm: React.FC<{
  initialSettings: AiBankSettings;
  onClose: () => void;
  onSave: (settings: AiBankSettings) => Promise<void>;
}> = ({ initialSettings, onClose, onSave }) => {
  const [form, setForm] = useState<AiBankSettings>(initialSettings);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        ...form,
        portalUrl:
          form.portalUrl?.trim() ||
          (typeof window !== "undefined" ? `${window.location.origin}/quy-ai` : ""),
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label htmlFor="qr-bank-code" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Mã ngân hàng (VietQR)
          </label>
          <Input
            id="qr-bank-code"
            value={form.bankCode}
            onChange={(e) => setForm((p) => ({ ...p, bankCode: e.target.value.toUpperCase() }))}
            placeholder="MB"
            className="rounded-xl h-10 text-[13px] font-semibold"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="qr-bank-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Tên hiển thị ngân hàng
          </label>
          <Input
            id="qr-bank-name"
            value={form.bankName}
            onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
            placeholder="MB Bank"
            className="rounded-xl h-10 text-[13px] font-semibold"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="qr-stk" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Số tài khoản
          </label>
          <Input
            id="qr-stk"
            value={form.accountNumber}
            onChange={(e) => setForm((p) => ({ ...p, accountNumber: e.target.value }))}
            className="rounded-xl h-10 text-[13px] font-semibold tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="qr-owner" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Tên chủ tài khoản (tùy chọn)
          </label>
          <Input
            id="qr-owner"
            value={form.accountName}
            onChange={(e) => setForm((p) => ({ ...p, accountName: e.target.value }))}
            placeholder="Để trống nếu không cần"
            className="rounded-xl h-10 text-[13px] font-semibold"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="qr-portal" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
          Link trang Quỹ AI (gửi kèm email nhắc)
        </label>
        <Input
          id="qr-portal"
          value={form.portalUrl || ""}
          onChange={(e) => setForm((p) => ({ ...p, portalUrl: e.target.value }))}
          placeholder="https://..."
          className="rounded-xl h-10 text-[13px]"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <Button type="button" variant="outline" onClick={onClose} className="rounded-xl text-[13px] font-semibold h-9">
          Hủy
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-[13px] font-semibold h-9 px-4"
        >
          {isSaving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
          Lưu tài khoản
        </Button>
      </div>
    </form>
  );
};

export const AiBankConfigModal: React.FC<AiBankConfigModalProps> = ({
  open,
  onOpenChange,
  initialSettings,
  onSave,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-lg p-0 overflow-hidden bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-[#1E293B]">
        <DialogHeader className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-[16px] font-bold text-slate-900 dark:text-white">
            <span className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400">
              <QrCode className="w-4 h-4" />
            </span>
            <span>Tài khoản nhận tiền (VietQR)</span>
          </DialogTitle>
        </DialogHeader>
        {open && (
          <AiBankConfigForm
            initialSettings={initialSettings}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
