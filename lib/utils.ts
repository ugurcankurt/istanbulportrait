import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format currency based on locale
 * @param amount - Amount to format
 * @param locale - Locale code (en, ar, ru, es)
 * @returns Formatted currency string
 */
export function formatCurrency(amount: number, locale: string = "en"): string {
  const currencyMap: Record<string, { currency: string; symbol: string }> = {
    en: { currency: "EUR", symbol: "€" },
    ru: { currency: "EUR", symbol: "€" },
    es: { currency: "EUR", symbol: "€" },
    fr: { currency: "EUR", symbol: "€" },
    de: { currency: "EUR", symbol: "€" },
    ro: { currency: "EUR", symbol: "€" },
  };

  const { currency, symbol } = currencyMap[locale] || currencyMap.en;

  try {
    // Use Intl.NumberFormat for proper locale formatting
    const formatter = new Intl.NumberFormat(getIntlLocale(locale), {
      style: "currency",
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });

    return formatter.format(amount);
  } catch (_error) {
    // Fallback to manual formatting
    return `${symbol}${amount}`;
  }
}

/**
 * Convert our locale codes to Intl.NumberFormat compatible locales
 */
function getIntlLocale(locale: string): string {
  const localeMap: Record<string, string> = {
    en: "en-US",
    ru: "ru-RU",
    es: "es-ES",
    fr: "fr-FR",
    de: "de-DE",
    ro: "ro-RO",
  };

  return localeMap[locale] || "en-US";
}

/**
 * Format phone number based on locale
 */
export function formatPhoneNumber(
  phone: string,
  locale: string = "en",
): string {
  // Remove all non-digits
  const cleaned = phone.replace(/\D/g, "");

  // Turkey phone format for all locales (Istanbul photography business)
  if (cleaned.startsWith("90")) {
    // International format
    const match = cleaned.match(/^90(\d{3})(\d{3})(\d{2})(\d{2})$/);
    const formatted = match
      ? `+90 ${match[1]} ${match[2]} ${match[3]} ${match[4]}`
      : phone;

    return formatted;
  }

  // Domestic format
  if (cleaned.length === 10 && cleaned.startsWith("5")) {
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{2})(\d{2})$/);
    const formatted = match
      ? `${match[1]} ${match[2]} ${match[3]} ${match[4]}`
      : phone;

    return formatted;
  }

  return phone;
}

/**
 * Get direction (ltr/rtl) based on locale
 */
export function getTextDirection(_locale: string): "ltr" | "rtl" {
  return "ltr";
}

/**
 * Get locale-specific date formatting
 */
export function formatDate(date: Date, locale: string = "en"): string {
  try {
    return new Intl.DateTimeFormat(getIntlLocale(locale), {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  } catch (_error) {
    return date.toLocaleDateString();
  }
}

/**
 * Identity helper retained for compatibility across active LTR locales.
 */
export function localizeNumerals(text: string, _locale: string): string {
  return text;
}
