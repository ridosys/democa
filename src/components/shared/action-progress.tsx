"use client";

import { useFormStatus } from "react-dom";
import { useActivity } from "@/hooks/use-activity";

export function ActionProgress() {
  const { pending } = useFormStatus();
  useActivity(pending);
  return null;
}
