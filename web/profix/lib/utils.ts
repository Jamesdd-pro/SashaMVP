import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Default currency for the application
export const DEFAULT_CURRENCY = "EUR"

// Format currency with locale
export function formatCurrency(amount: number, currency: string = DEFAULT_CURRENCY): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

// Format currency from string
export function formatCurrencyFromString(amount: string, currency: string = DEFAULT_CURRENCY): string {
  const numAmount = parseFloat(amount)
  if (isNaN(numAmount)) return `€0.00`
  return formatCurrency(numAmount, currency)
}
