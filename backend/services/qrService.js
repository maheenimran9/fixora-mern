import QRCode from 'qrcode';

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizePublicTimelineNote(entry) {
  const raw = String(entry?.note || '').trim();
  if (!raw) return '';
  // Redact any accidental email addresses or 9+ digit phone numbers
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '[redacted]');
}

export function resolveFrontendOrigin(originHint) {
  const envUrl = (process.env.FRONTEND_URL || process.env.CLIENT_URL || '').trim();
  const base = (envUrl || originHint || 'http://localhost:3000').replace(/\/+$/, '');
  return base;
}

export function resolveTrackingUrl(publicToken, originHint) {
  const origin = resolveFrontendOrigin(originHint);
  return `${origin}/track/${encodeURIComponent(publicToken)}`;
}

export function buildPublicTrackingPayload(booking, receipt) {
  if (!booking || !receipt) return null;

  const publicBusinessName =
    booking.providerBusinessName || 'Verified Sahulat Partner';

  return {
    trackingId: booking.trackingId,
    receiptNumber: receipt.receiptNumber,
    serviceTitle: booking.serviceTitle,
    serviceCategory: booking.serviceCategory,
    status: booking.status,
    providerBusinessName: publicBusinessName,
    scheduledDate: booking.scheduledDate,
    scheduledTime: booking.scheduledTime,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    qrStatus: receipt.status,
    statusHistory: (booking.statusHistory || []).map((entry) => ({
      status: entry.status,
      actorRole: entry.changedByRole,
      note: sanitizePublicTimelineNote(entry),
      timestamp: entry.timestamp
    }))
  };
}

export const qrService = {
  resolveTrackingUrl,
  buildPublicTrackingPayload,

  async generateQrAssets(trackingUrl) {
    const options = {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#064E3B',
        light: '#FFFFFF'
      }
    };

    const [qrDataUrl, qrSvg] = await Promise.all([
      QRCode.toDataURL(trackingUrl, options),
      QRCode.toString(trackingUrl, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#064E3B',
          light: '#FFFFFF'
        }
      })
    ]);

    return { qrDataUrl, qrSvg };
  },

  async generateQrPngBuffer(trackingUrl) {
    return QRCode.toBuffer(trackingUrl, {
      type: 'png',
      width: 440,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#064E3B',
        light: '#FFFFFF'
      }
    });
  },

  async generatePrintableReceiptSvg({ booking, receipt, trackingUrl }) {
    const rawQrSvg = await QRCode.toString(trackingUrl, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#064E3B',
        light: '#FFFFFF'
      }
    });

    // Extract inner SVG body and viewBox so it embeds cleanly at scale inside receipt SVG
    const viewBoxMatch = rawQrSvg.match(/viewBox="([^"]+)"/i);
    const qrViewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 33 33';
    const innerQr = rawQrSvg
      .replace(/^[\s\S]*?<svg[^>]*>/i, '')
      .replace(/<\/svg>\s*$/i, '');

    const bookingDateFormatted = booking.scheduledDate
      ? `${booking.scheduledDate}${booking.scheduledTime ? ` · ${booking.scheduledTime}` : ''}`
      : new Date(booking.createdAt).toLocaleDateString();

    const providerLabel =
      booking.providerBusinessName || booking.providerName || 'Verified Sahulat Partner';

    const amountFormatted = `Rs. ${Number(booking.estimatedPrice || 0).toLocaleString()}`;
    const paymentLabel =
      booking.paymentStatus === 'Paid'
        ? 'Paid via Sahulat Wallet'
        : booking.paymentStatus === 'Refunded'
          ? 'Refunded to Wallet'
          : 'Payment Pending';

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="680" height="900" viewBox="0 0 680 900" role="img" aria-label="Sahulat Booking Receipt ${escapeXml(booking.trackingId)}">
  <rect width="680" height="900" fill="#F4F6F5"/>
  <rect x="32" y="28" width="616" height="844" rx="20" fill="#FFFFFF" stroke="#E2E8E5" stroke-width="1.5"/>

  <!-- Forest Green Brand Header -->
  <path d="M32 48 C32 36.954 40.954 28 52 28 L628 28 C639.046 28 648 36.954 648 48 L648 134 L32 134 Z" fill="#185C37"/>
  <rect x="64" y="54" width="46" height="46" rx="12" fill="#FFFFFF" fill-opacity="0.16"/>
  <path d="M87 65 L73 77 L77 77 L77 89 L84 89 L84 81 L90 81 L90 89 L97 89 L97 77 L101 77 Z" fill="#FFFFFF"/>
  <text x="126" y="76" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="24" font-weight="800" fill="#FFFFFF">Sahulat</text>
  <text x="126" y="97" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="500" fill="#D1FAE5">Official Booking Parchi &amp; QR Receipt</text>

  <rect x="470" y="58" width="146" height="36" rx="10" fill="#FFFFFF" fill-opacity="0.15"/>
  <text x="543" y="81" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#FFFFFF">${escapeXml(receipt.receiptNumber)}</text>

  <!-- Tracking ID & Status Strip -->
  <text x="64" y="182" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="700" fill="#64748B">BOOKING TRACKING NUMBER</text>
  <text x="64" y="214" font-family="monospace" font-size="28" font-weight="800" fill="#0F172A">${escapeXml(booking.trackingId)}</text>

  <rect x="466" y="176" width="150" height="34" rx="8" fill="#EBF7F0" stroke="#B7E4CC"/>
  <text x="541" y="198" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700" fill="#185C37">${escapeXml(booking.status)}</text>

  <line x1="64" y1="242" x2="616" y2="242" stroke="#E6EAE8" stroke-width="1.5"/>

  <!-- Structured Booking Details -->
  <text x="64" y="276" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#64748B">Service</text>
  <text x="64" y="300" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="17" font-weight="700" fill="#0F172A">${escapeXml(booking.serviceTitle)}</text>

  <text x="370" y="276" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#64748B">Category</text>
  <text x="370" y="300" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="600" fill="#334155">${escapeXml(booking.serviceCategory)}</text>

  <text x="64" y="346" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#64748B">Provider Business</text>
  <text x="64" y="370" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#0F172A">${escapeXml(providerLabel)}</text>

  <text x="370" y="346" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#64748B">Scheduled Date &amp; Time</text>
  <text x="370" y="370" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600" fill="#334155">${escapeXml(bookingDateFormatted)}</text>

  <rect x="64" y="396" width="552" height="54" rx="12" fill="#F4F6F5" stroke="#E2E8E5"/>
  <text x="86" y="420" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="#64748B">SERVICE FEE (SAHULAT WALLET)</text>
  <text x="86" y="439" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#185C37">${escapeXml(paymentLabel)}</text>
  <text x="594" y="431" text-anchor="end" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="20" font-weight="800" fill="#0F172A">${escapeXml(amountFormatted)}</text>

  <line x1="64" y1="472" x2="616" y2="472" stroke="#E6EAE8" stroke-dasharray="5 5" stroke-width="1.5"/>

  <!-- QR Verification Container -->
  <rect x="200" y="500" width="280" height="270" rx="18" fill="#FFFFFF" stroke="#CBEAD8" stroke-width="2"/>
  <svg x="224" y="518" width="232" height="232" viewBox="${escapeXml(qrViewBox)}">
    ${innerQr}
  </svg>

  <text x="340" y="802" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#185C37">Scan to track your booking</text>
  <text x="340" y="824" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="500" fill="#64748B">Privacy-safe public status verification powered by Sahulat</text>
  <text x="340" y="848" text-anchor="middle" font-family="monospace" font-size="11" fill="#94A3B8">Generated ${escapeXml(new Date(receipt.generatedAt).toISOString().slice(0, 10))}</text>
</svg>`;
  }
};
