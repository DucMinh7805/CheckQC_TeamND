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
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Loader2, Mail, RotateCcw, XCircle } from "lucide-react";
import { ResolvedMemberPaymentRow, formatVnd } from "@/lib/ai-fund";
import { AiDrivePreviewImage } from "./AiDrivePreviewImage";

interface AiProofReviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  row: ResolvedMemberPaymentRow | null;
  monthLabel: string;
  adminName: string;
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

const AiProofReviewInner: React.FC<{
  row: ResolvedMemberPaymentRow;
  onClose: () => void;
  onApprove: AiProofReviewModalProps["onApprove"];
  onReject: AiProofReviewModalProps["onReject"];
  onResetToUnpaid: AiProofReviewModalProps["onResetToUnpaid"];
}> = ({ row, onClose, onApprove, onReject, onResetToUnpaid }) => {
  const [amount, setAmount] = useState<string>(String(row.amount || 50000));
  const [note, setNote] = useState<string>(row.payment?.note || "");
  const [rejectReason, setRejectReason] = useState<string>("");
  const [showRejectBox, setShowRejectBox] = useState<boolean>(false);
  const [sendReceipt, setSendReceipt] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<"approve" | "reject" | "reset" | null>(null);
  const [errMsg, setErrMsg] = useState<string>("");

  const handleApprove = async () => {
    setBusyAction("approve");
    setErrMsg("");
    try {
      await onApprove({
        row,
        amount: Number(amount) || row.amount,
        note: note.trim(),
        sendReceipt,
      });
      onClose();
    } catch (e: unknown) {
      setErrMsg(e instanceof Error ? e.message : "Lỗi khi duyệt thanh toán!");
    } finally {
      setBusyAction(null);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      setErrMsg("Vui lòng nhập lý do từ chối để thành viên biết và nộp lại!");
      return;
    }
    setBusyAction("reject");
    setErrMsg("");
    try {
      await onReject({ row, reason: rejectReason.trim() });
      onClose();
    } catch (e: unknown) {
      setErrMsg(e instanceof Error ? e.message : "Lỗi khi từ chối minh chứng!");
    } finally {
      setBusyAction(null);
    }
  };

  const handleReset = async () => {
    setBusyAction("reset");
    setErrMsg("");
    try {
      await onResetToUnpaid(row);
      onClose();
    } catch (e: unknown) {
      setErrMsg(e instanceof Error ? e.message : "Lỗi đặt lại trạng thái!");
    } finally {
      setBusyAction(null);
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

        {row.payment?.drive_url ? (
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
              Ảnh minh chứng đã lưu trên Google Drive (Nộp lúc: {row.payment.submitted_at || "—"})
            </p>
            <AiDrivePreviewImage
              driveUrl={row.payment.drive_url}
              fileId={row.payment.drive_file_id}
              alt={`Minh chứng ${row.memberName}`}
            />
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
            Thành viên chưa tải ảnh minh chứng lên. Admin có thể xác nhận đã nhận tiền trực tiếp ở bên dưới.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
              Số tiền xác nhận ({formatVnd(amount)})
            </label>
            <Input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-xl font-bold"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
              Ghi chú biên lai
            </label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Đã nhận CK MB Bank"
              className="rounded-xl"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={sendReceipt}
            onChange={(e) => setSendReceipt(e.target.checked)}
            className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          <Mail className="w-3.5 h-3.5 text-teal-600" />
          <span>Tự động gửi Email Biên lai thanh toán tới {row.memberEmail || "(chưa có email)"}</span>
        </label>

        {showRejectBox && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2.5">
            <label className="text-xs font-extrabold text-rose-800 dark:text-rose-300 block">
              Lý do từ chối minh chứng (sẽ gửi qua Mail cho thành viên):
            </label>
            <Input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="VD: Ảnh bị mờ / Sai số tiền / Chưa thấy nội dung chuyển khoản..."
              className="rounded-xl bg-white dark:bg-slate-900"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowRejectBox(false)} className="rounded-xl text-xs font-bold">
                Đóng
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!!busyAction}
                onClick={handleReject}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                {busyAction === "reject" && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                Xác nhận Từ chối & Gửi Mail
              </Button>
            </div>
          </div>
        )}

        {row.status === "PAID" && row.payment?.approved_at && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
            Đã duyệt bởi <strong>{row.payment.approved_by || "Admin"}</strong> lúc{" "}
            <strong>{row.payment.approved_at}</strong> • Mail biên lai:{" "}
            <strong>{row.payment.receipt_status === "SENT" ? "Đã gửi" : "Chưa gửi"}</strong>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {row.payment && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!!busyAction}
              onClick={handleReset}
              className="rounded-xl text-xs font-bold text-slate-600"
            >
              {busyAction === "reset" ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
              )}
              Đặt lại chưa đóng
            </Button>
          )}
          {row.payment && row.status !== "REJECTED" && !showRejectBox && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!!busyAction}
              onClick={() => setShowRejectBox(true)}
              className="rounded-xl text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50"
            >
              <XCircle className="w-3.5 h-3.5 mr-1" />
              Từ chối ảnh
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <Button type="button" variant="ghost" onClick={onClose} className="rounded-xl text-xs font-bold">
            Đóng
          </Button>
          <Button
            type="button"
            disabled={!!busyAction}
            onClick={handleApprove}
            className="rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs px-4"
          >
            {busyAction === "approve" ? (
              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
            )}
            {row.status === "PAID" ? "Cập nhật & Gửi lại biên lai" : "Duyệt Đã đóng & Gửi biên lai"}
          </Button>
        </div>
      </div>
    </>
  );
};

export const AiProofReviewModal: React.FC<AiProofReviewModalProps> = ({
  open,
  onOpenChange,
  row,
  monthLabel,
  onApprove,
  onReject,
  onResetToUnpaid,
}) => {
  if (!row) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-2xl max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-slate-900 rounded-3xl">
        <DialogHeader className="p-5 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center justify-between gap-3 pr-8">
            <div>
              <span className="text-lg font-black text-slate-900 dark:text-white">
                {row.memberName} — Đợt {monthLabel}
              </span>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                {row.packageName} • {row.memberEmail || "Chưa có email"}
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                row.status === "PAID"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 font-bold"
                  : row.status === "PENDING"
                  ? "bg-blue-50 text-blue-700 border-blue-200 font-bold"
                  : row.status === "REJECTED"
                  ? "bg-rose-50 text-rose-700 border-rose-200 font-bold"
                  : "bg-amber-50 text-amber-700 border-amber-200 font-bold"
              }
            >
              {row.status === "PAID"
                ? "Đã đóng"
                : row.status === "PENDING"
                ? "Chờ duyệt"
                : row.status === "REJECTED"
                ? "Đã từ chối"
                : "Chưa đóng"}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        {open && (
          <AiProofReviewInner
            key={`${row.memberName}_${row.payment?.id || "none"}`}
            row={row}
            onClose={() => onOpenChange(false)}
            onApprove={onApprove}
            onReject={onReject}
            onResetToUnpaid={onResetToUnpaid}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
