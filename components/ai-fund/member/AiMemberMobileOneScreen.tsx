"use client";

import React, { useEffect, useState } from "react";
import { AiBankSettings, AiBillingPeriod, AiPaymentRecord } from "@/types";
import {
  ResolvedMemberPaymentRow,
  formatBankDisplayLabel,
  formatDueDateVi,
  formatVnd,
} from "@/lib/ai-fund";
import { Button } from "@/components/ui/button";
import {
  Bell,
  BookOpenCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Maximize2,
  QrCode,
  Send,
  UploadCloud,
  Users,
} from "lucide-react";
import { AiAvatar, AiStatusBadge, downloadVietQrImage } from "../AiFundShared";
import { AiVietQrImage } from "../AiVietQrImage";
import { AiDeadlineCalendarCard } from "../AiDeadlineCalendarCard";
import { MemberHistoryItem } from "./AiMemberTeamAndHistory";

type MobileTabId = "PAY" | "TEAM" | "CALENDAR" | "GUIDE";

interface AiMemberMobileOneScreenProps {
  activePeriod: AiBillingPeriod;
  myRow: ResolvedMemberPaymentRow | null;
  teamRows: ResolvedMemberPaymentRow[];
  teamHeadcount: { paid: number; total: number; percent: number };
  myHistory: MemberHistoryItem[];
  myPaidCount: number;
  currentUserName: string;
  aiBankSettings: AiBankSettings;
  renewalDay?: string;
  transferContent: string;
  emvPayload: string;
  qrUrl: string;
  qrDataUrl: string;
  onQrDataUrlReady: (url: string) => void;
  canUploadProof: boolean;
  copiedField: string;
  onCopy: (key: string, value: string) => void;
  onOpenQrZoom: () => void;
  onViewReceipt: (payment: AiPaymentRecord) => void;
  previewDataUrl: string;
  base64Image: string;
  isSubmitting: boolean;
  feedbackMsg: { type: "ok" | "err"; text: string } | null;
  onFilePicked: (file: File | undefined | null) => void;
  onSubmitProof: (e: React.FormEvent) => void;
}

export const AiMemberMobileOneScreen: React.FC<AiMemberMobileOneScreenProps> = ({
  activePeriod,
  myRow,
  teamRows,
  teamHeadcount,
  myHistory,
  myPaidCount,
  currentUserName,
  aiBankSettings,
  renewalDay,
  transferContent,
  emvPayload,
  qrUrl,
  qrDataUrl,
  onQrDataUrlReady,
  canUploadProof,
  copiedField,
  onCopy,
  onOpenQrZoom,
  onViewReceipt,
  previewDataUrl,
  base64Image,
  isSubmitting,
  feedbackMsg,
  onFilePicked,
  onSubmitProof,
}) => {
  const [tab, setTab] = useState<MobileTabId>("PAY");
  const [tightHeight, setTightHeight] = useState<boolean>(false);

  useEffect(() => {
    const check = () => setTightHeight(window.innerHeight < 710);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const bankDisplayLabel = formatBankDisplayLabel(aiBankSettings.bankCode, aiBankSettings.bankName);
  const meLower = currentUserName.trim().toLowerCase();

  return (
    <div className="lg:hidden flex-1 min-h-0 flex flex-col justify-between px-2.5 pt-2 pb-2.5 gap-2 overflow-hidden">
      {/* Main single-screen content panel */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {tab === "PAY" && (
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5 overflow-y-auto">
            {!myRow ? (
              <div className="flex-1 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-[#1E293B] p-6 flex flex-col items-center justify-center text-center gap-2">
                <Bell className="w-6 h-6 text-slate-400" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Không có khoản thu đợt này
                </p>
                <p className="text-xs text-slate-500">
                  Tài khoản {currentUserName} không tham gia đợt T{activePeriod.monthLabel}.
                </p>
              </div>
            ) : (
              <>
                {/* Strip số tiền & trạng thái */}
                <div className="shrink-0 p-3 rounded-2xl bg-gradient-to-br from-[#F0F9FF] via-white to-[#F8FAFC] dark:from-[#172554]/60 dark:via-[#111827] dark:to-[#172033] border border-[#BAE6FD] dark:border-[#1D4ED8]/50 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>Tháng {activePeriod.monthLabel}</span>
                      {activePeriod.dueDate && (
                        <span>— Hạn {formatDueDateVi(activePeriod.dueDate)}</span>
                      )}
                    </div>
                    <div className="text-[24px] font-extrabold text-[#0C4A6E] dark:text-white tabular-nums tracking-tight leading-tight">
                      {formatVnd(myRow.amount)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <AiStatusBadge status={myRow.status} />
                    <span className="text-[10px] font-semibold text-[#0284C7] dark:text-sky-400">
                      {bankDisplayLabel}
                    </span>
                  </div>
                </div>

                {/* Không gian QR + Icon thao tác xung quanh + Nộp bill gọn trong 1 màn hình */}
                <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-[#1E293B] p-3 flex flex-col gap-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                  {myRow.status === "PAID" ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center gap-2.5 p-2">
                      <span className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                          Đã hoàn thành Quỹ AI T{activePeriod.monthLabel}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Duyệt bởi {myRow.payment?.approved_by || "Admin"} lúc{" "}
                          {myRow.payment?.approved_at || "—"}
                        </p>
                      </div>
                      {myRow.payment?.drive_url && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => myRow.payment && onViewReceipt(myRow.payment)}
                          className="rounded-xl h-8 px-3 text-xs font-semibold border-emerald-200 text-emerald-700"
                        >
                          Xem ảnh biên lai
                        </Button>
                      )}
                    </div>
                  ) : (
                    <>
                      {myRow.status === "PENDING" && (
                        <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1.5 shrink-0">
                          <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">
                            Đã gửi bill ({myRow.payment?.submitted_at || "vừa xong"}) — Chờ duyệt
                          </span>
                        </div>
                      )}

                      {/* QR thích nghi: Đủ chiều cao -> QR + icon xung quanh; Hẹp -> Nút mở QR + hàng icon */}
                      {tightHeight ? (
                        <div className="space-y-2 shrink-0">
                          <Button
                            type="button"
                            onClick={onOpenQrZoom}
                            className="w-full h-10 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold"
                          >
                            <QrCode className="w-4 h-4 mr-1.5" />
                            Mở mã VietQR ({formatVnd(myRow.amount)})
                          </Button>
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                downloadVietQrImage(
                                  qrDataUrl || qrUrl,
                                  `VietQR_${currentUserName}_${activePeriod.monthLabel}.png`
                                )
                              }
                              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] text-[11px] font-semibold flex items-center justify-center gap-1"
                            >
                              <Download className="w-3 h-3 text-[#0284C7]" />
                              Tải QR
                            </button>
                            <button
                              type="button"
                              onClick={() => onCopy("m-stk", aiBankSettings.accountNumber)}
                              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] text-[11px] font-semibold flex items-center justify-center gap-1"
                            >
                              {copiedField === "m-stk" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-[#0284C7]" />}
                              Copy STK
                            </button>
                            <button
                              type="button"
                              onClick={() => onCopy("m-ck", transferContent)}
                              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-[#172033] text-[11px] font-semibold flex items-center justify-center gap-1"
                            >
                              {copiedField === "m-ck" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-[#0284C7]" />}
                              Copy CK
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/70 dark:border-slate-700/70 shrink-0">
                          <button
                            type="button"
                            onClick={onOpenQrZoom}
                            title="Bấm để phóng to QR"
                            className="w-[144px] h-[144px] rounded-xl bg-white p-2 border border-slate-200 flex-shrink-0 flex items-center justify-center shadow-2xs cursor-pointer"
                          >
                            <AiVietQrImage
                              emvPayload={emvPayload}
                              fallbackUrl={qrUrl}
                              alt={`VietQR ${activePeriod.monthLabel}`}
                              className="w-full h-full object-contain"
                              onDataUrlReady={onQrDataUrlReady}
                            />
                          </button>

                          {/* Action Icons gọn xung quanh QR */}
                          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={onOpenQrZoom}
                                className="h-8.5 px-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1"
                              >
                                <Maximize2 className="w-3 h-3 text-[#0284C7]" />
                                To QR
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  downloadVietQrImage(
                                    qrDataUrl || qrUrl,
                                    `VietQR_${currentUserName}_${activePeriod.monthLabel}.png`
                                  )
                                }
                                className="h-8.5 px-2 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold text-[#0369A1] dark:text-sky-300 inline-flex items-center justify-center gap-1"
                              >
                                <Download className="w-3 h-3" />
                                Tải QR
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onCopy("m-stk", aiBankSettings.accountNumber)}
                              className="h-8.5 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-1.5 text-[11px]"
                            >
                              <span className="font-bold text-slate-800 dark:text-white tabular-nums truncate">
                                {aiBankSettings.accountNumber}
                              </span>
                              {copiedField === "m-stk" ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#0284C7] flex-shrink-0" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onCopy("m-ck", transferContent)}
                              className="h-8.5 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-1.5 text-[11px]"
                            >
                              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                {transferContent}
                              </span>
                              {copiedField === "m-ck" ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-[#0284C7] flex-shrink-0" />
                              )}
                            </button>

                            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate px-0.5">
                              {aiBankSettings.accountName || bankDisplayLabel}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Nộp ảnh bill nhanh gọn */}
                      {canUploadProof && (
                        <form onSubmit={onSubmitProof} className="space-y-2">
                          {feedbackMsg && (
                            <div
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                                feedbackMsg.type === "ok"
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                  : "bg-rose-50 border-rose-200 text-rose-700"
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
                            <div className="px-3 py-2.5 rounded-xl border border-dashed border-[#0284C7]/60 bg-[#F0F9FF]/60 dark:bg-[#172033] flex items-center justify-center gap-2 text-xs">
                              {previewDataUrl ? (
                                <>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={previewDataUrl}
                                    alt="Bill"
                                    className="w-9 h-9 rounded-lg object-cover border border-slate-200"
                                  />
                                  <span className="font-semibold text-[#0284C7] dark:text-sky-400 inline-flex items-center gap-1">
                                    <ImagePlus className="w-3.5 h-3.5" />
                                    Đã chọn ảnh (Bấm để đổi)
                                  </span>
                                </>
                              ) : (
                                <>
                                  <UploadCloud className="w-4 h-4 text-[#0284C7]" />
                                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                                    Chọn ảnh bill chuyển khoản
                                  </span>
                                </>
                              )}
                            </div>
                          </label>

                          <Button
                            type="submit"
                            disabled={isSubmitting || !base64Image}
                            className="w-full rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-xs h-9.5"
                          >
                            {isSubmitting ? (
                              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5 mr-1.5" />
                            )}
                            {isSubmitting ? "Đang tải lên Drive..." : "Gửi xác nhận lên Drive"}
                          </Button>
                        </form>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {tab === "TEAM" && (
          <div className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] flex flex-col">
            <div className="px-3.5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-sm font-bold text-[#0C4A6E] dark:text-slate-100">
                Team T{activePeriod.monthLabel}
              </h2>
              <span className="text-xs font-bold text-[#0284C7] tabular-nums">
                {teamHeadcount.paid}/{teamHeadcount.total} đã đóng
              </span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {teamRows.map((row) => {
                const isMe = row.memberName.trim().toLowerCase() === meLower;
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
                        <span className="font-bold text-xs text-slate-900 dark:text-white truncate block">
                          {row.memberName}
                          {isMe ? " - Bạn" : ""}
                        </span>
                        <span className="text-[11px] text-slate-500">{row.packageName}</span>
                      </div>
                    </div>
                    <AiStatusBadge status={row.status} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "CALENDAR" && (
          <div className="flex-1 min-h-0 overflow-y-auto">
            <AiDeadlineCalendarCard
              monthLabel={activePeriod.monthLabel}
              dueDate={activePeriod.dueDate}
              renewalDay={renewalDay}
              isPaid={myRow?.status === "PAID"}
              isPeriodClosed={activePeriod.status === "CLOSED"}
              note={activePeriod.note}
            />
          </div>
        )}

        {tab === "GUIDE" && (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5">
            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0C4A6E] dark:text-slate-100">
                  Lịch sử đóng tiền của tôi
                </h3>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {myPaidCount}/{myHistory.length} tháng
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {myHistory.map((item) => (
                  <div key={item.periodId} className="p-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        Tháng {item.monthLabel} — {item.packageName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.approvedAt ? `Duyệt: ${item.approvedAt}` : "Chưa xác nhận"}
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <span className="font-bold block tabular-nums">{formatVnd(item.amount)}</span>
                      <AiStatusBadge status={item.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/80 dark:border-[#1E293B] p-3.5 space-y-2 text-xs">
              <p className="font-bold text-[#0C4A6E] dark:text-sky-200">Hướng dẫn nhanh (3 bước)</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                1. Quét VietQR hoặc copy STK và nội dung chuyển khoản chuẩn.
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                2. Tải ảnh bill lên để tự động lưu vào thư mục Drive của tháng.
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                3. Admin xác nhận xong hệ thống tự động gửi biên lai qua Email.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Dock Icon Switcher cố định */}
      <nav
        aria-label="Điều hướng Quỹ AI di động"
        className="shrink-0 grid grid-cols-4 gap-1 p-1 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-[#1E293B] shadow-sm"
      >
        {(
          [
            { id: "PAY", label: "QR & Bill", icon: QrCode },
            { id: "TEAM", label: `Team ${teamHeadcount.paid}/${teamHeadcount.total}`, icon: Users },
            { id: "CALENDAR", label: "Lịch hạn", icon: CalendarClock },
            { id: "GUIDE", label: "Hướng dẫn", icon: BookOpenCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition cursor-pointer ${
                active
                  ? "bg-[#0284C7] dark:bg-[#3B82F6] text-white shadow-2xs"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
