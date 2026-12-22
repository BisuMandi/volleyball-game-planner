import { CourtTheme } from '../types/volleyball';

interface ExportPngOptions {
  svgElement: SVGSVGElement;
  title: string;
  subtitle: string;
  theme: CourtTheme;
  filename: string;
}

/**
 * Renders the live SVG court board onto a crisp 1200x720 PNG canvas offline
 * and triggers a browser download ready for team group chats.
 */
export async function exportBoardAsPng({
  svgElement,
  title,
  subtitle,
  theme,
  filename,
}: ExportPngOptions): Promise<void> {
  const OUT_W = 1200;
  const OUT_H = 720;
  const HEADER_H = 56;
  const PAD = 22;

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  // Ensure clean standalone SVG markup with explicit dimensions and xmlns
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const vb = clone.getAttribute('viewBox')?.split(/\s+/).map(Number) ?? [0, 0, 100, 100];
  const vbW = vb[2] || 100;
  const vbH = vb[3] || 100;

  // Set explicit pixel dimensions matching aspect ratio inside target area
  const availW = OUT_W - PAD * 2;
  const availH = OUT_H - HEADER_H - PAD * 2;
  const scale = Math.min(availW / vbW, availH / vbH);
  const drawW = Math.round(vbW * scale);
  const drawH = Math.round(vbH * scale);

  clone.setAttribute('width', String(drawW));
  clone.setAttribute('height', String(drawH));

  // Inline basic font fallback for standalone canvas rasterization
  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to rasterize SVG court'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    const isLight = theme === 'chalk';
    ctx.fillStyle = isLight ? '#F1F5F9' : '#0B1220';
    ctx.fillRect(0, 0, OUT_W, OUT_H);

    // Header band
    ctx.fillStyle = isLight ? '#FFFFFF' : '#111A2B';
    ctx.fillRect(0, 0, OUT_W, HEADER_H);
    ctx.fillStyle = isLight ? '#E2E8F0' : '#243248';
    ctx.fillRect(0, HEADER_H - 1, OUT_W, 1);

    // Title text
    ctx.fillStyle = isLight ? '#0F172A' : '#F8FAFC';
    ctx.font = '700 21px Outfit, system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(title, PAD, HEADER_H / 2);

    // Subtitle / watermark branding on right
    ctx.fillStyle = isLight ? '#64748B' : '#94A3B8';
    ctx.font = '600 14px "DM Sans", system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(subtitle, OUT_W - PAD, HEADER_H / 2);

    // Centered court diagram
    const dx = Math.round((OUT_W - drawW) / 2);
    const dy = HEADER_H + Math.round((OUT_H - HEADER_H - drawH) / 2);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    // Subtle crisp frame around court
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx, dy, drawW, drawH);

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(url);
  }
}
