"use client";

import { useDirection } from "@/components/ui/direction";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const direction = useDirection();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={direction === "rtl" ? "left" : "right"} className="form-sheet overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="flex-1 px-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
