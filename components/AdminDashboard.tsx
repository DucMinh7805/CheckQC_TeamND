"use client";

/**
 * ============================================================================
 * FILE: components/AdminDashboard.tsx
 * MỤC ĐÍCH: Nút mở "Bảng tính lương Nội Dung" (KpiTable) dành riêng cho Admin
 * ============================================================================
 */

import React, { useState } from "react";
import { useApp } from "@/context/AppContext";
import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KpiTable } from "@/components/KpiTable";

export const AdminDashboard: React.FC = () => {
  const { currentUser, impersonatedRole } = useApp();
  const [isKpiOpen, setIsKpiOpen] = useState<boolean>(false);

  const effectiveRole = impersonatedRole || currentUser?.role;
  if (effectiveRole !== "ADMIN") return null;

  return (
    <>
      <Button
        onClick={() => setIsKpiOpen(true)}
        aria-label="Mở bảng tính lương Nội Dung"
        className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl sm:rounded-2xl px-4 sm:px-5 py-2.5 sm:py-3 font-black text-xs sm:text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 h-auto flex-shrink-0 active:scale-[0.98] cursor-pointer"
      >
        <BarChart3 className="w-4 h-4 shrink-0" />
        <span>Bảng tính lương Nội Dung</span>
      </Button>

      {/* MODAL BẢNG TÍNH LƯƠNG NỘI DUNG */}
      <Dialog open={isKpiOpen} onOpenChange={setIsKpiOpen}>
        <DialogContent className="w-[calc(100%-1rem)] sm:w-full max-w-5xl lg:max-w-6xl max-h-[92vh] sm:max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-slate-50 dark:bg-slate-900 rounded-3xl border-slate-200 dark:border-slate-800 shadow-2xl">
          
          <DialogHeader className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-2xl flex-shrink-0">
                <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div>
                <DialogTitle className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                  Bảng Tính Lương Nội Dung
                </DialogTitle>
                <p className="text-[11px] sm:text-xs font-bold text-slate-500 mt-0.5">
                  Phân loại số câu theo {`"Note"`} và {`"Leader Check"`}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setIsKpiOpen(false)}
                variant="outline"
                size="sm"
                className="rounded-xl px-4 font-bold text-xs"
              >
                Đóng
              </Button>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-900">
            <KpiTable />
          </div>
          
        </DialogContent>
      </Dialog>
    </>
  );
};
