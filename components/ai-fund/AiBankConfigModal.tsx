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
import { AiBankSettings } from "@/types";
import {
  VIETQR_BANK_PRESETS,
  buildEmvVietQrPayload,
  buildVietQrUrl,
  formatBankDisplayLabel,
  normalizeVietQrBankCode,
} from "@/lib/ai-fund";
import { Loader2, QrCode } from "lucide-react";
import { AiVietQrImage } from "./AiVietQrImage";
import { clearAiDraft, useAiDraftState } from "@/lib/use-ai-draft";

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
  const [form, setForm] = useAiDraftState<AiBankSettings>("bank", "settings", () => ({
    ...initialSettings,
    bankCode: normalizeVietQrBankCode(initialSettings.bankCode),
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const previewEmvPayload = buildEmvVietQrPayload({
    bankCode: form.bankCode,
    accountNumber: form.accountNumber,
    amount: 44000,
    addInfo: "Ten - Tien AI T12/2026",
    rawQrTemplate: form.rawQrTemplate,
  });

  const previewQrUrl = buildVietQrUrl({
    bankCode: form.bankCode,
    accountNumber: form.accountNumber,
    accountName: form.accountName,
    amount: 44000,
    addInfo: "Ten - Tien AI T12/2026",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      const normalizedCode = normalizeVietQrBankCode(form.bankCode);
      await onSave({
        ...form,
        bankCode: normalizedCode,
        accountNumber: form.accountNumber.replace(/\s+/g, "").trim(),
        rawQrTemplate: form.rawQrTemplate?.trim() || "",
        portalUrl:
          form.portalUrl?.trim() ||
          (typeof window !== "undefined" ? `${window.location.origin}/quy-ai` : ""),
      });
      clearAiDraft("bank");
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Không thể lưu tài khoản nhận tiền.");
    } finally {
      setIsSaving(false);
    }
  };

  const matchedPreset = VIETQR_BANK_PRESETS.find(
    (b) => b.code === normalizeVietQrBankCode(form.bankCode)
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <div className="space-y-1.5">
          <label htmlFor="qr-bank-preset" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
            Chọn nhanh ngân hàng / Ví chuẩn VietQR
          </label>
          <select
            id="qr-bank-preset"
            value={matchedPreset?.code || "CUSTOM"}
            onChange={(e) => {
              const preset = VIETQR_BANK_PRESETS.find((b) => b.code === e.target.value);
              if (preset) {
                setForm((p) => ({
                  ...p,
                  bankCode: preset.code,
                  bankName: preset.name,
                  rawQrTemplate: preset.code === "MOMO" ? p.rawQrTemplate : "",
                }));
              }
            }}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-[#0284C7]"
          >
            {VIETQR_BANK_PRESETS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.code} — {b.shortName} (BIN {b.bin})
              </option>
            ))}
            {!matchedPreset && <option value="CUSTOM">Ngân hàng khác ({form.bankCode})</option>}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="qr-bank-code" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              Mã ngân hàng / BIN (VietQR)
            </label>
            <Input
              id="qr-bank-code"
              value={form.bankCode}
              onChange={(e) => setForm((p) => ({ ...p, bankCode: e.target.value.toUpperCase() }))}
              placeholder="MOMO"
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
              placeholder="Ví MoMo"
              className="rounded-xl h-10 text-[13px] font-semibold"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="qr-stk" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              Số tài khoản / SĐT nhận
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
              placeholder="VD: NGUYEN DUC MINH"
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

        {/* Live QR check */}
        <div className="p-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700 flex items-center gap-3.5">
          <div className="w-20 h-20 rounded-xl bg-white p-1.5 border border-slate-200 flex-shrink-0 flex items-center justify-center">
            <AiVietQrImage
              emvPayload={previewEmvPayload}
              fallbackUrl={previewQrUrl}
              alt="Xem thử VietQR"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="text-xs space-y-0.5 min-w-0">
            <p className="font-bold text-slate-900 dark:text-white">Xem thử mã VietQR chuẩn EMVCo</p>
            <p className="text-slate-600 dark:text-slate-300 truncate">
              {formatBankDisplayLabel(form.bankCode, form.bankName)} — {form.accountNumber || "—"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Mã QR được tạo trực tiếp theo chuẩn EMVCo nền trắng, không đè logo che điểm quét.
            </p>
          </div>
        </div>
      </div>

      <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <Button type="button" variant="outline" onClick={() => { clearAiDraft("bank"); onClose(); }} className="rounded-xl text-[13px] font-semibold h-9">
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
      <DialogContent className="w-[calc(100%-1rem)] max-w-lg max-h-[90vh] !flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-[#1E293B]">
        <DialogHeader className="shrink-0 px-4 sm:px-5 py-4 border-b border-slate-100 dark:border-slate-800">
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
