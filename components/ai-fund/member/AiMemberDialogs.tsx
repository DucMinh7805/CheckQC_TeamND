"use client";

import React from "react";
import { AiBankSettings, AiBillingPeriod, AiPaymentRecord } from "@/types";
import { formatBankDisplayLabel, formatVnd } from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ai-fund/AiDialog";
import { Check, Copy, Download, QrCode } from "lucide-react";
import { downloadVietQrImage } from "../AiFundShared";
import { AiDrivePreviewImage } from "../AiDrivePreviewImage";
import { AiVietQrImage } from "../AiVietQrImage";

interface AiMemberDialogsProps {
  isQrZoomOpen: boolean;
  onQrZoomChange: (open: boolean) => void;
  aiBankSettings: AiBankSettings;
  activePeriod: AiBillingPeriod | null;
  amount: number;
  transferContent: string;
  emvPayload: string;
  qrUrl: string;
  qrDataUrl: string;
  userName: string;
  copiedField: string;
  onCopy: (key: string, value: string) => void;
  receiptDialogPayment: AiPaymentRecord | null;
  onCloseReceipt: () => void;
}

export const AiMemberDialogs: React.FC<AiMemberDialogsProps> = ({
  isQrZoomOpen,
  onQrZoomChange,
  aiBankSettings,
  activePeriod,
  amount,
  transferContent,
  emvPayload,
  qrUrl,
  qrDataUrl,
  userName,
  copiedField,
  onCopy,
  receiptDialogPayment,
  onCloseReceipt,
}) => {
  const bankDisplayLabel = formatBankDisplayLabel(aiBankSettings.bankCode, aiBankSettings.bankName);

  return (
    <>
      <Dialog open={isQrZoomOpen} onOpenChange={onQrZoomChange}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-sm bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-[#1E293B]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#0C4A6E] dark:text-white flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#0284C7]" />
              <span>VietQR {bankDisplayLabel}</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200 dark:border-slate-700 flex flex-col items-center gap-2">
              <div className="w-[248px] h-[248px] rounded-2xl bg-white p-3.5 border border-slate-200 shadow-xs flex items-center justify-center">
                <AiVietQrImage
                  emvPayload={emvPayload}
                  fallbackUrl={qrUrl}
                  alt="VietQR phóng to"
                  className="w-full h-full object-contain"
                />
              </div>
              <p className="text-xs font-bold text-[#0C4A6E] dark:text-sky-300 tabular-nums">
                {formatVnd(amount)} — {aiBankSettings.accountNumber}
                {aiBankSettings.accountName ? ` (${aiBankSettings.accountName})` : ""}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 text-center">
                Nội dung: <strong>{transferContent}</strong>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onCopy("ck-zoom", transferContent)}
                className="rounded-xl text-xs font-semibold h-9"
              >
                {copiedField === "ck-zoom" ? (
                  <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 mr-1" />
                )}
                Copy nội dung
              </Button>
              <Button
                type="button"
                onClick={() =>
                  downloadVietQrImage(
                    qrDataUrl || qrUrl,
                    `VietQR_${userName || "QuyAI"}_${activePeriod?.monthLabel || ""}.png`
                  )
                }
                className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-9"
              >
                <Download className="w-3.5 h-3.5 mr-1" />
                Tải ảnh QR
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!receiptDialogPayment}
        onOpenChange={(open) => {
          if (!open) onCloseReceipt();
        }}
      >
        <DialogContent className="w-[calc(100%-1rem)] max-w-xl bg-white dark:bg-[#111827] rounded-3xl p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
              Biên lai đóng Quỹ AI — Tháng {receiptDialogPayment?.month_label}
            </DialogTitle>
          </DialogHeader>
          {receiptDialogPayment && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700 text-xs grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-500 block">Số tiền đã đóng</span>
                  <strong className="text-sm text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatVnd(receiptDialogPayment.amount)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Ngày duyệt</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {receiptDialogPayment.approved_at || "—"}
                  </strong>
                </div>
              </div>
              <AiDrivePreviewImage
                driveUrl={receiptDialogPayment.drive_url}
                fileId={receiptDialogPayment.drive_file_id}
                alt={`Biên lai ${receiptDialogPayment.month_label}`}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
