import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInDays, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Compute urgency score (0–100) based on days until event */
export function computeUrgencyScore(eventDate: string | null): number {
  if (!eventDate) return 20;
  const days = differenceInDays(parseISO(eventDate), new Date());
  if (days < 0) return 0; // past
  if (days <= 7) return 100;
  if (days <= 14) return 85;
  if (days <= 30) return 65;
  if (days <= 60) return 40;
  if (days <= 90) return 25;
  return 15;
}

export function formatHUF(amount: number): string {
  return new Intl.NumberFormat("hu-HU", {
    style: "currency",
    currency: "HUF",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function urgencyLabel(score: number): string {
  if (score >= 85) return "Kritikus";
  if (score >= 65) return "Sürgős";
  if (score >= 40) return "Közepes";
  return "Normál";
}

export function urgencyColor(score: number): string {
  if (score >= 85) return "red";
  if (score >= 65) return "orange";
  if (score >= 40) return "yellow";
  return "green";
}
