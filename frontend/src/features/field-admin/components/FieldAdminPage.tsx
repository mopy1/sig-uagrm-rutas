"use client";

import { useState, useSyncExternalStore } from "react";
import { FieldCaptureView } from "@/features/field-admin/components/FieldCaptureView";
import { PinGateCard } from "@/features/field-admin/components/PinGateCard";

const SESSION_KEY = "uagrm_campo_admin_pin";
const noopSubscribe = () => () => {};

export function FieldAdminPage() {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
  const [pin, setPin] = useState<string | null>(() =>
    typeof window !== "undefined" ? window.sessionStorage.getItem(SESSION_KEY) : null
  );

  const handleVerified = (validPin: string) => {
    window.sessionStorage.setItem(SESSION_KEY, validPin);
    setPin(validPin);
  };

  const handleLogout = () => {
    window.sessionStorage.removeItem(SESSION_KEY);
    setPin(null);
  };

  if (!hydrated) return null;

  if (!pin) {
    return <PinGateCard onVerified={handleVerified} />;
  }

  return <FieldCaptureView pin={pin} onLogout={handleLogout} />;
}
