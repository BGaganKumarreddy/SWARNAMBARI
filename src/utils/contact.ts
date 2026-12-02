/**
 * Optional public storefront contact details configured via Vite env vars.
 * Never provides placeholder or fallback contact details.
 */

export interface ContactPhone {
  display: string;
  href: string;
}

export function parseContactEmail(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

export function parseContactPhone(raw: string | undefined): ContactPhone | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;

  const hasLeadingPlus = trimmed.startsWith('+');
  return {
    display: trimmed,
    href: `tel:${hasLeadingPlus ? `+${digits}` : digits}`,
  };
}

export function getConfiguredContactEmail(): string | null {
  return parseContactEmail(
    import.meta.env?.VITE_CONTACT_EMAIL as string | undefined,
  );
}

export function getConfiguredContactPhone(): ContactPhone | null {
  return parseContactPhone(
    import.meta.env?.VITE_CONTACT_PHONE as string | undefined,
  );
}
