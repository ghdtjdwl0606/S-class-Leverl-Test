import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

// A4 Portrait at 96 DPI: 210mm x 297mm => 794px x 1123px
export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;
export const A4_PADDING_PX = 40;
export const A4_CONTENT_HEIGHT_PX = A4_HEIGHT_PX - A4_PADDING_PX * 2; // 1043px

// Base report body font in PDF sheet is 14px (= 10.5pt at 96dpi).
// Minimum allowed font size is strictly > 9pt (scale > 9 / 10.5 = 0.8571).
export const PDF_BASE_FONT_PT = 10.5;
export const PDF_MIN_FONT_PT = 9.0;
export const PDF_MIN_SINGLE_PAGE_SCALE = PDF_MIN_FONT_PT / PDF_BASE_FONT_PT; // ~0.8571

export interface CapturedReportPage {
  dataUrl: string;
  width: number;
  height: number;
}

async function captureElementAsPng(element: HTMLElement): Promise<string> {
  const options = {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: true,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };

  try {
    return await toPng(element, options);
  } catch {
    // Fallback if external font stylesheet throws SecurityError in restricted environments
    return await toPng(element, {
      ...options,
      skipFonts: true,
    });
  }
}

export async function captureReportPages(
  pageElements: HTMLElement[]
): Promise<CapturedReportPage[]> {
  if (pageElements.length === 0) return [];

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed if font readiness check fails
    }
  }

  // Allow 2 animation frames for layout and SVG rendering to settle
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );

  const captured: CapturedReportPage[] = [];
  for (const el of pageElements) {
    const dataUrl = await captureElementAsPng(el);
    captured.push({
      dataUrl,
      width: el.offsetWidth || A4_WIDTH_PX,
      height: el.offsetHeight || A4_HEIGHT_PX,
    });
  }
  return captured;
}

export function buildPdfFromCapturedPages(
  pages: CapturedReportPage[],
  filename: string
): void {
  if (pages.length === 0) return;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth(); // 210
  const pageHeightMm = pdf.internal.pageSize.getHeight(); // 297

  pages.forEach((page, i) => {
    if (i > 0) {
      pdf.addPage();
    }

    const renderedHeightMm = (page.height / page.width) * pageWidthMm;

    if (renderedHeightMm <= pageHeightMm) {
      pdf.addImage(
        page.dataUrl,
        'PNG',
        0,
        0,
        pageWidthMm,
        renderedHeightMm,
        undefined,
        'FAST'
      );
    } else {
      // Scale proportionally to fit page height cleanly centered horizontally
      const fitWidthMm = (pageHeightMm / renderedHeightMm) * pageWidthMm;
      const offsetX = (pageWidthMm - fitWidthMm) / 2;
      pdf.addImage(
        page.dataUrl,
        'PNG',
        offsetX,
        0,
        fitWidthMm,
        pageHeightMm,
        undefined,
        'FAST'
      );
    }
  });

  pdf.save(filename);
}

export async function exportReportPagesToPdf(params: {
  pageElements: HTMLElement[];
  filename: string;
}): Promise<void> {
  const { pageElements, filename } = params;
  const captured = await captureReportPages(pageElements);
  buildPdfFromCapturedPages(captured, filename);
}
