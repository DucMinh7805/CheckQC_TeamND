"use client";

import React, { useState } from "react";
import { ExternalLink, ImageOff } from "lucide-react";
import { getDriveFallbackThumbnailUrl, getDrivePreviewImageUrl } from "@/lib/ai-fund";

interface AiDrivePreviewImageProps {
  driveUrl?: string;
  fileId?: string;
  alt?: string;
  className?: string;
}

export const AiDrivePreviewImage: React.FC<AiDrivePreviewImageProps> = ({
  driveUrl,
  fileId,
  alt = "Ảnh minh chứng",
  className = "w-full max-h-[380px] object-contain rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
}) => {
  const primaryUrl = getDrivePreviewImageUrl(driveUrl, fileId);
  const fallbackUrl = getDriveFallbackThumbnailUrl(driveUrl, fileId);
  const [srcIndex, setSrcIndex] = useState<number>(0);

  if (!primaryUrl && !driveUrl) {
    return (
      <div className="flex flex-col items-center justify-center p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-xs gap-2">
        <ImageOff className="w-6 h-6" />
        <span>Chưa có ảnh minh chứng đính kèm</span>
      </div>
    );
  }

  const activeSrc = srcIndex === 0 ? primaryUrl : srcIndex === 1 ? fallbackUrl : "";

  if (!activeSrc) {
    return (
      <div className="flex flex-col items-center justify-center p-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 gap-3 text-center">
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          Không thể xem trước trực tiếp, bấm nút dưới để mở ảnh trên Google Drive:
        </p>
        {driveUrl && (
          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Mở ảnh trên Google Drive</span>
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={activeSrc}
        alt={alt}
        className={className}
        onError={() => setSrcIndex((prev) => prev + 1)}
      />
      {driveUrl && (
        <div className="flex justify-end">
          <a
            href={driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Mở bản gốc trên Drive</span>
          </a>
        </div>
      )}
    </div>
  );
};
