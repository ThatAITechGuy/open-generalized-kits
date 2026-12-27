import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function daysUntil(date: Date | string | null): number | null {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export type ExpiryStatus = "valid" | "warning" | "critical" | "expired";

export function getExpiryStatus(daysRemaining: number | null): ExpiryStatus {
  if (daysRemaining === null) return "valid";
  if (daysRemaining < 0) return "expired";
  if (daysRemaining <= 30) return "critical";
  if (daysRemaining <= 60) return "warning";
  return "valid";
}

export function formatCurrency(
  amount: number,
  currency: string = "PHP"
): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}
