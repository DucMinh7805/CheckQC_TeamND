"use client";

import React, { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ai-fund/AiDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CalendarPlus, Check, Loader2, SlidersHorizontal, Users } from "lucide-react";
import { AiBillingPeriod, AiPackageConfig, User } from "@/types";
import { AiRenewalDaySelect } from "./AiRenewalDaySelect";
import { isPackageAvailable, parseRenewalDay } from "@/lib/ai-dates";
import { clearAiDraft, useAiDraftState } from "@/lib/use-ai-draft";
import {
  buildTransferContent,
  computeEqualShare,
  formatVnd,
  resolvePackageMemberAmounts,
} from "@/lib/ai-fund";

interface AiCreatePeriodModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: User[];
  packageConfig: AiPackageConfig | null;
  packages?: AiPackageConfig[];
  periods?: AiBillingPeriod[];
  editingPeriod?: AiBillingPeriod | null;
  onSave: (period: AiBillingPeriod) => Promise<void>;
  onOpenPackageConfig: () => void;
}

const getDefaultDates = () => {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const yyyy = lastDay.getFullYear();
  const mm = String(lastDay.getMonth() + 1).padStart(2, "0");
  const dd = String(lastDay.getDate()).padStart(2, "0");
  return {
    monthLabel: `${now.getMonth() + 1}/${now.getFullYear()}`,
    dueDate: `${yyyy}-${mm}-${dd}`,
  };
};

const AiCreatePeriodForm: React.FC<{
  users: User[];
  packageConfig: AiPackageConfig;
  packages: AiPackageConfig[];
  periods?: AiBillingPeriod[];
  editingPeriod?: AiBillingPeriod | null;
  onClose: () => void;
  onSave: (period: AiBillingPeriod) => Promise<void>;
}> = ({ users, packageConfig: defaultsConfig, packages, periods = [], editingPeriod, onClose, onSave }) => {
  const draftScope = `period:${editingPeriod?.id || `new:${defaultsConfig.id}`}`;
  const [packageId, setPackageId] = useAiDraftState(draftScope, "packageId", editingPeriod ? editingPeriod.packageId : defaultsConfig.id);
  const [packageConfig, setPackageConfig] = useAiDraftState<AiPackageConfig>(draftScope, "config", () => editingPeriod ? { ...defaultsConfig, packageName: editingPeriod.defaultPackage, monthlyCost: editingPeriod.packageCost ?? defaultsConfig.monthlyCost, splitMode: editingPeriod.splitMode || defaultsConfig.splitMode, endsAt: editingPeriod.packageEndsAt, renewalDay: editingPeriod.renewalDay || defaultsConfig.renewalDay } : defaultsConfig);
  const defaults = getDefaultDates();
  const [monthLabel, setMonthLabel] = useAiDraftState<string>(draftScope, "label",
    editingPeriod?.monthLabel || defaults.monthLabel
  );
  const [dueDate, setDueDate] = useAiDraftState<string>(draftScope, "due",
    editingPeriod?.dueDate || (editingPeriod ? "" : defaults.dueDate)
  );
  const [note, setNote] = useAiDraftState<string>(draftScope, "note", editingPeriod?.note || "");

  const pkgBaseAmounts = useMemo(
    () => resolvePackageMemberAmounts(packageConfig),
    [packageConfig]
  );

  const [selectedMembers, setSelectedMembers] = useAiDraftState<string[]>(draftScope, "members", () => {
    if (editingPeriod?.members && editingPeriod.members.length > 0) {
      return editingPeriod.members;
    }
    if (packageConfig.members.length > 0) {
      return packageConfig.members;
    }
    return users.filter((u) => u.ai_required).map((u) => u.name);
  });

  const [memberAmounts, setMemberAmounts] = useAiDraftState<Record<string, number>>(draftScope, "amounts", () => {
    if (editingPeriod?.memberAmounts && Object.keys(editingPeriod.memberAmounts).length > 0) {
      return editingPeriod.memberAmounts;
    }
    return pkgBaseAmounts;
  });

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errMsg, setErrMsg] = useState<string>("");

  const toggleMember = (name: string) => {
    setSelectedMembers((prev) => {
      const exists = prev.includes(name);
      const next = exists ? prev.filter((n) => n !== name) : [...prev, name];
      if (!exists && memberAmounts[name] === undefined) {
        const fallback =
          pkgBaseAmounts[name] ??
          computeEqualShare(packageConfig.monthlyCost, next.length);
        setMemberAmounts((cur) => ({ ...cur, [name]: fallback }));
      }
      return next;
    });
  };

  const applyPackageDefaults = () => {
    setSelectedMembers(packageConfig.members);
    setMemberAmounts(pkgBaseAmounts);
  };

  const equalShareForSelected = computeEqualShare(
    packageConfig.monthlyCost,
    selectedMembers.length
  );

  const effectiveAmountsMap = useMemo(() => {
    const out: Record<string, number> = {};
    selectedMembers.forEach((m) => {
      if (packageConfig.splitMode === "EQUAL") {
        out[m] = equalShareForSelected;
      } else {
        out[m] = Math.max(
          0,
          Number(memberAmounts[m] ?? pkgBaseAmounts[m] ?? equalShareForSelected) || 0
        );
      }
    });
    return out;
  }, [
    selectedMembers,
    packageConfig.splitMode,
    equalShareForSelected,
    memberAmounts,
    pkgBaseAmounts,
  ]);

  const totalPlanned = Object.values(effectiveAmountsMap).reduce((s, v) => s + v, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMonth = monthLabel.trim();
    if (!cleanMonth) {
      setErrMsg("Vui lòng nhập tên tháng / đợt thu (VD: 12/2026)!");
      return;
    }
    if (selectedMembers.length === 0) {
      setErrMsg("Vui lòng chọn ít nhất 1 thành viên cần đóng đợt này!");
      return;
    }

    setIsSaving(true);
    setErrMsg("");
    try {
      if (!parseRenewalDay(packageConfig.renewalDay)) throw new Error("Chọn ngày gia hạn từ 1 đến 31.");
      const avgAmount =
        selectedMembers.length > 0 ? Math.round(totalPlanned / selectedMembers.length) : 0;
      if (!packageConfig.packageName.trim() || packageConfig.monthlyCost <= 0) throw new Error("Nhập tên và giá gói lớn hơn 0.");
      const period: AiBillingPeriod = {
        ...editingPeriod,
        id: editingPeriod?.id || `PERIOD_${Date.now()}`,
        packageId,
        monthLabel: cleanMonth,
        defaultPackage: packageConfig.packageName || "Gemini Pro",
        defaultAmount: avgAmount,
        packageCost: packageConfig.monthlyCost,
        packageEndsAt: packageConfig.endsAt,
        renewalDay: packageConfig.renewalDay,
        splitMode: packageConfig.splitMode,
        dueDate: dueDate || undefined,
        members: selectedMembers,
        memberAmounts: effectiveAmountsMap,
        status: editingPeriod?.status || "OPEN",
        createdAt: editingPeriod?.createdAt || new Date().toISOString(),
        note: note.trim(),
      };
      await onSave(period);
      clearAiDraft(draftScope);
      onClose();
    } catch (err: unknown) {
      setErrMsg(err instanceof Error ? err.message : "Không thể lưu đợt thu!");
    } finally {
      setIsSaving(false);
    }
  };

  const previewTransfer = buildTransferContent(
    selectedMembers[0] || "Nhu",
    monthLabel || "12/2026"
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
        {errMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            {errMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs font-semibold sm:col-span-2">Chọn gói đã lưu
          <select aria-label="Chọn gói đã lưu" value={packageId || ""} className="mt-2 w-full rounded-lg border p-2 bg-white dark:bg-slate-900" onChange={e => {
            const pkg = packages.find(pkg => pkg.id === e.target.value);
            if (!pkg) return;
            setPackageId(pkg.id);
            setPackageConfig(pkg);
            setSelectedMembers(pkg.members);
            setMemberAmounts(resolvePackageMemberAmounts(pkg));
          }}>
            {!packages.some(pkg => pkg.id === packageId) && <option value={packageId || ""}>Cấu hình riêng của đợt</option>}
            {packages.filter(pkg => isPackageAvailable(pkg) || pkg.id === packageId).map(pkg => <option key={pkg.id} value={pkg.id} disabled={!isPackageAvailable(pkg) && pkg.id !== editingPeriod?.packageId}>{pkg.packageName} — {formatVnd(pkg.monthlyCost)}{!isPackageAvailable(pkg) ? " (Đã ngừng/hết hạn)" : ""}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold sm:col-span-2">Lấy tên / giá gói từ đợt cũ
          <select defaultValue="" className="mt-2 w-full rounded-lg border p-2 bg-white dark:bg-slate-900" onChange={e => {
            const p = periods.find(p => p.id === e.target.value);
            if (!p) return;
            setPackageId(p.packageId);
            setPackageConfig(c => ({...c, packageName: p.defaultPackage, monthlyCost: p.packageCost ?? p.defaultAmount * (p.members?.length || 1), splitMode: p.splitMode || "EQUAL", endsAt: p.packageEndsAt, renewalDay: p.renewalDay || ""}));
            setSelectedMembers(p.members || []); setMemberAmounts(p.memberAmounts || {});
          }}>
            <option value="">Chọn đợt để sao chép</option>
            {periods.filter(p => p.id !== editingPeriod?.id).map(p => <option key={p.id} value={p.id}>{p.monthLabel} — {p.defaultPackage} — {formatVnd(p.packageCost)}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold">Tên gói<Input required value={packageConfig.packageName} onChange={e => setPackageConfig(c => ({...c, packageName:e.target.value}))} /></label>
        <label className="text-xs font-semibold">Giá gói<Input type="number" required min={1} value={packageConfig.monthlyCost} onChange={e => setPackageConfig(c => ({...c, monthlyCost:Number(e.target.value)}))} /></label>
        <label className="text-xs font-semibold">Ngày kết thúc gói<Input type="date" value={packageConfig.endsAt || ""} onChange={e => setPackageConfig(c => ({...c, endsAt:e.target.value}))} /></label>
        <label className="text-xs font-semibold">Ngày gia hạn<AiRenewalDaySelect value={packageConfig.renewalDay} onChange={renewalDay => setPackageConfig(c => ({...c, renewalDay}))} /></label>
        <label className="text-xs font-semibold">Cách chia<select value={packageConfig.splitMode} onChange={e => setPackageConfig(c => ({...c, splitMode:e.target.value as "EQUAL" | "CUSTOM"}))} className="w-full border rounded-lg p-2 bg-white dark:bg-slate-900"><option value="EQUAL">Chia đều</option><option value="CUSTOM">Tự đặt từng người</option></select></label>
        <p className="text-xs text-slate-500">Giá và thành viên lưu riêng cho từng đợt. Quay lại giữ bản nhập; Hủy bỏ bản nhập.</p>
      </div>
      {/* Package inheritance summary */}
        <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-slate-900 dark:text-white">
              Kế thừa từ Gói {packageConfig.packageName}
            </span>
            <span className="text-slate-500 dark:text-slate-400 block mt-0.5">
              Giá gói: {formatVnd(packageConfig.monthlyCost)} — Cách tính:{" "}
              {packageConfig.splitMode === "EQUAL" ? "Chia đều tự động" : "Admin tự đặt từng người"}
            </span>
          </div>
        <span className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-[#0369A1] dark:text-sky-300 font-semibold tabular-nums">
          Tổng đợt: {formatVnd(totalPlanned)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1">
          <label htmlFor="period-month" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Tháng / Đợt thu *
          </label>
          <Input
            id="period-month"
            value={monthLabel}
            onChange={(e) => setMonthLabel(e.target.value)}
            placeholder="VD: 12/2026"
            className="rounded-xl h-9 text-[13px] font-semibold"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mẫu CK: <span className="font-semibold text-[#0284C7] dark:text-sky-400">{previewTransfer}</span>
          </p>
        </div>

        <div className="space-y-1">
          <label htmlFor="period-due" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Hạn đóng
          </label>
          <Input
            id="period-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-xl h-9 text-[13px] font-semibold"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="period-note" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Ghi chú đợt thu (tùy chọn)
        </label>
        <Input
          id="period-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ghi chú thêm nếu cần..."
          className="rounded-xl h-9 text-[13px]"
        />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" />
            <span>Thành viên đóng đợt này ({selectedMembers.length}/{users.length})</span>
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={applyPackageDefaults}
              className="h-7 text-xs rounded-lg font-semibold"
            >
              Theo Gói AI
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedMembers([])}
              className="h-7 text-xs rounded-lg font-semibold"
            >
              Bỏ chọn
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto p-2.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700">
          {users.map((u) => {
            const checked = selectedMembers.includes(u.name);
            const amt = effectiveAmountsMap[u.name] ?? equalShareForSelected;
            return (
              <div
                key={u.name}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition ${
                  checked
                    ? "bg-[#EFF6FF] dark:bg-sky-950/40 border-[#0284C7]/40 dark:border-sky-700 text-slate-900 dark:text-slate-100"
                    : "bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-500 opacity-70"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleMember(u.name)}
                  className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                      checked
                        ? "bg-[#0284C7] border-[#0284C7] text-white"
                        : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                    }`}
                  >
                    {checked && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span className="truncate font-semibold">{u.name}</span>
                </button>

                {checked &&
                  (packageConfig.splitMode === "CUSTOM" ? (
                    <Input
                      type="number"
                      min={0}
                      step={1000}
                      value={amt}
                      onChange={(e) =>
                        setMemberAmounts((prev) => ({
                          ...prev,
                          [u.name]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-24 h-7 text-right text-xs font-semibold tabular-nums rounded-lg bg-white dark:bg-slate-900"
                    />
                  ) : (
                    <span className="font-bold text-[#0369A1] dark:text-sky-300 tabular-nums whitespace-nowrap">
                      {formatVnd(amt)}
                    </span>
                  ))}
              </div>
            );
          })}
        </div>
      </div>

      </div>

      <div className="shrink-0 flex justify-end gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <Button type="button" variant="outline" onClick={() => { clearAiDraft(draftScope); onClose(); }} className="rounded-xl font-semibold text-xs h-9">
          Hủy
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white font-semibold text-[13px] h-9 px-5"
        >
          {isSaving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
          {editingPeriod ? "Lưu thay đổi" : "Tạo đợt thu"}
        </Button>
      </div>
    </form>
  );
};

export const AiCreatePeriodModal: React.FC<AiCreatePeriodModalProps> = ({
  open,
  onOpenChange,
  users,
  packageConfig,
  packages = [],
  editingPeriod,
  periods,
  onSave,
  onOpenPackageConfig,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-2xl max-h-[90vh] !flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-[#111827] rounded-3xl border border-slate-200 dark:border-[#1E293B]">
        <DialogHeader className="shrink-0 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2.5 text-base font-bold text-slate-900 dark:text-white">
            <span className="p-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400">
              <CalendarPlus className="w-4 h-4" />
            </span>
            <span>{editingPeriod ? `Sửa đợt ${editingPeriod.monthLabel}` : "Tạo đợt thu mới"}</span>
          </DialogTitle>
        </DialogHeader>

        {open &&
          (!packageConfig && !editingPeriod ? (
            <div className="p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400 flex items-center justify-center mx-auto">
                <SlidersHorizontal className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <p className="text-[15px] font-bold text-slate-900 dark:text-white">
                  Chưa cấu hình Gói AI &amp; Nguồn mua
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Vui lòng thiết lập giá mua gói, cách chia tiền và chọn thành viên tham gia trước để hệ thống tự tính số tiền cho đợt thu mới.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="rounded-xl text-xs font-semibold h-9"
                >
                  Đóng
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    onOpenPackageConfig();
                  }}
                  className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold h-9 px-4"
                >
                  Cấu hình Gói AI ngay
                </Button>
              </div>
            </div>
          ) : (
            <AiCreatePeriodForm
              key={`${editingPeriod?.id || "new"}-${packageConfig?.id || "snapshot"}`}
              users={users}
              packageConfig={packageConfig || { id: editingPeriod?.packageId || "", packageName: editingPeriod?.defaultPackage || "", monthlyCost: editingPeriod?.packageCost || 0, owner: "", renewalDay: editingPeriod?.renewalDay || "", splitMode: editingPeriod?.splitMode || "EQUAL", members: editingPeriod?.members || [], customAmounts: editingPeriod?.memberAmounts || {}, isActive: true }}
              packages={packages}
              editingPeriod={editingPeriod}
              periods={periods}
              onClose={() => onOpenChange(false)}
              onSave={onSave}
            />
          ))}
      </DialogContent>
    </Dialog>
  );
};
