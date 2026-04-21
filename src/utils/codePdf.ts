export interface ExportableCodeRow {
  code: string;
  type: string;
  grade?: string;
  description?: string;
  term?: string;
  expiry?: string;
  createdAt?: string;
  usage?: string;
  duration?: string;
}

interface ExportCodesPdfInput {
  title: string;
  subtitle?: string;
  filename?: string;
  generatedAtLabel?: string;
  codes: ExportableCodeRow[];
}

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const PAGE_WIDTH_PX = 1240;
const PAGE_HEIGHT_PX = 1754;
const CARDS_PER_PAGE = 4;

const chunk = <T,>(items: T[], size: number) => {
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
};

const escapeHtml = (value: unknown) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const waitForFonts = async () => {
  if (typeof document === 'undefined') return;
  const fontsApi = (document as any).fonts;
  if (fontsApi?.ready) {
    try {
      await fontsApi.ready;
    } catch {
      // Fall back to browser default fonts.
    }
  }
};

const dataUrlToBytes = (dataUrl: string) => {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
};

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('تعذر تجهيز صفحة PDF كصورة قابلة للطباعة.'));
  image.src = src;
});

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
};

const buildPdfBlobFromJpegs = (pages: { bytes: Uint8Array; width: number; height: number }[]) => {
  const encoder = new TextEncoder();
  const objects: Array<{ asciiBefore?: string; binary?: Uint8Array; asciiAfter?: string }> = [];

  const pagesObjectId = 2;
  const firstDynamicObjectId = 3;
  const pageObjectIds: number[] = [];

  pages.forEach((page, index) => {
    const imageObjectId = firstDynamicObjectId + (index * 3);
    const contentObjectId = imageObjectId + 1;
    const pageObjectId = imageObjectId + 2;
    pageObjectIds.push(pageObjectId);

    objects[imageObjectId] = {
      asciiBefore: `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`,
      binary: page.bytes,
      asciiAfter: '\nendstream\n',
    };

    const contentStream = `q\n${A4_WIDTH_PT.toFixed(2)} 0 0 ${A4_HEIGHT_PT.toFixed(2)} 0 0 cm\n/Im${index + 1} Do\nQ`;
    objects[contentObjectId] = {
      asciiBefore: `<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\n`,
    };

    objects[pageObjectId] = {
      asciiBefore: `<< /Type /Page /Parent ${pagesObjectId} 0 R /MediaBox [0 0 ${A4_WIDTH_PT.toFixed(2)} ${A4_HEIGHT_PT.toFixed(2)}] /Resources << /XObject << /Im${index + 1} ${imageObjectId} 0 R >> >> /Contents ${contentObjectId} 0 R >>\n`,
    };
  });

  const maxObjectId = firstDynamicObjectId + (pages.length * 3) - 1;
  objects[1] = { asciiBefore: '<< /Type /Catalog /Pages 2 0 R >>\n' };
  objects[2] = { asciiBefore: `<< /Type /Pages /Count ${pageObjectIds.length} /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] >>\n` };

  const chunks: Uint8Array[] = [];
  const offsets: number[] = new Array(maxObjectId + 1).fill(0);
  let totalLength = 0;

  const appendAscii = (value: string) => {
    const bytes = encoder.encode(value);
    chunks.push(bytes);
    totalLength += bytes.length;
  };

  const appendBinary = (value: Uint8Array) => {
    chunks.push(value);
    totalLength += value.length;
  };

  appendAscii('%PDF-1.4\n%\xD3\xCF\xE3\xF4\n');

  for (let objectId = 1; objectId <= maxObjectId; objectId += 1) {
    offsets[objectId] = totalLength;
    appendAscii(`${objectId} 0 obj\n`);
    const object = objects[objectId];
    if (object?.asciiBefore) appendAscii(object.asciiBefore);
    if (object?.binary) appendBinary(object.binary);
    if (object?.asciiAfter) appendAscii(object.asciiAfter);
    appendAscii('endobj\n');
  }

  const xrefOffset = totalLength;
  appendAscii(`xref\n0 ${maxObjectId + 1}\n`);
  appendAscii('0000000000 65535 f \n');
  for (let objectId = 1; objectId <= maxObjectId; objectId += 1) {
    appendAscii(`${String(offsets[objectId]).padStart(10, '0')} 00000 n \n`);
  }
  appendAscii(`trailer\n<< /Size ${maxObjectId + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
};

const renderPageToJpeg = async ({
  title,
  subtitle,
  generatedAtLabel,
  codes,
  pageIndex,
  totalPages,
}: {
  title: string;
  subtitle?: string;
  generatedAtLabel: string;
  codes: ExportableCodeRow[];
  pageIndex: number;
  totalPages: number;
}) => {
  await waitForFonts();

  const cardsMarkup = codes.map((item, index) => {
    const globalIndex = pageIndex * CARDS_PER_PAGE + index + 1;
    const metaRows = [
      ['النوع', item.type || 'غير محدد'],
      ['الصف', item.grade || 'غير محدد'],
      ['الترم', item.term || 'غير محدد'],
      ['الوصف', item.description || 'بدون وصف'],
      ['الصلاحية', item.expiry || 'بدون تاريخ انتهاء'],
      ['الإنشاء', item.createdAt || 'غير متاح'],
      ['الاستخدام', item.usage || 'غير متاح'],
      ['المدة', item.duration || 'حسب الإعداد'],
    ];

    return `
      <article class="card">
        <div class="card-header">
          <div class="card-counter">#${globalIndex}</div>
          <div class="card-type">${escapeHtml(item.type || 'كود')}</div>
        </div>
        <div class="code-box">${escapeHtml(item.code)}</div>
        <div class="meta-grid">
          ${metaRows.map(([label, value]) => `
            <div class="meta-item">
              <div class="meta-label">${escapeHtml(label)}</div>
              <div class="meta-value ${label === 'الوصف' ? 'description' : ''}">${escapeHtml(value)}</div>
            </div>
          `).join('')}
        </div>
      </article>
    `;
  }).join('');

  const pageHtml = `
    <div xmlns="http://www.w3.org/1999/xhtml" dir="rtl" class="page-shell">
      <style>
        * { box-sizing: border-box; }
        body, .page-shell {
          margin: 0;
          width: ${PAGE_WIDTH_PX}px;
          height: ${PAGE_HEIGHT_PX}px;
          background: #ffffff;
          color: #0f172a;
          font-family: "Segoe UI", Tahoma, Arial, sans-serif;
        }
        .page-shell {
          padding: 68px 56px 52px;
          display: flex;
          flex-direction: column;
          gap: 28px;
          background:
            radial-gradient(circle at top right, rgba(14, 165, 233, 0.10), transparent 26%),
            radial-gradient(circle at bottom left, rgba(59, 130, 246, 0.08), transparent 22%),
            #ffffff;
        }
        .header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 24px;
          border: 1px solid #dbeafe;
          border-radius: 28px;
          padding: 28px 30px;
          background: linear-gradient(135deg, #eff6ff 0%, #ffffff 68%);
        }
        .header h1 {
          margin: 0;
          font-size: 34px;
          font-weight: 900;
          color: #0f172a;
        }
        .header p {
          margin: 10px 0 0;
          font-size: 18px;
          line-height: 1.8;
          color: #334155;
        }
        .summary {
          min-width: 280px;
          border-radius: 22px;
          padding: 18px 22px;
          background: #0f172a;
          color: #ffffff;
        }
        .summary-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          font-size: 18px;
          font-weight: 800;
        }
        .summary-row + .summary-row {
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid rgba(255,255,255,0.12);
        }
        .cards-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 22px;
          flex: 1;
        }
        .card {
          border: 1px solid #dbeafe;
          border-radius: 28px;
          padding: 22px;
          background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
          box-shadow: 0 12px 30px rgba(15, 23, 42, 0.06);
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .card-counter {
          font-size: 18px;
          font-weight: 900;
          color: #1d4ed8;
        }
        .card-type {
          font-size: 16px;
          font-weight: 800;
          color: #1e3a8a;
          background: rgba(59, 130, 246, 0.12);
          padding: 8px 14px;
          border-radius: 999px;
        }
        .code-box {
          direction: ltr;
          text-align: left;
          border-radius: 20px;
          padding: 18px 20px;
          background: #0f172a;
          color: #ffffff;
          font-size: 26px;
          font-weight: 900;
          letter-spacing: 0.24em;
        }
        .meta-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .meta-item {
          border-radius: 18px;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          padding: 14px 16px;
          min-height: 84px;
        }
        .meta-label {
          font-size: 12px;
          font-weight: 900;
          color: #64748b;
          margin-bottom: 8px;
        }
        .meta-value {
          font-size: 16px;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.8;
          word-break: break-word;
        }
        .meta-value.description {
          font-size: 15px;
        }
        .footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          color: #475569;
          font-size: 18px;
          font-weight: 800;
          border-top: 1px solid #e2e8f0;
          padding-top: 18px;
        }
      </style>
      <div class="header">
        <div>
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(subtitle || 'ملف أكواد منسق للطباعة والحفظ بصيغة PDF مع دعم العربية واتجاه RTL.')}</p>
        </div>
        <div class="summary">
          <div class="summary-row"><span>عدد الأكواد</span><strong>${codes.length}</strong></div>
          <div class="summary-row"><span>الصفحة</span><strong>${pageIndex + 1} / ${totalPages}</strong></div>
          <div class="summary-row"><span>تاريخ التوليد</span><strong>${escapeHtml(generatedAtLabel)}</strong></div>
        </div>
      </div>
      <div class="cards-grid">${cardsMarkup}</div>
      <div class="footer">
        <span>جاهز للطباعة والحفظ</span>
        <span>${escapeHtml(generatedAtLabel)}</span>
      </div>
    </div>
  `;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH_PX}" height="${PAGE_HEIGHT_PX}">
      <foreignObject width="100%" height="100%">${pageHtml}</foreignObject>
    </svg>
  `;

  const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_WIDTH_PX;
  canvas.height = PAGE_HEIGHT_PX;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('تعذر تجهيز ملف PDF في المتصفح الحالي.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, PAGE_WIDTH_PX, PAGE_HEIGHT_PX);
  context.drawImage(image, 0, 0, PAGE_WIDTH_PX, PAGE_HEIGHT_PX);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  return {
    bytes: dataUrlToBytes(dataUrl),
    width: PAGE_WIDTH_PX,
    height: PAGE_HEIGHT_PX,
  };
};

const buildFileName = (value: string) => String(value || 'codes-export')
  .trim()
  .replace(/[\\/:*?"<>|]+/g, '-')
  .replace(/\s+/g, '-')
  .replace(/-+/g, '-')
  .toLowerCase();

export const exportCodesPdf = async ({
  title,
  subtitle,
  filename = 'codes-export.pdf',
  generatedAtLabel,
  codes,
}: ExportCodesPdfInput) => {
  if (!Array.isArray(codes) || codes.length === 0) {
    throw new Error('لا توجد أكواد متاحة للتصدير.');
  }

  const printablePages = chunk(codes, CARDS_PER_PAGE);
  const safeGeneratedAt = generatedAtLabel || new Date().toLocaleString('ar-EG');
  const jpegPages: { bytes: Uint8Array; width: number; height: number }[] = [];

  for (let index = 0; index < printablePages.length; index += 1) {
    jpegPages.push(await renderPageToJpeg({
      title,
      subtitle,
      generatedAtLabel: safeGeneratedAt,
      codes: printablePages[index],
      pageIndex: index,
      totalPages: printablePages.length,
    }));
  }

  const pdfBlob = buildPdfBlobFromJpegs(jpegPages);
  downloadBlob(pdfBlob, `${buildFileName(filename).replace(/\.pdf$/i, '')}.pdf`);
};
