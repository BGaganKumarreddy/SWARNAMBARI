import { BRAND } from '../data/brand';

/**
 * Public store WhatsApp concierge helpers.
 *
 * Note: `VITE_WHATSAPP_BUSINESS_NUMBER` and `VITE_PUBLIC_SITE_URL` are client-side
 * Vite environment variables representing public storefront contact information,
 * never private secrets.
 */

export interface VideoViewingContext {
  name: string;
  sku?: string;
  productPath?: string;
}

function parseWhatsAppNumber(raw: string | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  ) {
    return true;
  }

  // Reject bare IPv4 addresses (including LAN / loopback / link-local)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return true;
  }

  return false;
}

export function getPublicSiteUrl(): string | null {
  const raw = import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined;
  if (!raw?.trim()) return null;

  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (isPrivateOrLocalHost(parsed.hostname)) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getConfiguredWhatsAppNumber(): string | null {
  return parseWhatsAppNumber(
    import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER as string | undefined,
  );
}

export function isWhatsAppConfigured(): boolean {
  return getConfiguredWhatsAppNumber() !== null;
}

export function buildWhatsAppUrl(message: string): string | null {
  const number = getConfiguredWhatsAppNumber();
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsAppMessage(): string {
  return `Hello ${BRAND.displayName}! I need help choosing a saree. Could someone assist me?`;
}

export function buildVideoViewingMessage({
  name,
  sku,
  productPath,
}: VideoViewingContext): string {
  const skuSegment = sku ? `, SKU ${sku}` : '';
  const publicOrigin = getPublicSiteUrl();
  const productUrl =
    publicOrigin && productPath
      ? `${publicOrigin}${productPath.startsWith('/') ? productPath : `/${productPath}`}`
      : null;

  const urlSegment = productUrl ? ` (${productUrl})` : '';

  return `Hello ${BRAND.displayName}! I'm interested in ${name}${skuSegment}${urlSegment}. I would like to request a video viewing of this exact saree. Could you let me know a suitable time?`;
}
