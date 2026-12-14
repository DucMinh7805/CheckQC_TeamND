"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface AiVietQrImageProps {
  emvPayload: string;
  fallbackUrl?: string;
  alt: string;
  className?: string;
  onDataUrlReady?: (dataUrl: string) => void;
}

/**
 * Sinh mã VietQR PNG thuần nền trắng ngay trên trình duyệt từ chuỗi EMVCo chuẩn,
 * không bị logo đè giữa mã và hoạt động ngay cả khi CDN bên ngoài chậm.
 */
export const AiVietQrImage: React.FC<AiVietQrImageProps> = ({
  emvPayload,
  fallbackUrl,
  alt,
  className = "w-full h-full object-contain",
  onDataUrlReady,
}) => {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!emvPayload) return;

    QRCode.toDataURL(emvPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 520,
      color: {
        dark: "#0F172A",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (!active) return;
        setDataUrl(url);
        onDataUrlReady?.(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });

    return () => {
      active = false;
    };
  }, [emvPayload, onDataUrlReady]);

  const activeSrc = dataUrl || fallbackUrl || "";

  if (!activeSrc) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400">
        Đang tạo QR...
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={activeSrc} alt={alt} className={className} />
  );
};
