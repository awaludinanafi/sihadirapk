import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ReportExportOptions {
  filenameBase: string;
  title: string;
  schoolName: string;
  schoolSubtitle: string;
  schoolAddress?: string;
  logoUrl?: string;
  periodLabel: string;
  principalName: string;
  summaryItems: { label: string; value: string }[];
  headers: string[];
  rows: (string | number)[][];
  detailSheet?: {
    name: string;
    headers: string[];
    rows: (string | number)[][];
  };
}

/**
 * Cegah injeksi rumus pada Excel/CSV ketika teks dimulai dengan =, +, -, @, tab, atau CR.
 */
function sanitizeCell(value: string | number): string | number {
  if (typeof value === 'number') return value;
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function formatPrintDateId(): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

export function exportReportToPdf(options: ReportExportOptions): void {
  const doc = new jsPDF({
    orientation: options.headers.length > 7 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const printDate = formatPrintDateId();

  // Kop / Identitas Sekolah
  doc.setFillColor(13, 92, 70); // #0D5C46
  doc.rect(0, 0, pageWidth, 6, 'F');

  let headerTextX = marginX;
  const safeDataLogoMatch = options.logoUrl
    ?.trim()
    .match(/^data:image\/(png|jpeg|webp);base64,/i);
  if (options.logoUrl && safeDataLogoMatch) {
    try {
      const imgType = safeDataLogoMatch[1].toUpperCase();
      doc.addImage(options.logoUrl.trim(), imgType === 'JPEG' ? 'JPEG' : imgType, marginX, 10, 16, 16);
      headerTextX = marginX + 20;
    } catch {
      headerTextX = marginX;
    }
  }

  doc.setTextColor(23, 35, 30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(options.schoolName.toUpperCase(), headerTextX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 97, 90);
  if (options.schoolSubtitle) {
    doc.text(options.schoolSubtitle, headerTextX, 21);
  }
  if (options.schoolAddress) {
    doc.text(options.schoolAddress, headerTextX, 26);
  }

  // Garis pemisah emas + hijau
  doc.setDrawColor(196, 161, 90);
  doc.setLineWidth(0.7);
  doc.line(marginX, 30, pageWidth - marginX, 30);

  // Judul Laporan & Periode
  doc.setTextColor(13, 92, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(options.title, marginX, 38);

  doc.setTextColor(82, 97, 90);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Periode: ${options.periodLabel}`, marginX, 43);
  doc.text(`Tanggal pembuatan: ${printDate}`, pageWidth - marginX, 43, { align: 'right' });

  // Strip Ringkasan
  let currentY = 48;
  if (options.summaryItems.length > 0) {
    const gap = 3;
    const boxWidth =
      (pageWidth - marginX * 2 - gap * (options.summaryItems.length - 1)) /
      options.summaryItems.length;

    options.summaryItems.forEach((item, idx) => {
      const x = marginX + idx * (boxWidth + gap);
      doc.setFillColor(250, 248, 243);
      doc.setDrawColor(228, 223, 211);
      doc.roundedRect(x, currentY, boxWidth, 14, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(82, 97, 90);
      doc.text(item.label, x + 2.5, currentY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(23, 35, 30);
      doc.text(item.value, x + 2.5, currentY + 11);
    });
    currentY += 20;
  }

  // Tabel Rekapitulasi
  autoTable(doc, {
    startY: currentY,
    head: [options.headers],
    body: options.rows.map((r) => r.map((c) => String(c ?? ''))),
    margin: { left: marginX, right: marginX, bottom: 18 },
    theme: 'grid',
    headStyles: {
      fillColor: [13, 92, 70],
      textColor: [250, 248, 243],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [23, 35, 30],
      lineColor: [228, 223, 211],
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [250, 248, 243],
    },
  });

  // Ambil posisi Y akhir tabel
  const lastTableY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? currentY + 20;

  let sigY = lastTableY + 12;
  if (sigY + 34 > pageHeight - 10) {
    doc.addPage();
    sigY = 24;
  }

  const sigX = pageWidth - marginX - 65;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(23, 35, 30);
  doc.text(`Dicetak tanggal: ${printDate}`, sigX, sigY);
  doc.text('Mengetahui,', sigX, sigY + 5);
  doc.text('Kepala Sekolah / Madrasah', sigX, sigY + 10);

  doc.setDrawColor(120, 134, 127);
  doc.line(sigX, sigY + 27, sigX + 58, sigY + 27);
  doc.setFont('helvetica', 'bold');
  doc.text(options.principalName || '____________________________', sigX, sigY + 32);

  // Nomor halaman pada footer
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 134, 127);
    doc.text(
      `SIHADIR · ${options.title} · Halaman ${i} dari ${totalPages}`,
      marginX,
      pageHeight - 8
    );
  }

  doc.save(`${options.filenameBase}.pdf`);
}

export function exportReportToExcel(options: ReportExportOptions): void {
  const wb = XLSX.utils.book_new();
  const printDate = formatPrintDateId();

  const metaRows: (string | number)[][] = [
    [sanitizeCell(options.title)],
    ['Sekolah / Instansi', sanitizeCell(options.schoolName)],
    ['Identitas', sanitizeCell(options.schoolSubtitle)],
    ['Periode', sanitizeCell(options.periodLabel)],
    ['Tanggal Pembuatan', sanitizeCell(printDate)],
    [],
    ['Ringkasan', ...options.summaryItems.map((i) => `${i.label}: ${i.value}`)],
    [],
    options.headers.map(sanitizeCell),
    ...options.rows.map((r) => r.map(sanitizeCell)),
    [],
    ['Mengetahui, Kepala Sekolah / Madrasah', sanitizeCell(options.principalName || '')],
  ];

  const ws = XLSX.utils.aoa_to_sheet(metaRows);
  ws['!cols'] = options.headers.map((h, colIdx) => {
    let maxLen = h.length;
    for (const r of options.rows) {
      const len = String(r[colIdx] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
  });

  XLSX.utils.book_append_sheet(wb, ws, 'Rekapitulasi');

  if (options.detailSheet && options.detailSheet.rows.length > 0) {
    const detailData: (string | number)[][] = [
      options.detailSheet.headers.map(sanitizeCell),
      ...options.detailSheet.rows.map((r) => r.map(sanitizeCell)),
    ];
    const wsDetail = XLSX.utils.aoa_to_sheet(detailData);
    wsDetail['!cols'] = options.detailSheet.headers.map((h, idx) => {
      let maxLen = h.length;
      for (const r of options.detailSheet!.rows) {
        const len = String(r[idx] ?? '').length;
        if (len > maxLen) maxLen = len;
      }
      return { wch: Math.min(Math.max(maxLen + 3, 12), 38) };
    });
    XLSX.utils.book_append_sheet(wb, wsDetail, options.detailSheet.name.slice(0, 31));
  }

  XLSX.writeFile(wb, `${options.filenameBase}.xlsx`);
}

export function exportReportToCsv(options: ReportExportOptions): void {
  const quoteCsv = (cell: string | number) => {
    const safe = String(sanitizeCell(cell));
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [
    options.headers.map(quoteCsv).join(','),
    ...options.rows.map((r) => r.map(quoteCsv).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${options.filenameBase}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
