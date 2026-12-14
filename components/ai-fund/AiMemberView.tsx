"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import {
  buildEmvVietQrPayload,
  buildTransferContent,
  buildVietQrUrl,
  compressImageToBase64,
  formatBankDisplayLabel,
  formatDueDateVi,
  formatVnd,
  resolvePeriodMemberRows,
} from "@/lib/ai-fund";
import { AiPaymentRecord } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Mail,
  Maximize2,
  QrCode,
  UploadCloud,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  AiAvatar,
  AiFundHeader,
  AiRoleBadge,
  AiStatusBadge,
  downloadVietQrImage,
} from "./AiFundShared";
import { AiDrivePreviewImage } from "./AiDrivePreviewImage";
import { AiVietQrImage } from "./AiVietQrImage";

export const AiMemberView: React.FC = () => {
  const {
    currentUser,
    listUsers,
    aiFund,
    aiPeriods,
    aiBankSettings,
    loadData,
    isLoading,
    logout,
    theme,
    toggleTheme,
  } = useApp();

  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [base64Image, setBase64Image] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("image/jpeg");
  const [fileName, setFileName] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string>("");
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [receiptDialogPayment, setReceiptDialogPayment] = useState<AiPaymentRecord | null>(null);
  const [isQrZoomOpen, setIsQrZoomOpen] = useState<boolean>(false);
  const [highlightPaymentZone, setHighlightPaymentZone] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const activePeriod = useMemo(() => {
    const found = aiPeriods.find((p) => p.id === selectedPeriodId);
    return found || aiPeriods[0] || null;
  }, [aiPeriods, selectedPeriodId]);

  const teamRows = useMemo(
    () => resolvePeriodMemberRows(activePeriod, listUsers, aiFund.payments),
    [activePeriod, listUsers, aiFund.payments]
  );

  const myRow = useMemo(() => {
    if (!currentUser) return null;
    const myName = currentUser.name.trim().toLowerCase();
    return teamRows.find((r) => r.memberName.trim().toLowerCase() === myName) || null;
  }, [teamRows, currentUser]);

  // Privacy: team progress ONLY reveals headcount (e.g. 3/5 thành viên), NEVER total amount or others' amounts!
  const teamHeadcount = useMemo(() => {
    const paid = teamRows.filter((r) => r.status === "PAID").length;
    const total = teamRows.length;
    const percent = total > 0 ? Math.round((paid / total) * 100) : 0;
    return { paid, total, percent };
  }, [teamRows]);

  const myHistory = useMemo(() => {
    if (!currentUser) return [];
    const myName = currentUser.name.trim().toLowerCase();
    return aiPeriods
      .map((period) => {
        const rows = resolvePeriodMemberRows(period, listUsers, aiFund.payments);
        const match = rows.find((r) => r.memberName.trim().toLowerCase() === myName);
        if (!match) return null;
        return {
          periodId: period.id,
          monthLabel: period.monthLabel,
          packageName: match.packageName,
          amount: match.amount,
          status: match.status,
          approvedAt: match.payment?.approved_at || "",
          payment: match.payment,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [aiPeriods, listUsers, aiFund.payments, currentUser]);

  const myPaidCount = useMemo(
    () => myHistory.filter((h) => h.status === "PAID").length,
    [myHistory]
  );

  const transferContent = useMemo(() => {
    return buildTransferContent(currentUser?.name || "ThanhVien", activePeriod?.monthLabel || "12/2026");
  }, [currentUser, activePeriod]);

  const bankDisplayLabel = formatBankDisplayLabel(aiBankSettings.bankCode, aiBankSettings.bankName);

  const emvPayload = useMemo(() => {
    return buildEmvVietQrPayload({
      bankCode: aiBankSettings.bankCode,
      accountNumber: aiBankSettings.accountNumber,
      amount: myRow?.amount || 0,
      addInfo: transferContent,
      rawQrTemplate: aiBankSettings.rawQrTemplate,
    });
  }, [aiBankSettings, myRow, transferContent]);

  const qrUrl = useMemo(() => {
    return buildVietQrUrl({
      bankCode: aiBankSettings.bankCode,
      accountNumber: aiBankSettings.accountNumber,
      accountName: aiBankSettings.accountName,
      amount: myRow?.amount || 0,
      addInfo: transferContent,
    });
  }, [aiBankSettings, myRow, transferContent]);

  const canUploadProof = Boolean(
    activePeriod && activePeriod.status !== "CLOSED" && myRow && myRow.status !== "PAID"
  );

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
      setFeedbackMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Không xử lý được file ảnh.",
      });
    }
  };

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

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(""), 1800);
    } catch {}
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activePeriod || !myRow) return;
    if (!base64Image) {
      setFeedbackMsg({ type: "err", text: "Vui lòng chọn hoặc dán (Ctrl + V) ảnh minh chứng chuyển khoản!" });
      return;
    }

    setIsSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await postAppData({
        action: "AI_SUBMIT_PROOF",
        payment_id: myRow.payment?.id || "",
        month_label: activePeriod.monthLabel,
        member_name: currentUser.name,
        member_email: currentUser.email || "",
        package_name: myRow.packageName || "Gemini Pro",
        amount: myRow.amount,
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

  const focusPaymentZone = () => {
    setHighlightPaymentZone(true);
    document.getElementById("member-payment-zone")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => setHighlightPaymentZone(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#EEF3F8] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors pb-10">
      <AiFundHeader
        isAdmin={false}
        userName={currentUser?.name || "Thành viên"}
        userRole={currentUser?.role}
        theme={theme}
        toggleTheme={toggleTheme}
        onRefresh={() => loadData()}
        onLogout={logout}
        isLoading={isLoading}
        periods={aiPeriods}
        activePeriod={activePeriod}
        onSelectPeriod={setSelectedPeriodId}
        memberPackageName={myRow?.packageName}
      />

      <main className="max-w-[1440px] mx-auto px-2.5 sm:px-6 pt-3.5 sm:pt-5 space-y-4">
        {!activePeriod ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-[#1E293B] text-center space-y-2">
            <Bell className="w-7 h-7 text-[#0284C7] dark:text-sky-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Chưa có đợt thu Quỹ AI nào được mở.
            </p>
          </div>
        ) : (
          <>
            {/* THÔNG BÁO FOCUS ĐÓNG TIỀN */}
            {myRow && (
              <section
                className={`p-3 sm:p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                  myRow.status === "PAID"
                    ? "bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/80"
                    : myRow.status === "PENDING"
                    ? "bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/80"
                    : myRow.status === "REJECTED"
                    ? "bg-rose-50/90 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/80"
                    : "bg-gradient-to-r from-[#E0F2FE] via-[#F0F9FF] to-white dark:from-[#172554]/70 dark:via-[#111827] dark:to-[#111827] border-[#38BDF8]/60 dark:border-[#3B82F6]/60 shadow-2xs"
                }`}
              >
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      myRow.status === "PAID"
                        ? "bg-emerald-600 text-white"
                        : myRow.status === "PENDING"
                        ? "bg-amber-500 text-white"
                        : myRow.status === "REJECTED"
                        ? "bg-rose-600 text-white"
                        : "bg-[#0284C7] dark:bg-[#3B82F6] text-white"
                    }`}
                  >
                    {myRow.status === "PAID" ? (
                      <CheckCircle2 className="w-4.5 h-4.5" />
                    ) : myRow.status === "PENDING" ? (
                      <Clock className="w-4.5 h-4.5" />
                    ) : (
                      <Wallet className="w-4.5 h-4.5" />
                    )}
                  </span>
                  <div className="min-w-0 text-xs sm:text-[13px]">
                    {myRow.status === "PAID" ? (
                      <>
                        <p className="font-bold text-emerald-900 dark:text-emerald-200">
                          Bạn đã hoàn thành đóng Quỹ AI Tháng {activePeriod.monthLabel} ({formatVnd(myRow.amount)})
                        </p>
                        <p className="text-emerald-700 dark:text-emerald-300 text-xs mt-0.5">
                          Xác nhận bởi {myRow.payment?.approved_by || "Admin"} lúc {myRow.payment?.approved_at || "—"}
                        </p>
                      </>
                    ) : myRow.status === "PENDING" ? (
                      <>
                        <p className="font-bold text-amber-900 dark:text-amber-200">
                          Đã nộp ảnh minh chứng lên Drive — Đang chờ Admin duyệt
                        </p>
                        <p className="text-amber-700 dark:text-amber-300 text-xs mt-0.5">
                          Số tiền kỳ này: <strong>{formatVnd(myRow.amount)}</strong> — Gói {myRow.packageName}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-bold text-[#0C4A6E] dark:text-white">
                          {myRow.status === "REJECTED"
                            ? `Cần gửi lại minh chứng ${formatVnd(myRow.amount)} — Tháng ${activePeriod.monthLabel}`
                            : `Thông báo đóng Quỹ AI Tháng ${activePeriod.monthLabel}: Cần chuyển ${formatVnd(myRow.amount)}`}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 text-xs mt-0.5">
                          Bước 1: Quét VietQR hoặc copy STK bên dưới — Bước 2: Tải ảnh bill lên Drive
                          {activePeriod.dueDate ? ` (Hạn ${formatDueDateVi(activePeriod.dueDate)})` : ""}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {myRow.status === "PAID" && myRow.payment?.drive_url ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setReceiptDialogPayment(myRow.payment || null)}
                    className="rounded-xl h-8 px-3 text-xs font-semibold border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50 whitespace-nowrap"
                  >
                    Xem biên lai
                  </Button>
                ) : myRow.status !== "PAID" ? (
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setIsQrZoomOpen(true)}
                      variant="outline"
                      className="rounded-xl h-8 px-3 text-xs font-semibold border-sky-200 bg-white dark:bg-slate-900 text-[#0284C7] dark:text-sky-300 whitespace-nowrap"
                    >
                      <QrCode className="w-3.5 h-3.5 mr-1" />
                      Mở QR lớn
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={focusPaymentZone}
                      className="rounded-xl h-8 px-3 text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] text-white whitespace-nowrap"
                    >
                      Chuyển &amp; Nộp bill
                    </Button>
                  </div>
                ) : null}
              </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[395px_minmax(0,1fr)] gap-4 items-stretch">
              {/* KHU VỰC 1 (NỔI BẬT): KHÔNG GIAN CHUYỂN TIỀN & NỘP MINH CHỨNG */}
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
                    Tài khoản <strong>{currentUser?.name}</strong> không thuộc danh sách tham gia Quỹ AI đợt Tháng {activePeriod.monthLabel}.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {/* Header phiếu - Tách vùng nổi bật */}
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

                        {/* Bước 1: VietQR chuẩn nền trắng + Nút phóng to / Tải ảnh */}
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
                              onDataUrlReady={setQrDataUrl}
                            />
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 text-center">
                            Quét mã QR hoặc tải ảnh QR về để mở bằng App Ngân hàng / MoMo
                          </p>
                          <div className="grid grid-cols-2 gap-2 w-full">
                            <button
                              type="button"
                              onClick={() => setIsQrZoomOpen(true)}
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
                                  `VietQR_${currentUser?.name || "QuyAI"}_${activePeriod.monthLabel}.png`
                                )
                              }
                              className="h-8 px-2.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/50 hover:bg-sky-100 text-xs font-semibold text-[#0369A1] dark:text-sky-300 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Tải ảnh QR
                            </button>
                          </div>
                        </div>

                        {/* 4 dòng thông tin CK */}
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
                                onClick={() => copyText("stk", aiBankSettings.accountNumber)}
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
                                onClick={() => copyText("amt", String(myRow.amount))}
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
                                onClick={() => copyText("ck", transferContent)}
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer inline-flex items-center gap-1 flex-shrink-0"
                              >
                                {copiedField === "ck" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                Sao chép
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Bước 2: Nộp minh chứng lên Drive */}
                        {canUploadProof && (
                          <form onSubmit={handleSubmitProof} className="p-3.5 rounded-2xl bg-[#F0F9FF]/60 dark:bg-[#172033] border border-sky-200/80 dark:border-slate-700 space-y-2.5">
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
                                  handleFilePicked(e.target.files?.[0]);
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
                                onChange={(e) => setNote(e.target.value)}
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
                </>
              )}
            </div>

            {/* KHU VỰC 2: THEO DÕI TEAM & LỊCH SỬ CÁ NHÂN */}
            <div className="flex flex-col gap-4 min-w-0">
              <div className="lg:hidden px-0.5 pt-1">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Theo dõi tiến độ Team &amp; Lịch sử cá nhân
                </h2>
              </div>
              {/* Khối 1: Danh sách đóng tiền toàn Team (Chỉ hiện đầu người & trạng thái) */}
              <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100">
                    Danh sách đóng tiền Tháng {activePeriod.monthLabel}
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      Đã hoàn thành: {teamHeadcount.paid}/{teamHeadcount.total} thành viên
                    </span>
                    <div className="w-24 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden hidden sm:block">
                      <div
                        className="h-full rounded-full bg-[#0284C7] dark:bg-[#3B82F6] transition-all duration-500"
                        style={{ width: `${teamHeadcount.percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Desktop 5-col table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-4">Thành viên</th>
                        <th className="py-2.5 px-3 text-center">Vai trò</th>
                        <th className="py-2.5 px-3">Gói sử dụng</th>
                        <th className="py-2.5 px-3 text-center">Trạng thái</th>
                        <th className="py-2.5 px-4 text-right">Ngày xác nhận</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                      {teamRows.map((row) => {
                        const isMe =
                          row.memberName.trim().toLowerCase() ===
                          (currentUser?.name || "").trim().toLowerCase();
                        return (
                          <tr
                            key={row.memberName}
                            className={
                              isMe
                                ? "bg-[#F0F9FF] dark:bg-[#172554]/50 border-l-[3px] border-l-[#0284C7] dark:border-l-[#3B82F6]"
                                : "border-l-[3px] border-l-transparent"
                            }
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <AiAvatar name={row.memberName} active={isMe} size="sm" />
                                <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                  {row.memberName}
                                  {isMe ? " - Bạn" : ""}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <AiRoleBadge role={row.role} />
                            </td>
                            <td className="py-3 px-3 text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
                              {row.packageName}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <AiStatusBadge status={row.status} />
                            </td>
                            <td className="py-3 px-4 text-right text-xs font-medium whitespace-nowrap">
                              {row.status === "PAID" ? (
                                <span className="text-slate-700 dark:text-slate-200 tabular-nums">
                                  {row.payment?.approved_at || "Đã duyệt"}
                                </span>
                              ) : row.status === "PENDING" ? (
                                <span className="text-amber-600 dark:text-amber-400">Chờ Admin duyệt</span>
                              ) : isMe ? (
                                <span className="text-[#0284C7] dark:text-sky-400 font-semibold">
                                  Chờ gửi ảnh
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards (Zero horizontal scroll) */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {teamRows.map((row) => {
                    const isMe =
                      row.memberName.trim().toLowerCase() ===
                      (currentUser?.name || "").trim().toLowerCase();
                    return (
                      <div
                        key={row.memberName}
                        className={`p-3 flex items-center justify-between gap-2.5 ${
                          isMe ? "bg-[#F0F9FF] dark:bg-[#172554]/50 border-l-[3px] border-l-[#0284C7]" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AiAvatar name={row.memberName} active={isMe} size="sm" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                                {row.memberName}
                                {isMe ? " - Bạn" : ""}
                              </span>
                              <AiRoleBadge role={row.role} />
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {row.packageName}
                              {row.status === "PAID" && row.payment?.approved_at
                                ? ` — ${row.payment.approved_at}`
                                : row.status === "PENDING"
                                ? " — Chờ Admin duyệt"
                                : ""}
                            </p>
                          </div>
                        </div>
                        <AiStatusBadge status={row.status} />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Khối 2: Lịch sử đóng tiền của riêng tôi */}
              <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex-1">
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <h2 className="text-[15px] font-bold text-[#0C4A6E] dark:text-slate-100">
                    Lịch sử đóng tiền của tôi
                  </h2>
                  {myHistory.length > 0 && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      Đã đóng {myPaidCount}/{myHistory.length} đợt
                    </span>
                  )}
                </div>

                {myHistory.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Chưa có lịch sử đóng quỹ nào của bạn.
                  </div>
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#F8FAFC] dark:bg-[#172033] border-b border-slate-200/80 dark:border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            <th className="py-2.5 px-4">Tháng</th>
                            <th className="py-2.5 px-3">Gói AI</th>
                            <th className="py-2.5 px-3 text-right">Số tiền</th>
                            <th className="py-2.5 px-3 text-right">Ngày xác nhận</th>
                            <th className="py-2.5 px-3 text-center">Trạng thái</th>
                            <th className="py-2.5 px-4 text-right">Biên lai</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                          {myHistory.map((item) => (
                            <tr key={item.periodId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                              <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                Tháng {item.monthLabel}
                              </td>
                              <td className="py-3 px-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                {item.packageName}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                                {formatVnd(item.amount)}
                              </td>
                              <td className="py-3 px-3 text-right text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                {item.approvedAt || "—"}
                              </td>
                              <td className="py-3 px-3 text-center">
                                <AiStatusBadge
                                  status={item.status}
                                  labelOverride={item.status === "PAID" ? "Đã xác nhận" : undefined}
                                />
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {item.payment?.drive_url ? (
                                  <button
                                    type="button"
                                    onClick={() => setReceiptDialogPayment(item.payment || null)}
                                    className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                                  >
                                    Xem biên lai
                                  </button>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                      {myHistory.map((item) => (
                        <div key={item.periodId} className="p-3 flex items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              Tháng {item.monthLabel} — {item.packageName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                              {item.approvedAt ? `Duyệt: ${item.approvedAt}` : "Chưa xác nhận"}
                            </p>
                            {item.payment?.drive_url && (
                              <button
                                type="button"
                                onClick={() => setReceiptDialogPayment(item.payment || null)}
                                className="text-[11px] font-semibold text-[#0284C7] dark:text-sky-400 hover:underline mt-1 cursor-pointer"
                              >
                                Xem ảnh biên lai
                              </button>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-1 flex-shrink-0">
                            <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                              {formatVnd(item.amount)}
                            </span>
                            <AiStatusBadge
                              status={item.status}
                              labelOverride={item.status === "PAID" ? "Đã xác nhận" : undefined}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Khối 3: Dải tóm tắt nhanh gọn cân bằng đáy 2 cột */}
              <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400 flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Đợt đã hoàn thành</span>
                    <strong className="text-slate-900 dark:text-white tabular-nums">
                      {myPaidCount}/{myHistory.length} tháng
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Hạn đóng kỳ này</span>
                    <strong className="text-slate-900 dark:text-white tabular-nums">
                      {activePeriod.dueDate ? formatDueDateVi(activePeriod.dueDate) : "Cuối tháng"}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                    <Mail className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Thông báo biên lai</span>
                    <strong className="text-slate-900 dark:text-white">
                      Tự động gửi Email khi Admin duyệt
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </>
        )}
      </main>

      {/* Dialog Phóng to & Tải VietQR */}
      <Dialog open={isQrZoomOpen} onOpenChange={setIsQrZoomOpen}>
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
                {formatVnd(myRow?.amount || 0)} — {aiBankSettings.accountNumber}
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
                onClick={() => copyText("ck-zoom", transferContent)}
                className="rounded-xl text-xs font-semibold h-9"
              >
                {copiedField === "ck-zoom" ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                Copy nội dung
              </Button>
              <Button
                type="button"
                onClick={() =>
                  downloadVietQrImage(
                    qrDataUrl || qrUrl,
                    `VietQR_${currentUser?.name || "QuyAI"}_${activePeriod?.monthLabel || ""}.png`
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

      {/* Dialog xem biên lai & ảnh minh chứng cá nhân */}
      <Dialog
        open={!!receiptDialogPayment}
        onOpenChange={(open) => {
          if (!open) setReceiptDialogPayment(null);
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
    </div>
  );
};
