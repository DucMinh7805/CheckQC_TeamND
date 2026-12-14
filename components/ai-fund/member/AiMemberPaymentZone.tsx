"use client";

import React from "react";
import { AiBankSettings, AiBillingPeriod } from "@/types";
import {
  ResolvedMemberPaymentRow,
  formatBankDisplayLabel,
  formatDueDateVi,
  formatVnd,
} from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Maximize2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { AiStatusBadge, downloadVietQrImage } from "../AiFundShared";
import { AiDrivePreviewImage } from "../AiDrivePreviewImage";
import { AiVietQrImage } from "../AiVietQrImage";

interface AiMemberPaymentZoneProps {
  activePeriod: AiBillingPeriod;
  myRow: ResolvedMemberPaymentRow | null;
  userName: string;
  aiBankSettings: AiBankSettings;
  transferContent: string;
  emvPayload: string;
  qrUrl: string;
  qrDataUrl: string;
  onQrDataUrlReady: (url: string) => void;
  highlightPaymentZone: boolean;
  canUploadProof: boolean;
  copiedField: string;
  onCopy: (key: string, value: string) => void;
  onOpenQrZoom: () => void;
  previewDataUrl: string;
  base64Image: string;
  note: string;
  onChangeNote: (v: string) => void;
  isSubmitting: boolean;
  feedbackMsg: { type: "ok" | "err"; text: string } | null;
  onFilePicked: (file: File | undefined | null) => void;
  onSubmitProof: (e: React.FormEvent) => void;
}

export const AiMemberPaymentZone: React.FC<AiMemberPaymentZoneProps> = ({
  activePeriod,
  myRow,
  userName,
  aiBankSettings,
  transferContent,
  emvPayload,
  qrUrl,
  qrDataUrl,
  onQrDataUrlReady,
  highlightPaymentZone,
  canUploadProof,
  copiedField,
  onCopy,
  onOpenQrZoom,
  previewDataUrl,
  base64Image,
  note,
  onChangeNote,
  isSubmitting,
  feedbackMsg,
  onFilePicked,
  onSubmitProof,
}) => {
  const bankDisplayLabel = formatBankDisplayLabel(aiBankSettings.bankCode, aiBankSettings.bankName);

  return (
    <div
      id="member-payment-zone"
      className={`bg-white dark:bg-[#111827] rounded-2xl border-2 transition-all duration-300 p-4 sm:p-5 flex flex-col justify-between gap-4 ${
        highlightPaymentZone
          ? "border-[#0284C7] ring-4 ring-[#0284C7]/20 shadow-lg"
          : "border-[#BAE6FD] dark:border-[#1D4ED8]/50 shadow-[0_4px_18px_rgba(2,132,199,0.08)]"
      }`}
    >
      {!myRow ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-3 space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500">
            <Bell className="w-6 h-6" />
          </div>
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Không có khoản thu đợt này
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Tài khoản <strong>{userName}</strong> không thuộc danh sách tham gia Quỹ AI đợt Tháng{" "}
            {activePeriod.monthLabel}.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#F0F9FF] via-[#F8FAFC] to-white dark:from-[#172554]/50 dark:via-[#172033] dark:to-[#111827] border border-sky-200/80 dark:border-sky-900/70">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
                Không gian chuyển tiền
              </span>
              <AiStatusBadge status={myRow.status} />
            </div>
            <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100 mt-1">
              Phiếu đóng tiền Tháng {activePeriod.monthLabel}
            </h2>
            <div className="flex items-baseline justify-between gap-2 mt-2">
              <div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Số tiền cần đóng ({myRow.packageName})
                </span>
                <span className="text-[28px] font-extrabold text-[#0C4A6E] dark:text-white tabular-nums tracking-tight leading-tight block">
                  {formatVnd(myRow.amount)}
                </span>
              </div>
              {activePeriod.dueDate && (
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  Hạn {formatDueDateVi(activePeriod.dueDate)}
                </span>
              )}
            </div>
          </div>

          {myRow.status === "PAID" ? (
            <div className="space-y-3.5">
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                  <span>Đã xác nhận đóng quỹ</span>
                </div>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Duyệt bởi <strong>{myRow.payment?.approved_by || "Admin"}</strong> lúc{" "}
                  {myRow.payment?.approved_at || "—"}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Mail biên lai:{" "}
                  <strong>
                    {myRow.payment?.receipt_status === "SENT" ? "Đã gửi qua Email" : "Đã ghi nhận"}
                  </strong>
                </p>
              </div>
              {myRow.payment?.drive_url && (
                <AiDrivePreviewImage
                  driveUrl={myRow.payment.drive_url}
                  fileId={myRow.payment.drive_file_id}
                  alt={`Biên lai ${activePeriod.monthLabel}`}
                  className="w-full max-h-[240px] object-contain rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033]"
                />
              )}

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-[#F8FAFC] dark:bg-[#172033] divide-y divide-slate-200/70 dark:divide-slate-700/70 text-xs">
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Kênh nhận quỹ</span>
                  <span className="font-bold text-slate-900 dark:text-white text-right">
                    {bankDisplayLabel} — {aiBankSettings.accountNumber}
                  </span>
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Nội dung ghi nhận</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {transferContent}
                  </span>
                </div>
                {myRow.payment?.id && (
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Mã biên lai</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums truncate">
                      {myRow.payment.id}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {myRow.status === "PENDING" && (
                <div className="p-3 rounded-2xl bg-amber-50/85 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div>
                      <p className="font-bold">Đã nộp bill lúc {myRow.payment?.submitted_at || "—"}</p>
                      <p className="opacity-90 mt-0.5">
                        Đang chờ Admin duyệt. Có thể gửi lại ảnh khác ở Bước 2 nếu cần bổ sung.
                      </p>
                    </div>
                  </div>
                  {myRow.payment?.drive_url && (
                    <AiDrivePreviewImage
                      driveUrl={myRow.payment.drive_url}
                      fileId={myRow.payment.drive_file_id}
                      alt={`Minh chứng đã nộp ${activePeriod.monthLabel}`}
                      className="w-full max-h-[160px] object-contain rounded-xl border border-amber-200 dark:border-amber-700 bg-white dark:bg-slate-900"
                    />
                  )}
                </div>
              )}

              {myRow.status === "REJECTED" && (
                <div className="p-3 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                  <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Minh chứng cần gửi lại</p>
                    <p className="mt-0.5">{myRow.payment?.note || "Ảnh chưa khớp / chưa rõ."}</p>
                  </div>
                </div>
              )}

              {/* Bước 1: VietQR */}
              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700/80 flex flex-col items-center gap-2.5">
                <div className="w-full flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0C4A6E] dark:text-sky-300">
                    Bước 1: Chuyển khoản VietQR
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {bankDisplayLabel}
                  </span>
                </div>
                <div className="w-[208px] h-[208px] rounded-2xl bg-white p-3 border border-slate-200 flex items-center justify-center overflow-hidden shadow-xs">
                  <AiVietQrImage
                    emvPayload={emvPayload}
                    fallbackUrl={qrUrl}
                    alt={`VietQR đóng quỹ ${activePeriod.monthLabel}`}
                    className="w-full h-full object-contain"
                    onDataUrlReady={onQrDataUrlReady}
                  />
                </div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 text-center">
                  Quét mã QR hoặc tải ảnh QR về để mở bằng App Ngân hàng / MoMo
                </p>
                <div className="grid grid-cols-2 gap-2 w-full">
                  <button
                    type="button"
                    onClick={onOpenQrZoom}
                    className="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#0284C7]" />
                    Phóng to QR
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadVietQrImage(
                        qrDataUrl || qrUrl,
                        `VietQR_${userName || "QuyAI"}_${activePeriod.monthLabel}.png`
                      )
                    }
                    className="h-8 px-2.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/50 hover:bg-sky-100 text-xs font-semibold text-[#0369A1] dark:text-sky-300 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải ảnh QR
                  </button>
                </div>
              </div>

              {/* Thông tin CK */}
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Ngân hàng / Ví</span>
                  <span className="font-bold text-slate-900 dark:text-white text-right">
                    {bankDisplayLabel}
                    {aiBankSettings.accountName ? ` — ${aiBankSettings.accountName}` : ""}
                  </span>
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">STK</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {aiBankSettings.accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopy("stk", aiBankSettings.accountNumber)}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer inline-flex items-center gap-1"
                    >
                      {copiedField === "stk" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      Sao chép
                    </button>
                  </div>
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Số tiền</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatVnd(myRow.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopy("amt", String(myRow.amount))}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer inline-flex items-center gap-1"
                    >
                      {copiedField === "amt" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      Sao chép
                    </button>
                  </div>
                </div>
                <div className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                  <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Nội dung CK</span>
                  <div className="flex items-center justify-between sm:justify-end gap-2 min-w-0">
                    <span className="font-bold text-slate-900 dark:text-white break-all sm:truncate">
                      {transferContent}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopy("ck", transferContent)}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer inline-flex items-center gap-1 flex-shrink-0"
                    >
                      {copiedField === "ck" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      Sao chép
                    </button>
                  </div>
                </div>
              </div>

              {/* Bước 2: Upload proof */}
              {canUploadProof && (
                <form
                  onSubmit={onSubmitProof}
                  className="p-3.5 rounded-2xl bg-[#F0F9FF]/60 dark:bg-[#172033] border border-sky-200/80 dark:border-slate-700 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0C4A6E] dark:text-sky-300">
                      Bước 2: Nộp ảnh minh chứng
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Lưu Drive Tháng {activePeriod.monthLabel}
                    </span>
                  </div>

                  {feedbackMsg && (
                    <div
                      className={`p-2.5 rounded-xl border text-xs font-semibold ${
                        feedbackMsg.type === "ok"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
                          : "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300"
                      }`}
                    >
                      {feedbackMsg.text}
                    </div>
                  )}

                  <label className="block cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        onFilePicked(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    <div className="p-3.5 rounded-xl border border-dashed border-[#0284C7]/50 dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-[#0284C7] transition text-center space-y-1.5">
                      {previewDataUrl ? (
                        <div className="space-y-1.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewDataUrl}
                            alt="Xem trước ảnh bill"
                            className="max-h-36 mx-auto rounded-lg object-contain"
                          />
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] dark:text-sky-400">
                            <ImagePlus className="w-3.5 h-3.5" /> Bấm để đổi ảnh khác
                          </span>
                        </div>
                      ) : (
                        <>
                          <UploadCloud className="w-5 h-5 text-[#0284C7] dark:text-sky-400 mx-auto" />
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            Chọn ảnh bill từ máy hoặc dán (Ctrl + V)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Hỗ trợ chụp màn hình giao dịch JPG / PNG
                          </p>
                        </>
                      )}
                    </div>
                  </label>

                  {previewDataUrl && (
                    <Input
                      value={note}
                      onChange={(e) => onChangeNote(e.target.value)}
                      placeholder="Ghi chú thêm (nếu có)..."
                      className="rounded-xl h-8 text-xs bg-white dark:bg-slate-900"
                    />
                  )}

                  <Button
                    type="submit"
                    disabled={isSubmitting || !base64Image}
                    className="w-full rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[13px] h-10"
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                    {isSubmitting ? "Đang tải lên Drive..." : "Gửi ảnh xác nhận thanh toán"}
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
