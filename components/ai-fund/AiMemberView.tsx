"use client";

import React, { useMemo, useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import {
  buildTransferContent,
  buildVietQrUrl,
  compressImageToBase64,
  formatDueDateVi,
  formatRoleLabel,
  formatVnd,
  resolvePeriodMemberRows,
} from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  QrCode,
  RefreshCw,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { AiDrivePreviewImage } from "./AiDrivePreviewImage";

export const AiMemberView: React.FC = () => {
  const { currentUser, listUsers, aiFund, aiPeriods, aiBankSettings, loadData, isLoading } = useApp();

  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PAID" | "PENDING" | "UNPAID">("ALL");

  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [base64Image, setBase64Image] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("image/jpeg");
  const [fileName, setFileName] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string>("");
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const activePeriodIndex = useMemo(() => {
    const idx = aiPeriods.findIndex((p) => p.id === selectedPeriodId);
    return idx >= 0 ? idx : aiPeriods.length > 0 ? 0 : -1;
  }, [aiPeriods, selectedPeriodId]);

  const activePeriod = useMemo(
    () => (activePeriodIndex >= 0 ? aiPeriods[activePeriodIndex] : null),
    [aiPeriods, activePeriodIndex]
  );

  const teamRows = useMemo(
    () => resolvePeriodMemberRows(activePeriod, listUsers, aiFund.payments),
    [activePeriod, listUsers, aiFund.payments]
  );

  const myRow = useMemo(() => {
    if (!currentUser) return null;
    const myName = currentUser.name.trim().toLowerCase();
    return teamRows.find((r) => r.memberName.trim().toLowerCase() === myName) || null;
  }, [teamRows, currentUser]);

  const myPaymentsHistory = useMemo(() => {
    if (!currentUser) return [];
    const myName = currentUser.name.trim().toLowerCase();
    return aiFund.payments.filter((p) => p.member_name.trim().toLowerCase() === myName);
  }, [aiFund.payments, currentUser]);

  const summary = useMemo(() => {
    const totalExpected = teamRows.reduce((s, r) => s + r.amount, 0);
    const totalPaid = teamRows.filter((r) => r.status === "PAID").reduce((s, r) => s + r.amount, 0);
    const paidCount = teamRows.filter((r) => r.status === "PAID").length;
    const pendingCount = teamRows.filter((r) => r.status === "PENDING").length;
    const unpaidCount = teamRows.filter((r) => r.status === "UNPAID" || r.status === "REJECTED").length;
    const percent = totalExpected > 0 ? Math.round((totalPaid / totalExpected) * 100) : 0;
    return { totalExpected, totalPaid, paidCount, pendingCount, unpaidCount, percent };
  }, [teamRows]);

  const filteredTeamRows = useMemo(() => {
    return teamRows.filter((r) => {
      if (statusFilter === "PAID") return r.status === "PAID";
      if (statusFilter === "PENDING") return r.status === "PENDING";
      if (statusFilter === "UNPAID") return r.status === "UNPAID" || r.status === "REJECTED";
      return true;
    });
  }, [teamRows, statusFilter]);

  const transferContent = useMemo(() => {
    return buildTransferContent(currentUser?.name || "ThanhVien", activePeriod?.monthLabel || "12/2026");
  }, [currentUser, activePeriod]);

  const qrUrl = useMemo(() => {
    return buildVietQrUrl({
      bankCode: aiBankSettings.bankCode,
      accountNumber: aiBankSettings.accountNumber,
      accountName: aiBankSettings.accountName,
      amount: myRow?.amount || activePeriod?.defaultAmount || aiBankSettings.defaultAmount,
      addInfo: transferContent,
    });
  }, [aiBankSettings, myRow, activePeriod, transferContent]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(""), 2000);
    } catch {}
  };

  const handleFilePicked = async (file: File | undefined | null) => {
    if (!file) return;
    setFeedbackMsg(null);
    try {
      const compressed = await compressImageToBase64(file);
      setBase64Image(compressed.base64);
      setMimeType(compressed.mimeType);
      setPreviewDataUrl(compressed.previewUrl);
      setFileName(file.name);
    } catch (err: unknown) {
      setFeedbackMsg({ type: "err", text: err instanceof Error ? err.message : "Không xử lý được file ảnh." });
    }
  };

  // Support Ctrl+V paste image (chỉ khi đang có đợt mở cần nộp)
  const canUploadProof = Boolean(
    activePeriod && activePeriod.status !== "CLOSED" && myRow && myRow.status !== "PAID"
  );

  useEffect(() => {
    if (!canUploadProof) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const f = items[i].getAsFile();
          if (f) {
            handleFilePicked(f);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [canUploadProof]);

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activePeriod) return;
    if (!base64Image) {
      setFeedbackMsg({ type: "err", text: "Vui lòng chọn hoặc dán (Ctrl+V) ảnh minh chứng chuyển khoản!" });
      return;
    }

    setIsSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await postAppData({
        action: "AI_SUBMIT_PROOF",
        payment_id: myRow?.payment?.id || "",
        month_label: activePeriod.monthLabel,
        member_name: currentUser.name,
        member_email: currentUser.email || "",
        package_name: myRow?.packageName || currentUser.ai_package || activePeriod.defaultPackage || "Gemini Pro",
        amount: myRow?.amount || activePeriod.defaultAmount || aiBankSettings.defaultAmount,
        note: note.trim(),
        file_name: fileName || "minh_chung.jpg",
        mime_type: mimeType,
        base64_data: base64Image,
      });
      setPreviewDataUrl("");
      setBase64Image("");
      setFileName("");
      setNote("");
      await loadData();
      setFeedbackMsg({
        type: "ok",
        text: res?.message || "Đã gửi ảnh minh chứng lên Google Drive! Đang chờ Admin duyệt.",
      });
    } catch (err: unknown) {
      setFeedbackMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gửi ảnh minh chứng thất bại, vui lòng thử lại!",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Header + Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-teal-700 dark:text-teal-400">
            QUỸ AI {activePeriod?.dueDate ? `• HẠN ${formatDueDateVi(activePeriod.dueDate)}` : ""}
          </p>
          <h1 className="text-[22px] sm:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug mt-0.5">
            Đóng tiền AI
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {aiPeriods.length > 0 && (
            <div className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-full px-1.5 h-9 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <button
                type="button"
                disabled={activePeriodIndex >= aiPeriods.length - 1}
                onClick={() => {
                  const next = aiPeriods[activePeriodIndex + 1];
                  if (next) setSelectedPeriodId(next.id);
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                aria-label="Đợt cũ hơn"
              >
                <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </button>
              <select
                id="member-period-select"
                name="memberPeriod"
                aria-label="Chọn đợt thu"
                value={activePeriod?.id || ""}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
                className="bg-transparent font-semibold text-[13px] px-2 py-1 outline-none cursor-pointer text-slate-900 dark:text-white"
              >
                {aiPeriods.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900">
                    Tháng {p.monthLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={activePeriodIndex <= 0}
                onClick={() => {
                  const prev = aiPeriods[activePeriodIndex - 1];
                  if (prev) setSelectedPeriodId(prev.id);
                }}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                aria-label="Đợt mới hơn"
              >
                <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </button>
            </div>
          )}

          <Button
            variant="outline"
            size="icon"
            onClick={() => loadData()}
            disabled={isLoading}
            title="Làm mới"
            aria-label="Làm mới dữ liệu"
            className="rounded-full bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 h-9 w-9"
          >
            <RefreshCw className={`w-4 h-4 text-slate-600 dark:text-slate-300 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Personal Notification Banner */}
      {!activePeriod ? (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 text-[13px] font-medium text-slate-600 dark:text-slate-300">
          <Bell className="w-4 h-4 text-teal-600 flex-shrink-0" />
          <span>Chưa có đợt thu Quỹ AI nào.</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {activePeriod.status === "CLOSED" && (
            <div className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Đợt {activePeriod.monthLabel} đã chốt sổ.
            </div>
          )}
          {!myRow ? (
            <div className="px-4 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center gap-3 text-[13px] font-medium text-slate-600 dark:text-slate-300">
              <Bell className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span>
                <strong className="text-slate-900 dark:text-white">{currentUser?.name}</strong> không thuộc danh sách đóng Quỹ AI đợt {activePeriod.monthLabel}.
              </span>
            </div>
          ) : myRow.status === "PAID" ? (
            <div className="p-4 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <div>
                  <p className="font-bold text-[14px] text-emerald-900 dark:text-emerald-200 tabular-nums">
                    Đã đóng đợt {activePeriod.monthLabel} ({formatVnd(myRow.amount)})
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    Duyệt bởi {myRow.payment?.approved_by || "Admin"} · {myRow.payment?.approved_at || "—"}
                  </p>
                </div>
              </div>
              {myRow.payment?.drive_url && (
                <a
                  href={myRow.payment.drive_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Ảnh Drive
                </a>
              )}
            </div>
          ) : myRow.status === "PENDING" ? (
            <div className="p-4 rounded-2xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-blue-600 flex-shrink-0" />
                <div>
                  <p className="font-bold text-[14px] text-blue-900 dark:text-blue-200">
                    Đang chờ Admin duyệt ({activePeriod.monthLabel})
                  </p>
                  <p className="text-xs text-blue-700 dark:text-blue-300">
                    Đã gửi lúc {myRow.payment?.submitted_at || "—"}
                  </p>
                </div>
              </div>
              {myRow.payment?.drive_url && (
                <a
                  href={myRow.payment.drive_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Ảnh đã gửi
                </a>
              )}
            </div>
          ) : myRow.status === "REJECTED" ? (
            <div className="p-4 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-3">
              <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[14px] text-rose-900 dark:text-rose-200">
                  Minh chứng đợt {activePeriod.monthLabel} bị từ chối — vui lòng gửi lại
                </p>
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300 mt-0.5">
                  {myRow.payment?.note || "Ảnh chưa hợp lệ."}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <div>
                <p className="font-bold text-[14px] text-amber-900 dark:text-amber-200 tabular-nums">
                  Chưa đóng đợt {activePeriod.monthLabel} · {formatVnd(myRow.amount)}
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  Quét mã VietQR bên dưới rồi tải ảnh chuyển khoản{activePeriod.dueDate ? ` (Hạn ${formatDueDateVi(activePeriod.dueDate)})` : ""}.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* QR + Proof Upload Panel */}
      {canUploadProof && activePeriod && myRow && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* VietQR Card */}
          <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-slate-50/80 dark:bg-slate-800 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-700 flex-shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrUrl} alt="VietQR đóng Quỹ AI" className="w-44 rounded-xl bg-white" />
            </div>

            <div className="flex-1 w-full space-y-2.5 text-[13px]">
              <div className="flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-bold text-[14px]">
                <QrCode className="w-4 h-4" />
                <span>Chuyển khoản VietQR</span>
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 space-y-0.5">
                <p className="text-[11px] font-medium text-slate-500">Ngân hàng</p>
                <p className="font-semibold text-slate-900 dark:text-white text-[13px]">{aiBankSettings.bankName}</p>
              </div>
              <div className="px-3 py-2 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Số tài khoản</p>
                  <p className="font-bold text-[14px] text-slate-900 dark:text-white tabular-nums">{aiBankSettings.accountNumber}</p>
                  {aiBankSettings.accountName && (
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{aiBankSettings.accountName}</p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText("stk", aiBankSettings.accountNumber)}
                  className="h-7 rounded-lg text-xs font-semibold"
                >
                  {copiedField === "stk" ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                  {copiedField === "stk" ? "Đã copy" : "Copy"}
                </Button>
              </div>
              <div className="px-3 py-2 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">Nội dung CK</p>
                  <p className="font-bold text-[13px] text-teal-950 dark:text-teal-200 break-all">{transferContent}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => copyText("nd", transferContent)}
                  className="h-7 rounded-lg text-xs font-semibold flex-shrink-0"
                >
                  {copiedField === "nd" ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                  {copiedField === "nd" ? "Đã copy" : "Copy"}
                </Button>
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                Số tiền: <strong className="text-teal-700 dark:text-teal-400">{formatVnd(myRow.amount)}</strong> · {myRow.packageName}
              </p>
            </div>
          </div>

          {/* Proof Upload Form */}
          <form
            onSubmit={handleSubmitProof}
            className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3.5"
          >
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-teal-600" />
              <span>Nộp ảnh minh chứng</span>
            </h2>

            {feedbackMsg && (
              <div
                className={`p-3 rounded-xl border text-xs font-semibold ${
                  feedbackMsg.type === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                {feedbackMsg.text}
              </div>
            )}

            <label className="block border-2 border-dashed border-slate-300/90 dark:border-slate-700 hover:border-teal-500 rounded-2xl p-4 text-center cursor-pointer transition bg-slate-50/40 dark:bg-slate-800/30">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePicked(e.target.files?.[0])}
              />
              {previewDataUrl ? (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewDataUrl} alt="Preview" className="max-h-40 mx-auto rounded-xl object-contain" />
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                    {fileName || "Ảnh đã chọn"} · Bấm để đổi ảnh
                  </p>
                </div>
              ) : (
                <div className="py-4 space-y-1.5 text-slate-500">
                  <ImagePlus className="w-7 h-7 mx-auto text-teal-600" />
                  <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
                    Chọn ảnh hoặc dán (Ctrl+V)
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Lưu tự động vào thư mục tháng {activePeriod.monthLabel}
                  </p>
                </div>
              )}
            </label>

            {myRow.status === "PENDING" && myRow.payment?.drive_url && !previewDataUrl && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500">Ảnh đã gửi:</p>
                <AiDrivePreviewImage
                  driveUrl={myRow.payment.drive_url}
                  fileId={myRow.payment.drive_file_id}
                  className="w-full max-h-32 object-contain rounded-xl bg-slate-100 dark:bg-slate-800"
                />
              </div>
            )}

            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú (nếu có)"
              className="rounded-xl h-9 text-[13px]"
            />

            <Button
              type="submit"
              disabled={isSubmitting || !base64Image}
              className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-[13px] h-10"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  Đang tải lên...
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4 mr-1.5" />
                  {myRow.status === "PENDING" ? "Gửi lại ảnh" : "Gửi minh chứng"}
                </>
              )}
            </Button>
          </form>
        </div>
      )}

      {/* Team Progress Dashboard */}
      <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              Tiến độ cả team {activePeriod ? `tháng ${activePeriod.monthLabel}` : ""}
            </h2>
            <p className="text-[13px] text-slate-500 mt-0.5 tabular-nums">
              Đã thu <span className="font-bold text-slate-900 dark:text-white">{formatVnd(summary.totalPaid)}</span> /{" "}
              {formatVnd(summary.totalExpected)} ({summary.paidCount}/{teamRows.length} thành viên)
            </p>
          </div>

          <div className="inline-flex items-center p-1 h-9 rounded-full bg-slate-100/90 dark:bg-slate-800 text-xs font-semibold">
            {(
              [
                ["ALL", "Tất cả"],
                ["PAID", `Đã đóng (${summary.paidCount})`],
                ["PENDING", `Chờ duyệt (${summary.pendingCount})`],
                ["UNPAID", `Chưa đóng (${summary.unpaidCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 h-7 rounded-full transition cursor-pointer ${
                  statusFilter === key
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-teal-600 rounded-full transition-all duration-500"
            style={{ width: `${summary.percent}%` }}
          />
        </div>

        {!activePeriod ? (
          <p className="text-[13px] text-center text-slate-400 py-8">Chưa có đợt thu nào.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTeamRows.map((row) => {
              const isMe =
                currentUser && row.memberName.trim().toLowerCase() === currentUser.name.trim().toLowerCase();
              const isPaid = row.status === "PAID";
              const isPending = row.status === "PENDING";
              const isRejected = row.status === "REJECTED";
              return (
                <div
                  key={row.memberName}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 ${
                    isMe
                      ? "border-teal-400/90 dark:border-teal-700 ring-1 ring-teal-500/20"
                      : "border-slate-200/90 dark:border-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-[15px] text-slate-900 dark:text-white truncate">
                        {row.memberName}
                      </span>
                      {isMe && (
                        <span className="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[11px] font-semibold">
                          Bạn
                        </span>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                      {formatRoleLabel(row.role)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 font-semibold text-xs">
                      {row.packageName}
                    </span>
                    <span className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatVnd(row.amount)}/tháng
                    </span>
                  </div>

                  <div
                    className={`px-3.5 py-2.5 rounded-xl border text-[13px] font-semibold flex items-center justify-between ${
                      isPaid
                        ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                        : isPending
                        ? "bg-blue-50/90 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                        : isRejected
                        ? "bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                        : "bg-amber-50/60 dark:bg-amber-950/30 border-amber-200/90 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {isPaid ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : isRejected ? (
                        <XCircle className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                      <span>
                        {isPaid
                          ? "Đã đóng"
                          : isPending
                          ? "Chờ duyệt"
                          : isRejected
                          ? "Cần nộp lại"
                          : "Chưa đóng"}
                      </span>
                    </span>
                    {isPaid && row.payment?.approved_at && (
                      <span className="text-[11px] font-medium opacity-75">{row.payment.approved_at}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Personal Payment History */}
      {myPaymentsHistory.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-[22px] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Lịch sử đóng tiền của bạn
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 text-xs text-slate-500">
                  <th className="text-left py-2.5 pr-3 font-semibold">Đợt</th>
                  <th className="text-left py-2.5 pr-3 font-semibold">Gói</th>
                  <th className="text-left py-2.5 pr-3 font-semibold">Số tiền</th>
                  <th className="text-left py-2.5 pr-3 font-semibold">Trạng thái</th>
                  <th className="text-left py-2.5 pr-3 font-semibold">Ngày duyệt</th>
                  <th className="text-right py-2.5 font-semibold">Minh chứng</th>
                </tr>
              </thead>
              <tbody>
                {myPaymentsHistory.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-3 pr-3 font-semibold">{item.month_label}</td>
                    <td className="py-3 pr-3">{item.package_name}</td>
                    <td className="py-3 pr-3 font-semibold tabular-nums">{formatVnd(item.amount)}</td>
                    <td className="py-3 pr-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          item.status === "PAID"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : item.status === "PENDING"
                            ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                            : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                        }`}
                      >
                        {item.status === "PAID" ? "Đã đóng" : item.status === "PENDING" ? "Chờ duyệt" : "Từ chối"}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-slate-500">{item.approved_at || "—"}</td>
                    <td className="py-3 text-right">
                      {item.drive_url ? (
                        <a
                          href={item.drive_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-semibold hover:underline"
                        >
                          Drive <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
