"use client";

import React, { useMemo, useState } from "react";
import { AiBankSettings, AiBillingPeriod } from "@/types";
import {
  ResolvedMemberPaymentRow,
  buildEmvVietQrPayload,
  buildTransferContent,
  buildVietQrUrl,
  formatBankDisplayLabel,
  formatVnd,
} from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ai-fund/AiDialog";
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  QrCode,
  UploadCloud,
} from "lucide-react";
import { downloadVietQrImage } from "../AiFundShared";
import { AiVietQrImage } from "../AiVietQrImage";

interface AiAdminQrUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activePeriod: AiBillingPeriod | null;
  memberRows: ResolvedMemberPaymentRow[];
  qrMemberName: string;
  onChangeMemberName: (name: string) => void;
  bankSettings: AiBankSettings;
  fallbackMemberName: string;
  proofPreview: string;
  proofBase64: string;
  proofNote: string;
  onChangeNote: (note: string) => void;
  isSubmitting: boolean;
  onPickProof: (file: File | undefined | null) => void;
  onSubmitProof: (targetRow: ResolvedMemberPaymentRow) => void;
}

export const AiAdminQrUploadModal: React.FC<AiAdminQrUploadModalProps> = ({
  open,
  onOpenChange,
  activePeriod,
  memberRows,
  qrMemberName,
  onChangeMemberName,
  bankSettings,
  fallbackMemberName,
  proofPreview,
  proofBase64,
  proofNote,
  onChangeNote,
  isSubmitting,
  onPickProof,
  onSubmitProof,
}) => {
  const [copiedQrField, setCopiedQrField] = useState<string>("");
  const [adminQrDataUrl, setAdminQrDataUrl] = useState<string>("");

  const selectedQrRow = useMemo(() => {
    if (memberRows.length === 0) return null;
    const match = memberRows.find(
      (r) => r.memberName.toLowerCase() === qrMemberName.trim().toLowerCase()
    );
    return match || memberRows[0];
  }, [memberRows, qrMemberName]);

  const activeQrContent = useMemo(() => {
    const mName = selectedQrRow?.memberName || fallbackMemberName || "ThanhVien";
    return buildTransferContent(mName, activePeriod?.monthLabel || "12/2026");
  }, [selectedQrRow, fallbackMemberName, activePeriod]);

  const bankDisplayLabel = formatBankDisplayLabel(bankSettings.bankCode, bankSettings.bankName);

  const activeQrEmvPayload = useMemo(() => {
    return buildEmvVietQrPayload({
      bankCode: bankSettings.bankCode,
      accountNumber: bankSettings.accountNumber,
      amount: selectedQrRow?.amount || 0,
      addInfo: activeQrContent,
      rawQrTemplate: bankSettings.rawQrTemplate,
    });
  }, [bankSettings, selectedQrRow, activeQrContent]);

  const activeQrUrl = useMemo(() => {
    return buildVietQrUrl({
      bankCode: bankSettings.bankCode,
      accountNumber: bankSettings.accountNumber,
      accountName: bankSettings.accountName,
      amount: selectedQrRow?.amount || 0,
      addInfo: activeQrContent,
    });
  }, [bankSettings, selectedQrRow, activeQrContent]);

  const copyQrField = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedQrField(key);
      setTimeout(() => setCopiedQrField(""), 1800);
    } catch {}
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-md max-h-[92vh] !flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-[#1E293B]">
        <DialogHeader className="shrink-0 px-4 sm:px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-[16px] font-bold text-slate-900 dark:text-white">
            <span className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400">
              <QrCode className="w-4 h-4" />
            </span>
            <span>VietQR &amp; Nộp minh chứng</span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {memberRows.length > 0 && (
            <div className="space-y-1">
              <label
                htmlFor="admin-qr-member-select"
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 block"
              >
                Tạo mã QR cho thành viên
              </label>
              <select
                id="admin-qr-member-select"
                value={selectedQrRow?.memberName || ""}
                onChange={(e) => onChangeMemberName(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] text-xs font-semibold text-slate-900 dark:text-white outline-none"
              >
                {memberRows.map((r) => (
                  <option key={r.memberName} value={r.memberName}>
                    {r.memberName} — {formatVnd(r.amount)} (
                    {r.status === "PAID" ? "Đã đóng" : r.status === "PENDING" ? "Chờ duyệt" : "Chưa đóng"})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700 flex flex-col items-center gap-2.5">
            <div className="w-[210px] h-[210px] rounded-2xl bg-white p-3 border border-slate-200 shadow-xs flex items-center justify-center">
              <AiVietQrImage
                emvPayload={activeQrEmvPayload}
                fallbackUrl={activeQrUrl}
                alt="VietQR Quỹ AI"
                className="w-full h-full object-contain"
                onDataUrlReady={setAdminQrDataUrl}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                downloadVietQrImage(
                  adminQrDataUrl || activeQrUrl,
                  `VietQR_${selectedQrRow?.memberName || "QuyAI"}_${activePeriod?.monthLabel || ""}.png`
                )
              }
              className="rounded-xl h-8 px-3 text-xs font-semibold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <Download className="w-3.5 h-3.5 mr-1.5 text-[#0284C7]" />
              Tải ảnh QR về máy
            </Button>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-slate-500">Ngân hàng / Ví</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {bankDisplayLabel}
                {bankSettings.accountName ? ` — ${bankSettings.accountName}` : ""}
              </span>
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-slate-500">STK</span>
              <button
                type="button"
                onClick={() => copyQrField("stk", bankSettings.accountNumber)}
                className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white tabular-nums cursor-pointer"
              >
                <span>{bankSettings.accountNumber}</span>
                {copiedQrField === "stk" ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 text-[#0284C7]" />
                )}
              </button>
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-slate-500">Số tiền</span>
              <button
                type="button"
                onClick={() => copyQrField("amt", String(selectedQrRow?.amount || 0))}
                className="inline-flex items-center gap-1.5 font-bold text-[#0C4A6E] dark:text-sky-300 tabular-nums cursor-pointer"
              >
                <span>{formatVnd(selectedQrRow?.amount || 0)}</span>
                {copiedQrField === "amt" ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 text-[#0284C7]" />
                )}
              </button>
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-slate-500 whitespace-nowrap">Nội dung CK</span>
              <button
                type="button"
                onClick={() => copyQrField("ck", activeQrContent)}
                className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white truncate cursor-pointer"
              >
                <span className="truncate">{activeQrContent}</span>
                {copiedQrField === "ck" ? (
                  <Check className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 text-[#0284C7] flex-shrink-0" />
                )}
              </button>
            </div>
          </div>

          {selectedQrRow && selectedQrRow.status !== "PAID" && activePeriod?.status !== "CLOSED" && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Nộp ảnh minh chứng cho {selectedQrRow.memberName} lên Drive
              </p>
              <label className="block cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    onPickProof(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
                <div className="p-3 rounded-xl border border-dashed border-[#0284C7]/50 bg-[#F0F9FF]/60 dark:bg-[#172033] text-center space-y-1">
                  {proofPreview ? (
                    <div className="space-y-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={proofPreview} alt="Bill" className="max-h-32 mx-auto rounded-lg object-contain" />
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7]">
                        <ImagePlus className="w-3.5 h-3.5" /> Chọn ảnh khác
                      </span>
                    </div>
                  ) : (
                    <>
                      <UploadCloud className="w-5 h-5 text-[#0284C7] mx-auto" />
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        Chọn ảnh chuyển khoản từ máy
                      </p>
                    </>
                  )}
                </div>
              </label>

              {proofPreview && (
                <Input
                  value={proofNote}
                  onChange={(e) => onChangeNote(e.target.value)}
                  placeholder="Ghi chú (nếu có)..."
                  className="rounded-xl h-8 text-xs"
                />
              )}

              <Button
                type="button"
                disabled={!proofBase64 || isSubmitting}
                onClick={() => onSubmitProof(selectedQrRow)}
                className="w-full rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-9"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Gửi minh chứng lên Drive
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
