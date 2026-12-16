"use client";

import React, { useState, useId } from "react";
import { AiBankSettings } from "@/types";
import {
  ResolvedMemberPaymentRow,
  buildTransferContent,
  formatBankDisplayLabel,
  formatVnd,
} from "@/lib/ai-fund";
import { useAiFundNavigation } from "@/lib/use-ai-fund-navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ai-fund/AiDialog";
import {
  CheckCircle2,
  FileText,
  Loader2,
  Mail,
  Maximize2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { AiAvatar, AiRoleBadge, AiStatusBadge } from "./AiFundShared";
import { AiDrivePreviewImage } from "./AiDrivePreviewImage";

interface AiQuickReviewPanelProps {
  row: ResolvedMemberPaymentRow | null;
  monthLabel: string;
  bankSettings: AiBankSettings;
  onApprove: (params: {
    row: ResolvedMemberPaymentRow;
    amount: number;
    note: string;
    sendReceipt: boolean;
  }) => Promise<void>;
  onReject: (params: {
    row: ResolvedMemberPaymentRow;
    reason: string;
  }) => Promise<void>;
  onResetToUnpaid: (row: ResolvedMemberPaymentRow) => Promise<void>;
}

const AiQuickReviewBody: React.FC<{
  row: ResolvedMemberPaymentRow;
  monthLabel: string;
  bankSettings: AiBankSettings;
  onApprove: AiQuickReviewPanelProps["onApprove"];
  onReject: AiQuickReviewPanelProps["onReject"];
  onResetToUnpaid: AiQuickReviewPanelProps["onResetToUnpaid"];
}> = ({
  row,
  monthLabel,
  bankSettings,
  onApprove,
  onReject,
  onResetToUnpaid,
}) => {
  const [amountInput, setAmountInput] = useState<string>(String(row.amount || 0));
  const [noteInput, setNoteInput] = useState<string>(row.payment?.note || "");
  const [sendReceipt, setSendReceipt] = useState<boolean>(row.status !== "PAID");
  const [showRejectBox, setShowRejectBox] = useState<boolean>(false);
  const [rejectReason, setRejectReason] = useState<string>("");
  const [busy, setBusy] = useState<"approve" | "reject" | "reset" | null>(null);
  const [errMsg, setErrMsg] = useState<string>("");
  const navigation = useAiFundNavigation();
  const zoomScreen = useId();
  const isZoomOpen = navigation.active === zoomScreen;
  const setIsZoomOpen = (open: boolean) => navigation.setOpen(zoomScreen, open);

  const transferContent = buildTransferContent(row.memberName, monthLabel);

  const handleApprove = async () => {
    setBusy("approve");
    setErrMsg("");
    try {
      await onApprove({
        row,
        amount: Number(amountInput) || row.amount,
        note: noteInput.trim(),
        sendReceipt,
      });
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Lỗi duyệt thanh toán!");
    } finally {
      setBusy(null);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      setErrMsg("Vui lòng nhập lý do từ chối để gửi cho thành viên.");
      return;
    }
    setBusy("reject");
    setErrMsg("");
    try {
      await onReject({ row, reason: rejectReason.trim() });
      setShowRejectBox(false);
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Lỗi khi từ chối!");
    } finally {
      setBusy(null);
    }
  };

  const handleReset = async () => {
    setBusy("reset");
    setErrMsg("");
    try {
      await onResetToUnpaid(row);
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Lỗi đặt lại trạng thái!");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col flex-1 justify-between gap-4">
      <div className="space-y-3.5">
        {/* Selected user header */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <AiAvatar name={row.memberName} active={row.status === "PENDING"} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-[15px] text-slate-900 dark:text-white truncate">
                  {row.memberName}
                </span>
                <AiRoleBadge role={row.role} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {row.payment?.submitted_at
                  ? `Gửi bill lúc ${row.payment.submitted_at}`
                  : "Chưa gửi ảnh minh chứng"}
              </p>
            </div>
          </div>
          <AiStatusBadge status={row.status} />
        </div>

        {/* Transfer verification info box */}
        <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Số tiền chuyển</span>
            <span className="font-bold text-[14px] text-[#0284C7] dark:text-sky-400 tabular-nums">
              {formatVnd(amountInput)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Nội dung CK</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 text-right truncate">
              {transferContent}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Tài khoản nhận</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums text-right">
              {formatBankDisplayLabel(bankSettings.bankCode, bankSettings.bankName)} - {bankSettings.accountNumber}
            </span>
          </div>
        </div>

        {row.expectedAmount !== undefined &&
          row.expectedAmount > 0 &&
          row.amount !== row.expectedAmount && (
            <div className="p-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex items-center justify-between gap-2 text-[11px]">
              <div className="text-amber-900 dark:text-amber-200 min-w-0">
                <p className="font-bold">Đang ghi theo mức cũ: {formatVnd(row.amount)}</p>
                <p className="text-amber-700 dark:text-amber-300">
                  Mức gói hiện tại: <strong>{formatVnd(row.expectedAmount)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAmountInput(String(row.expectedAmount))}
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap cursor-pointer flex-shrink-0"
              >
                Khớp {formatVnd(row.expectedAmount)}
              </button>
            </div>
          )}

        {errMsg && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            {errMsg}
          </div>
        )}

        {/* Bill proof preview */}
        {row.payment?.drive_url ? (
          <div className="relative rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] p-2">
            <button
              type="button"
              onClick={() => setIsZoomOpen(true)}
              className="absolute top-3.5 right-3.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50 transition cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Phóng to</span>
            </button>
            <AiDrivePreviewImage
              driveUrl={row.payment.drive_url}
              fileId={row.payment.drive_file_id}
              alt={`Ảnh bill của ${row.memberName}`}
              className="w-full h-[215px] object-contain rounded-xl bg-white dark:bg-slate-900"
            />
          </div>
        ) : (
          <div className="p-5 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] text-center space-y-1.5">
            <FileText className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Chưa có ảnh chuyển khoản
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Admin có thể xác nhận đã thu trực tiếp bằng tiền mặt hoặc chuyển khoản.
            </p>
          </div>
        )}

        {/* Quick editable amount & note */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Số tiền chốt
            </label>
            <Input
              type="number"
              min={0}
              step={1000}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="h-8 text-xs font-semibold tabular-nums rounded-xl bg-white dark:bg-slate-900"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Ghi chú
            </label>
            <Input
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Ghi chú biên lai..."
              className="h-8 text-xs rounded-xl bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={sendReceipt}
            onChange={(e) => setSendReceipt(e.target.checked)}
            className="rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
          />
          <Mail className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400 flex-shrink-0" />
          <span className="truncate">Gửi Email biên lai ({row.memberEmail || "chưa có mail"})</span>
        </label>

        {row.status === "PAID" && row.payment?.approved_at && (
          <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300">
            Đã duyệt bởi <strong>{row.payment.approved_by || "Admin"}</strong> lúc {row.payment.approved_at} — Mail:{" "}
            <strong>{row.payment.receipt_status === "SENT" ? "Đã gửi" : "Chưa gửi"}</strong>
          </div>
        )}

        {showRejectBox && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2">
            <label className="text-xs font-semibold text-rose-800 dark:text-rose-300 block">
              Lý do từ chối
            </label>
            <Input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="VD: Ảnh mờ / Chưa đúng số tiền..."
              className="h-8 text-xs rounded-lg bg-white dark:bg-slate-900"
            />
            <div className="flex justify-end gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowRejectBox(false)}
                className="h-7 text-xs rounded-lg"
              >
                Hủy
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!!busy}
                onClick={handleReject}
                className="h-7 text-xs rounded-lg bg-rose-600 hover:bg-rose-700 text-white"
              >
                {busy === "reject" && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                Xác nhận từ chối
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Buttons */}
      <div className="pt-2 space-y-2">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            disabled={!!busy}
            onClick={handleApprove}
            className="flex-1 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[13px] h-10"
          >
            {busy === "approve" ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
            )}
            {row.status === "PAID"
              ? sendReceipt
                ? "Cập nhật & Gửi biên lai"
                : "Cập nhật số tiền / ghi chú"
              : "Xác nhận đã đóng"}
          </Button>

          {row.payment && row.status !== "REJECTED" && !showRejectBox && (
            <Button
              type="button"
              variant="outline"
              disabled={!!busy}
              onClick={() => setShowRejectBox(true)}
              className="rounded-xl border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold text-[13px] h-10 px-3.5"
            >
              <XCircle className="w-4 h-4 mr-1" />
              Từ chối
            </Button>
          )}
        </div>

        {row.payment && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!!busy}
            onClick={handleReset}
            className="w-full h-8 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-xl"
          >
            {busy === "reset" ? (
              <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5 mr-1" />
            )}
            Đặt lại trạng thái chưa đóng
          </Button>
        )}
      </div>

      {/* Lightbox zoom dialog */}
      <Dialog open={isZoomOpen} onOpenChange={setIsZoomOpen}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-3xl bg-white dark:bg-[#111827] rounded-3xl p-4">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-900 dark:text-white">
              Ảnh chuyển khoản — {row.memberName} ({monthLabel})
            </DialogTitle>
          </DialogHeader>
          {row.payment?.drive_url && (
            <AiDrivePreviewImage
              driveUrl={row.payment.drive_url}
              fileId={row.payment.drive_file_id}
              alt={`Ảnh bill phóng to của ${row.memberName}`}
              className="w-full max-h-[75vh] object-contain rounded-2xl bg-slate-50 dark:bg-slate-900"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export const AiQuickReviewPanel: React.FC<AiQuickReviewPanelProps> = (props) => {
  const { row, monthLabel, bankSettings, onApprove, onReject, onResetToUnpaid } = props;

  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-5 flex flex-col h-full">
      <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
        <FileText className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
        <h2 className="text-[14px] font-bold text-[#0C4A6E] dark:text-slate-100">
          Khung Xem Bill &amp; Duyệt Nhanh
        </h2>
      </div>

      {!row ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 text-slate-400 space-y-2">
          <FileText className="w-8 h-8 opacity-40" />
          <p className="text-xs font-medium">
            Chọn một thành viên ở danh sách bên trái để xem ảnh bill và xác nhận nhanh.
          </p>
        </div>
      ) : (
        <AiQuickReviewBody
          key={`${monthLabel}-${row.memberName}-${row.payment?.id || "empty"}-${row.status}-${row.amount}`}
          row={row}
          monthLabel={monthLabel}
          bankSettings={bankSettings}
          onApprove={onApprove}
          onReject={onReject}
          onResetToUnpaid={onResetToUnpaid}
        />
      )}
    </div>
  );
};
