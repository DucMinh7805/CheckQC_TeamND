"use client";

import React from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogContent as Content, DialogClose } from "@/components/ui/dialog";
export { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

/** Shared visible Back control for every Quỹ AI dialog. Close/Escape use the same path. */
export function DialogContent({ children, className, ...props }: React.ComponentProps<typeof Content>) {
  return <Content {...props} className={`${className || ""} !pt-12 [&_[data-slot=dialog-header]]:px-5 [&_[data-slot=dialog-header]]:pt-2 [&_[data-slot=dialog-header]]:pb-4 [&_[data-slot=dialog-title]]:leading-snug`}>
    <DialogClose render={<Button type="button" variant="ghost" size="sm" className="absolute left-3 top-2 z-10 gap-1" />}>
      <ArrowLeft className="size-4" />Quay lại
    </DialogClose>
    {children}
  </Content>;
}
