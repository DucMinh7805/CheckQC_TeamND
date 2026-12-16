"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAiFundNavigation } from "@/lib/use-ai-fund-navigation";
import { useApp } from "@/context/AppContext";
import { postAppData } from "@/lib/api";
import {
  buildEmvVietQrPayload,
  buildTransferContent,
  buildVietQrUrl,
  compressImageToBase64,
  formatDueDateVi,
  formatVnd,
  resolvePeriodMemberRows,
} from "@/lib/ai-fund";
import { AiPaymentRecord } from "@/types";
import { Button } from "@/components/ui/button";
import { Bell, CheckCircle2, Clock, QrCode, Wallet } from "lucide-react";
import { AiFundHeader } from "./AiFundShared";
import { AiMemberPaymentZone } from "./member/AiMemberPaymentZone";
import { AiMemberTeamAndHistory, MemberHistoryItem } from "./member/AiMemberTeamAndHistory";
import { AiMemberRightRail } from "./member/AiMemberRightRail";
import { AiMemberMobileOneScreen } from "./member/AiMemberMobileOneScreen";
import { AiMemberDialogs } from "./member/AiMemberDialogs";

export const AiMemberView: React.FC = () => {
  const {
    currentUser,
    listUsers,
    aiFund,
    aiPeriods,
    aiBankSettings,
    aiPackageConfig,
    loadData,
    isLoading,
    logout,
    theme,
    toggleTheme,
  } = useApp();

  const navigation = useAiFundNavigation();
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [base64Image, setBase64Image] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("image/jpeg");
  const [fileName, setFileName] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string>("");
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState<AiPaymentRecord | null>(null);
  const isQrZoomOpen = navigation.active === "qr";
  const setIsQrZoomOpen = (open: boolean) => navigation.setOpen("qr", open);
  const receiptDialogPayment = navigation.active === "receipt" ? selectedReceiptPayment : null;
  const setReceiptDialogPayment = (payment: AiPaymentRecord | null) => {
    if (payment) setSelectedReceiptPayment(payment);
    navigation.setOpen("receipt", Boolean(payment));
  };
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

  // Privacy: team progress ONLY reveals headcount, NEVER package cost or others' amounts!
  const teamHeadcount = useMemo(() => {
    const paid = teamRows.filter((r) => r.status === "PAID").length;
    const total = teamRows.length;
    const percent = total > 0 ? Math.round((paid / total) * 100) : 0;
    return { paid, total, percent };
  }, [teamRows]);

  const myHistory = useMemo<MemberHistoryItem[]>(() => {
    if (!currentUser) return [];
    const myName = currentUser.name.trim().toLowerCase();
    return aiPeriods
      .map((period): MemberHistoryItem | null => {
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
      .filter((item): item is MemberHistoryItem => item !== null);
  }, [aiPeriods, listUsers, aiFund.payments, currentUser]);

  const myPaidCount = useMemo(
    () => myHistory.filter((h) => h.status === "PAID").length,
    [myHistory]
  );

  const transferContent = useMemo(() => {
    return buildTransferContent(currentUser?.name || "ThanhVien", activePeriod?.monthLabel || "12/2026");
  }, [currentUser, activePeriod]);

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

  const handleFilePicked = useCallback(async (file: File | undefined | null) => {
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
  }, []);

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
  }, [canUploadProof, handleFilePicked]);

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
      setFeedbackMsg({ type: "err", text: "Vui lòng chọn hoặc dán ảnh chụp bill chuyển khoản." });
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
        member_email: currentUser.email,
        package_name: myRow.packageName,
        amount: myRow.amount,
        note: note.trim(),
        file_name: fileName || `${currentUser.name}_AI.jpg`,
        mime_type: mimeType,
        base64_data: base64Image,
        portal_url: typeof window !== "undefined" ? `${window.location.origin}/quy-ai` : "",
      });
      await loadData();
      setPreviewDataUrl("");
      setBase64Image("");
      setFileName("");
      setNote("");
      setFeedbackMsg({
        type: "ok",
        text: res?.message || "Đã lưu minh chứng vào Drive và gửi yêu cầu Admin duyệt!",
      });
    } catch (err: unknown) {
      setFeedbackMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Gửi minh chứng thất bại. Thử lại sau.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const focusPaymentZone = () => {
    const el = document.getElementById("member-payment-zone");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setHighlightPaymentZone(true);
    setTimeout(() => setHighlightPaymentZone(false), 1800);
  };

  return (
    <div className="h-[100dvh] lg:h-auto lg:min-h-screen flex flex-col overflow-hidden lg:overflow-visible bg-[#EEF3F8] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors lg:pb-10">
      <AiFundHeader
        isAdmin={false}
        userName={currentUser?.name || "Thành viên"}
        userRole={currentUser?.role || "WORKER"}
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

      {!activePeriod ? (
        <main className="max-w-[1780px] mx-auto w-full px-3 sm:px-6 lg:px-8 pt-4">
          <div className="p-8 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-[#1E293B] text-center space-y-2">
            <Bell className="w-7 h-7 text-[#0284C7] dark:text-sky-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Chưa có đợt thu Quỹ AI nào được mở.
            </p>
          </div>
        </main>
      ) : (
        <>
          {/* MOBILE 1-SCREEN COMPACT VIEW (< lg) */}
          <AiMemberMobileOneScreen
            activePeriod={activePeriod}
            myRow={myRow}
            teamRows={teamRows}
            teamHeadcount={teamHeadcount}
            myHistory={myHistory}
            myPaidCount={myPaidCount}
            currentUserName={currentUser?.name || "Thành viên"}
            aiBankSettings={aiBankSettings}
            renewalDay={activePeriod?.renewalDay ?? aiPackageConfig?.renewalDay}
            transferContent={transferContent}
            emvPayload={emvPayload}
            qrUrl={qrUrl}
            qrDataUrl={qrDataUrl}
            onQrDataUrlReady={setQrDataUrl}
            canUploadProof={canUploadProof}
            copiedField={copiedField}
            onCopy={copyText}
            onOpenQrZoom={() => setIsQrZoomOpen(true)}
            onViewReceipt={(p) => setReceiptDialogPayment(p)}
            previewDataUrl={previewDataUrl}
            base64Image={base64Image}
            isSubmitting={isSubmitting}
            feedbackMsg={feedbackMsg}
            onFilePicked={handleFilePicked}
            onSubmitProof={handleSubmitProof}
          />

          {/* DESKTOP 3-COLUMN BENTO VIEW (lg+) */}
          <main className="hidden lg:block max-w-[1780px] mx-auto w-full px-2.5 sm:px-6 lg:px-8 pt-3.5 sm:pt-5 space-y-4">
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

            <div className="grid grid-cols-1 lg:grid-cols-[400px_minmax(0,1fr)] 2xl:grid-cols-[420px_minmax(0,1fr)_360px] gap-4 items-stretch">
              <AiMemberPaymentZone
                activePeriod={activePeriod}
                myRow={myRow}
                userName={currentUser?.name || "Thành viên"}
                aiBankSettings={aiBankSettings}
                transferContent={transferContent}
                emvPayload={emvPayload}
                qrUrl={qrUrl}
                qrDataUrl={qrDataUrl}
                onQrDataUrlReady={setQrDataUrl}
                highlightPaymentZone={highlightPaymentZone}
                canUploadProof={canUploadProof}
                copiedField={copiedField}
                onCopy={copyText}
                onOpenQrZoom={() => setIsQrZoomOpen(true)}
                previewDataUrl={previewDataUrl}
                base64Image={base64Image}
                note={note}
                onChangeNote={setNote}
                isSubmitting={isSubmitting}
                feedbackMsg={feedbackMsg}
                onFilePicked={handleFilePicked}
                onSubmitProof={handleSubmitProof}
              />

              <AiMemberTeamAndHistory
                activePeriod={activePeriod}
                teamRows={teamRows}
                teamHeadcount={teamHeadcount}
                myHistory={myHistory}
                myPaidCount={myPaidCount}
                currentUserName={currentUser?.name || ""}
                onViewReceipt={(p) => setReceiptDialogPayment(p)}
              />

              <AiMemberRightRail
                activePeriod={activePeriod}
                renewalDay={activePeriod?.renewalDay ?? aiPackageConfig?.renewalDay}
                isPaid={myRow?.status === "PAID"}
                transferContent={transferContent}
                copiedField={copiedField}
                onCopy={copyText}
              />
            </div>
          </main>
        </>
      )}

      <AiMemberDialogs
        isQrZoomOpen={isQrZoomOpen}
        onQrZoomChange={setIsQrZoomOpen}
        aiBankSettings={aiBankSettings}
        activePeriod={activePeriod}
        amount={myRow?.amount || 0}
        transferContent={transferContent}
        emvPayload={emvPayload}
        qrUrl={qrUrl}
        qrDataUrl={qrDataUrl}
        userName={currentUser?.name || "QuyAI"}
        copiedField={copiedField}
        onCopy={copyText}
        receiptDialogPayment={receiptDialogPayment}
        onCloseReceipt={() => setReceiptDialogPayment(null)}
      />
    </div>
  );
};
