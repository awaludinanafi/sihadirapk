import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const SHARED_URL = 'https://ais-pre-edltjs6lijyvitsndwyu54-749685735364.asia-northeast1.run.app';
const DEV_URL = 'https://ais-dev-edltjs6lijyvitsndwyu54-749685735364.asia-northeast1.run.app';
const DATE_LABEL = '21 Desember 2026';

// Palette SIHADIR
const EMERALD: [number, number, number] = [13, 92, 70]; // #0D5C46
const DEEP_GREEN: [number, number, number] = [9, 65, 50]; // #094132
const GOLD: [number, number, number] = [196, 161, 90]; // #C4A15A
const IVORY: [number, number, number] = [250, 248, 243]; // #FAF8F3
const SAND: [number, number, number] = [242, 239, 231]; // #F2EFE7
const BORDER: [number, number, number] = [220, 214, 200]; // #DCD6C8
const INK: [number, number, number] = [23, 35, 30]; // #17231E
const MUTED: [number, number, number] = [82, 97, 90]; // #52615A
const SOFT_EMERALD: [number, number, number] = [231, 240, 236]; // #E7F0EC
const SOFT_GOLD: [number, number, number] = [246, 240, 224]; // #F6F0E0

function drawHeader(doc: jsPDF, sectionLabel: string, pageW: number) {
  doc.setFillColor(...EMERALD);
  doc.rect(0, 0, pageW, 3.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...EMERALD);
  doc.text('SIHADIR  |  PRODUCT REQUIREMENTS DOCUMENT (PRD)', 16, 12);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...MUTED);
  doc.text(sectionLabel, pageW - 16, 12, { align: 'right' });

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.line(16, 15, pageW - 16, 15);
}

function drawFooter(doc: jsPDF, pageNum: number, totalPages: number, pageW: number, pageH: number) {
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(16, pageH - 12, pageW - 16, pageH - 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('SIHADIR — Sistem Informasi Kehadiran Sekolah dan Madrasah', 16, pageH - 7.5);
  doc.text(`Halaman ${pageNum} dari ${totalPages}`, pageW - 16, pageH - 7.5, { align: 'right' });
}

function drawSectionHeading(doc: jsPDF, numberLabel: string, title: string, y: number, pageW: number): number {
  doc.setFillColor(...SOFT_EMERALD);
  doc.roundedRect(16, y, 10, 7, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...EMERALD);
  doc.text(numberLabel, 21, y + 4.8, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...INK);
  doc.text(title, 29, y + 5.2);

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.45);
  doc.line(16, y + 9, pageW - 16, y + 9);
  return y + 15;
}

function drawParagraph(doc: jsPDF, text: string, x: number, y: number, maxW: number, lineH = 5.1, size = 9.5): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(size);
  doc.setTextColor(...INK);
  const lines = doc.splitTextToSize(text, maxW);
  doc.text(lines, x, y, { lineHeightFactor: lineH / (size * 0.3528) });
  return y + lines.length * lineH;
}

function drawFlowBox(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  subtitle: string,
  fill: [number, number, number] = [255, 255, 255],
  stroke: [number, number, number] = EMERALD,
  titleColor: [number, number, number] = INK
) {
  doc.setFillColor(...fill);
  doc.setDrawColor(...stroke);
  doc.setLineWidth(0.4);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...titleColor);
  const tLines = doc.splitTextToSize(title, w - 4);
  const subLines = subtitle ? doc.splitTextToSize(subtitle, w - 4) : [];
  const totalH = tLines.length * 3.1 + subLines.length * 2.8 + (subLines.length ? 0.6 : 0);
  let curY = y + (h - totalH) / 2 + 2.4;

  doc.text(tLines, x + w / 2, curY, { align: 'center' });
  curY += tLines.length * 3.1 + 0.5;
  if (subLines.length) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text(subLines, x + w / 2, curY, { align: 'center' });
  }
}

function drawArrowH(doc: jsPDF, x1: number, y: number, x2: number) {
  doc.setDrawColor(...EMERALD);
  doc.setLineWidth(0.4);
  doc.line(x1, y, x2, y);
  const dir = x2 >= x1 ? 1 : -1;
  doc.setFillColor(...EMERALD);
  doc.triangle(x2, y, x2 - dir * 2.1, y - 1.2, x2 - dir * 2.1, y + 1.2, 'F');
}

function drawErdBox(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  tableName: string,
  fields: string[],
  headerColor: [number, number, number] = EMERALD
) {
  const headH = 5.8;
  const rowH = 3.22;
  const totalH = headH + fields.length * rowH + 1.4;

  // Shadow
  doc.setFillColor(232, 228, 218);
  doc.roundedRect(x + 0.7, y + 0.7, w, totalH, 1.3, 1.3, 'F');

  // Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...headerColor);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, w, totalH, 1.3, 1.3, 'FD');

  // Header
  doc.setFillColor(...headerColor);
  doc.roundedRect(x, y, w, headH, 1.3, 1.3, 'F');
  doc.rect(x, y + headH - 1.5, w, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.7);
  doc.setTextColor(255, 255, 255);
  doc.text(tableName, x + 2.2, y + 4.2);

  // Fields
  doc.setFont('courier', 'normal');
  doc.setFontSize(5.55);
  fields.forEach((f, idx) => {
    const fy = y + headH + 2.8 + idx * rowH;
    if (f.startsWith('PK')) {
      doc.setTextColor(...DEEP_GREEN);
      doc.setFont('courier', 'bold');
    } else if (f.startsWith('FK')) {
      doc.setTextColor(125, 92, 24);
      doc.setFont('courier', 'normal');
    } else {
      doc.setTextColor(...INK);
      doc.setFont('courier', 'normal');
    }
    doc.text(f, x + 2, fy);
  });

  return { x, y, w, h: totalH, cx: x + w / 2, cy: y + totalH / 2, r: x + w, b: y + totalH };
}

function drawRelLine(
  doc: jsPDF,
  points: [number, number][],
  label: string,
  labelPos: [number, number],
  color: [number, number, number] = [130, 142, 136]
) {
  doc.setDrawColor(...color);
  doc.setLineWidth(0.32);
  for (let i = 0; i < points.length - 1; i++) {
    doc.line(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
  }
  doc.setFillColor(...color);
  doc.circle(points[0][0], points[0][1], 0.7, 'F');
  doc.circle(points[points.length - 1][0], points[points.length - 1][1], 0.7, 'F');

  if (label) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.1);
    const tw = doc.getTextWidth(label) + 1.8;
    doc.setFillColor(255, 255, 255);
    doc.rect(labelPos[0] - tw / 2, labelPos[1] - 2.1, tw, 3, 'F');
    doc.setTextColor(...DEEP_GREEN);
    doc.text(label, labelPos[0], labelPos[1], { align: 'center' });
  }
}

function buildPdf() {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pW = 210;
  const pH = 297;

  // =========================================================================
  // PAGE 1 — COVER PAGE
  // =========================================================================
  doc.setFillColor(...DEEP_GREEN);
  doc.rect(0, 0, pW, 128, 'F');

  // Subtle decorative bars
  doc.setFillColor(...GOLD);
  doc.rect(0, 128, pW, 3, 'F');

  // Decorative octagram-like emblem (vector diamond overlay)
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.55);
  doc.rect(164, 24, 24, 24);
  doc.setLineWidth(0.35);
  // Rotated diamond via lines
  doc.line(176, 19, 193, 36);
  doc.line(193, 36, 176, 53);
  doc.line(176, 53, 159, 36);
  doc.line(159, 36, 176, 19);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...GOLD);
  doc.text('DOKUMEN SPESIFIKASI PRODUK  •  TUGAS PROYEK UAS', 20, 30);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(255, 255, 255);
  doc.text('SIHADIR', 20, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14.5);
  doc.setTextColor(235, 242, 238);
  doc.text('Sistem Informasi Kehadiran Sekolah dan Madrasah', 20, 66);

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.7);
  doc.line(20, 74, 96, 74);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('Product Requirements Document (PRD)', 20, 86);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(218, 230, 224);
  doc.text(
    'Platform multi-sekolah berbasis web untuk manajemen data akademik, jadwal pelajaran\nanti-bentrok, absensi digital siswa & guru, rekapitulasi, serta ekspor laporan resmi.',
    20,
    96
  );

  // Body Ivory Panel
  doc.setFillColor(...IVORY);
  doc.rect(0, 131, pW, pH - 131, 'F');

  // Metadata Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.4);
  doc.roundedRect(20, 145, pW - 40, 58, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...EMERALD);
  doc.text('Informasi Dokumen & Pengumpulan', 28, 155);

  doc.setDrawColor(...BORDER);
  doc.line(28, 158, pW - 28, 158);

  const metaRows: [string, string][] = [
    ['Nama Aplikasi', 'SIHADIR (Sistem Informasi Kehadiran Digital)'],
    ['Jenis Dokumen', 'Product Requirements Document (PRD) — Tugas Akhir / UAS'],
    ['Penyusun / Email', 'Awaludin Anafi  (awaludinanafi79@gmail.com)  |  NIM: [Isi NIM Anda]'],
    ['Program Studi / Kelas', '[Isi Nama Mata Kuliah / Program Studi / Kelas Anda]'],
    ['Tanggal Dokumen', DATE_LABEL],
    ['Tautan Aplikasi', SHARED_URL],
  ];

  let my = 165.5;
  metaRows.forEach(([k, v]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...MUTED);
    doc.text(k, 28, my);
    doc.setFont('helvetica', k === 'Tautan Aplikasi' ? 'normal' : 'normal');
    doc.setFontSize(k === 'Tautan Aplikasi' ? 7.6 : 8.8);
    doc.setTextColor(...(k === 'Tautan Aplikasi' ? EMERALD : INK));
    doc.text(v, 72, my);
    my += 6.2;
  });

  // Contents Summary Card
  doc.setFillColor(...SAND);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(20, 214, pW - 40, 58, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('Ringkasan Isi Dokumen', 28, 224);

  const toc = [
    ['01', 'Masalah & Latar Belakang', 'Hal. 2'],
    ['02', 'Pengguna, Peran & Matriks Hak Akses (RBAC)', 'Hal. 3'],
    ['03', 'Alur Kerja Aplikasi (User Flow Diagram)', 'Hal. 4'],
    ['04', 'Entity Relationship Diagram (ERD — 13 Tabel Supabase)', 'Hal. 5'],
    ['05', 'Kamus Entitas & Arsitektur Keamanan Data (RLS)', 'Hal. 6'],
    ['06', 'Fitur Utama Aplikasi & Status Implementasi', 'Hal. 7'],
    ['07', 'Lampiran Pengumpulan UAS (Link, Akun Demo & Stack)', 'Hal. 8'],
  ];

  let ty = 232.5;
  toc.forEach(([num, label, pg]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...EMERALD);
    doc.text(num, 28, ty);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...INK);
    doc.text(label, 38, ty);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MUTED);
    doc.text(pg, pW - 28, ty, { align: 'right' });
    ty += 5.4;
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text('Arsitektur: React 19 + TypeScript + Tailwind CSS v4 + Vite + Supabase (PostgreSQL, Auth, RLS)', pW / 2, 285, { align: 'center' });

  // =========================================================================
  // PAGE 2 — BAB 1: MASALAH & LATAR BELAKANG
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawHeader(doc, 'Bab 1  •  Latar Belakang Masalah', pW);

  let y = drawSectionHeading(doc, '01', 'Masalah & Latar Belakang', 23, pW);

  y = drawParagraph(
    doc,
    'Pencatatan kehadiran siswa dan guru di banyak sekolah dan madrasah masih mengandalkan buku absen kertas atau lembar kerja (spreadsheet) yang terpisah-pisah. Kondisi tersebut menyulitkan wali kelas, administrator sekolah, maupun pimpinan lembaga dalam memantau kedisiplinan secara cepat, akurat, dan terintegrasi.',
    16,
    y,
    pW - 32
  );

  y += 4;
  y = drawParagraph(
    doc,
    'SIHADIR (Sistem Informasi Kehadiran Sekolah dan Madrasah) dikembangkan untuk mengatasi permasalahan operasional tersebut dalam satu platform web multi-sekolah yang aman, terstruktur, dan mudah digunakan baik melalui komputer maupun telepon genggam.',
    16,
    y,
    pW - 32
  );

  y += 6;
  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['No', 'Permasalahan yang Dihadapi', 'Dampak Operasional', 'Solusi di SIHADIR']],
    body: [
      [
        '1',
        'Pencatatan absensi manual dengan kertas / buku kelas',
        'Rentan hilang, rusak, sulit dicari ulang, dan rawan kesalahan input atau duplikasi.',
        'Absensi digital berbasis jadwal dengan pencegahan data ganda di aplikasi dan PostgreSQL.',
      ],
      [
        '2',
        'Rekapitulasi kehadiran harian, bulanan, dan semester memakan waktu',
        'Guru/admin harus menghitung ulang secara manual menjelang rapat atau pembagian rapor.',
        'Rekap otomatis Hadir, Izin, Sakit, Alpa, persentase akurat, serta grafik tren real-time.',
      ],
      [
        '3',
        'Jadwal pelajaran sering bertabrakan antar kelas atau guru',
        'Mengganggu kegiatan belajar mengajar dan menyulitkan penugasan guru pengampu.',
        'Validasi anti-bentrok otomatis di sisi antarmuka dan trigger PostgreSQL.',
      ],
      [
        '4',
        'Pembuatan laporan resmi sekolah belum seragam',
        'Format laporan tidak konsisten dan membutuhkan penataan ulang kop/tanda tangan.',
        'Ekspor 1-klik ke PDF resmi (kop, logo, periode, tanda tangan kepsek), Excel, dan Cetak.',
      ],
      [
        '5',
        'Belum adanya pemisahan data yang aman antar sekolah & peran',
        'Risiko kebocoran data lintas lembaga atau guru/siswa melihat data yang bukan haknya.',
        'Isolasi multi-sekolah berbasis school_id, role, status aktif akun, dan Row Level Security (RLS).',
      ],
      [
        '6',
        'Sulitnya distribusi akun login unik untuk guru dan siswa',
        'Banyak sekolah memakai satu akun bersama sehingga jejak pencatat tidak terlacak.',
        'Sistem kode aktivasi sekali pakai agar tiap guru & siswa memiliki email/password sendiri.',
      ],
    ],
    headStyles: { fillColor: EMERALD, textColor: 255, fontSize: 8.5, fontStyle: 'bold', cellPadding: 3 },
    bodyStyles: { fontSize: 8.2, textColor: INK, cellPadding: 2.8, lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 47, fontStyle: 'bold' },
      2: { cellWidth: 57 },
      3: { cellWidth: 62 },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('Tujuan Pengembangan Produk', 16, y);
  y += 6;

  const goals = [
    'Menyediakan sistem manajemen data sekolah terpadu (profil sekolah, guru, kelas, siswa, jadwal, tahun ajaran, dan semester) dalam satu aplikasi responsif.',
    'Mempercepat pencatatan kehadiran siswa per jadwal pelajaran serta kehadiran mandiri guru dengan stempel waktu lokal dan anti-duplikasi.',
    'Menghasilkan rekapitulasi, statistik visual, dan dokumen laporan resmi (PDF/Excel/Cetak) yang siap digunakan oleh pihak sekolah maupun pengawas.',
    'Menjamin keamanan akses data multi-tenant menggunakan autentikasi Supabase, kode aktivasi mandiri, serta kebijakan Row Level Security (RLS).',
    'Menyediakan sarana komunikasi internal melalui pengumuman terjadwal dengan penanda status dibaca untuk guru dan siswa.',
  ];

  goals.forEach((g, idx) => {
    doc.setFillColor(...SOFT_GOLD);
    doc.roundedRect(16, y - 3.6, 5.5, 5.2, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...DEEP_GREEN);
    doc.text(String(idx + 1), 18.75, y - 0.1, { align: 'center' });
    y = drawParagraph(doc, g, 24.5, y, pW - 40.5, 4.4, 8.8);
    y += 1.4;
  });

  y += 2;
  // Ruang Lingkup card
  doc.setFillColor(...SOFT_EMERALD);
  doc.setDrawColor(...EMERALD);
  doc.setLineWidth(0.35);
  doc.roundedRect(16, y, pW - 32, 28, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('Ruang Lingkup & Sasaran Pengguna Awal', 21, y + 6.5);
  drawParagraph(
    doc,
    'SIHADIR dirancang untuk seluruh jenjang pendidikan dasar dan menengah di Indonesia — baik sekolah umum (SD/SMP/SMA/SMK) maupun madrasah (MI/MTs/MA) — dengan dukungan opsional NPSN dan NPYP secara terpisah. Aplikasi dapat diakses langsung melalui peramban modern di desktop maupun ponsel tanpa instalasi tambahan.',
    21,
    y + 12,
    pW - 42,
    4.3,
    8.5
  );

  // =========================================================================
  // PAGE 3 — BAB 2: PENGGUNA & HAK AKSES (RBAC)
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawHeader(doc, 'Bab 2  •  Pengguna & Hak Akses', pW);

  y = drawSectionHeading(doc, '02', 'Pengguna Aplikasi & Perannya (RBAC)', 23, pW);

  y = drawParagraph(
    doc,
    'SIHADIR menerapkan pembagian hak akses berbasis peran (Role-Based Access Control) yang dikunci langsung di level database PostgreSQL melalui Row Level Security (RLS) dan trigger anti-eskalasi peran. Setiap akun memiliki email serta kata sandi pribadi dan hanya dapat mengakses data sesuai perannya.',
    16,
    y,
    pW - 32
  );

  y += 5;
  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['Peran (Role)', 'Cakupan Data', 'Tanggung Jawab & Hak Akses Utama']],
    body: [
      [
        'Super Admin\n(super_admin)',
        'Seluruh sekolah\n(lintas tenant)',
        'Memantau seluruh sekolah/madrasah yang terdaftar, melihat statistik agregat & laporan lintas sekolah, mengelola profil/pengaturan tiap sekolah, serta mengaktifkan atau menonaktifkan akun sesuai kewenangannya.',
      ],
      [
        'Admin Sekolah\n(school_admin)',
        'Hanya 1 sekolah\n(school_id sendiri)',
        'Mengelola profil & logo sekolah, data guru, kelas, siswa, jadwal pelajaran anti-bentrok, tahun ajaran & semester aktif, membuat/membatalkan kode aktivasi Guru & Siswa, memantau absensi guru & siswa, membuat pengumuman, menonaktifkan akun guru/siswa, dan mengekspor laporan sekolahnya.',
      ],
      [
        'Guru\n(teacher)',
        'Kelas & penugasan\ndi sekolah sendiri',
        'Mencatat absensi digital siswa (Hadir, Izin, Sakit, Alpa) beserta catatan per jadwal pelajaran yang diampu, mencatat kehadiran mandiri guru, melihat riwayat serta laporan kelas binaannya, dan membaca pengumuman untuk guru.',
      ],
      [
        'Siswa\n(student)',
        'Hanya data milik\npribadi',
        'Melihat riwayat kehadiran pribadi, melihat jadwal/ringkasan akun miliknya, membaca pengumuman yang ditujukan untuk siswa (dengan tanda sudah dibaca), serta memperbarui profil dasar dan kata sandi akun.',
      ],
    ],
    headStyles: { fillColor: EMERALD, textColor: 255, fontSize: 8.6, fontStyle: 'bold', cellPadding: 3 },
    bodyStyles: { fontSize: 8.2, textColor: INK, cellPadding: 3, lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: {
      0: { cellWidth: 32, fontStyle: 'bold', textColor: DEEP_GREEN },
      1: { cellWidth: 33 },
      2: { cellWidth: 113 },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('Matriks Izin Akses Fitur', 16, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['Modul / Fitur', 'Super Admin', 'Admin Sekolah', 'Guru', 'Siswa']],
    body: [
      ['Dashboard Statistik & Aktivitas', 'Semua Sekolah', 'Sekolah Sendiri', 'Ringkasan Tugas', 'Ringkasan Pribadi'],
      ['Profil Sekolah & Logo Resmi', 'Kelola Semua', 'Kelola Sendiri', 'Baca', 'Baca'],
      ['Tahun Ajaran & Semester Aktif', 'Kelola Semua', 'Kelola Sendiri', 'Baca', 'Baca'],
      ['Manajemen Data Guru', 'Kelola Semua', 'Kelola (CRUD)', 'Baca', '—'],
      ['Manajemen Data Kelas', 'Kelola Semua', 'Kelola (CRUD)', 'Baca', '—'],
      ['Manajemen Data Siswa', 'Kelola Semua', 'Kelola (CRUD)', 'Baca Sekolah', 'Data Pribadi'],
      ['Kode Aktivasi Akun Guru/Siswa', 'Buat / Batalkan', 'Buat / Batalkan', '—', '—'],
      ['Jadwal Pelajaran Anti-Bentrok', 'Kelola Semua', 'Kelola (CRUD)', 'Baca', 'Baca'],
      ['Absensi Digital Siswa', 'Pantau Semua', 'Kelola / Pantau', 'Input Kelas Diampu', 'Riwayat Pribadi'],
      ['Absensi Mandiri Guru', 'Pantau Semua', 'Input / Pantau', 'Input Diri Sendiri', '—'],
      ['Rekapitulasi & Ekspor PDF/Excel', 'Semua Sekolah', 'Sekolah Sendiri', 'Kelas Penugasan', 'Riwayat Pribadi'],
      ['Pengumuman & Status Dibaca', 'Kelola Semua', 'Kelola (CRUD)', 'Baca (All/Guru)', 'Baca (All/Siswa)'],
      ['Pengaturan Akun & Password', 'Milik Sendiri', 'Milik + Nonaktifkan', 'Milik Sendiri', 'Milik Sendiri'],
      ['Ubah Role / Email Sendiri', 'Dibatasi Trigger', 'Diblokir Sistem', 'Diblokir Sistem', 'Diblokir Sistem'],
    ],
    headStyles: { fillColor: DEEP_GREEN, textColor: 255, fontSize: 8, fontStyle: 'bold', halign: 'center', cellPadding: 2.5 },
    bodyStyles: { fontSize: 7.7, textColor: INK, cellPadding: 2.3, halign: 'center', lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: SAND },
    columnStyles: {
      0: { cellWidth: 58, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 30 },
      2: { cellWidth: 30 },
      3: { cellWidth: 30 },
      4: { cellWidth: 30 },
    },
  });

  // =========================================================================
  // PAGE 4 — BAB 3: ALUR KERJA APLIKASI (USER FLOW)
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawHeader(doc, 'Bab 3  •  Alur Kerja (User Flow)', pW);

  y = drawSectionHeading(doc, '03', 'Alur Kerja Aplikasi (User Flow)', 23, pW);

  y = drawParagraph(
    doc,
    'Diagram di bawah menggambarkan 4 alur kerja utama penggunaan SIHADIR mulai dari pendaftaran sekolah baru, aktivasi akun mandiri bagi guru dan siswa, pencatatan absensi harian, hingga rekapitulasi dan ekspor laporan resmi.',
    16,
    y,
    pW - 32
  );

  y += 6;
  const lanes = [
    {
      label: 'ALUR A — Pendaftaran & Penyiapan Sekolah Baru (Admin Sekolah)',
      steps: [
        ['1. Daftar Sekolah', 'Isi nama, jenjang, NPSN/NPYP opsional, email admin'],
        ['2. Auth & Onboarding', 'Akun Supabase + RPC membuat schools & profiles'],
        ['3. Setup Master', 'Atur tahun ajaran, semester & logo sekolah'],
        ['4. Data Akademik', 'Tambah guru, kelas, siswa & jadwal anti-bentrok'],
      ],
      accent: EMERALD,
      bg: SOFT_EMERALD,
    },
    {
      label: 'ALUR B — Distribusi & Aktivasi Akun Mandiri (Guru & Siswa)',
      steps: [
        ['1. Buat Kode', 'Admin membuat kode 12 karakter (sekali pakai, 7 hari)'],
        ['2. Bagikan Undangan', 'Salin kode/pesan tautan aktivasi ke guru/siswa'],
        ['3. Aktivasi Mandiri', 'Guru/siswa daftar email & password + input kode'],
        ['4. Masuk Dashboard', 'RPC menautkan profile_id & arahkan sesuai peran'],
      ],
      accent: [140, 109, 46] as [number, number, number],
      bg: SOFT_GOLD,
    },
    {
      label: 'ALUR C — Operasional Absensi Harian (Guru & Admin)',
      steps: [
        ['1. Login & Cek Status', 'Cek sesi & pastikan is_active = true'],
        ['2. Pilih Kelas & Jadwal', 'Tampilkan siswa aktif pada kelas & tanggal terpilih'],
        ['3. Input Kehadiran', 'Hadir / Izin / Sakit / Alpa + catatan opsional'],
        ['4. Simpan Anti-Ganda', 'Upsert/cek duplikat & rekam waktu lokal + pencatat'],
      ],
      accent: EMERALD,
      bg: SOFT_EMERALD,
    },
    {
      label: 'ALUR D — Rekapitulasi, Pengumuman & Ekspor Laporan',
      steps: [
        ['1. Filter Periode', 'Pilih harian, 7 hari, bulan, semester, atau kustom'],
        ['2. Hitung & Deduplikasi', 'Sistem hitung total, persentase & grafik tren'],
        ['3. Ekspor / Cetak', 'Unduh PDF resmi (kop + TTD), Excel (.xlsx), atau Print'],
        ['4. Pengumuman', 'Admin terbitkan info; guru/siswa tandai sudah dibaca'],
      ],
      accent: DEEP_GREEN,
      bg: SAND,
    },
  ];

  const boxW = 38;
  const boxH = 19.5;
  const gapX = 6.5;

  lanes.forEach((lane) => {
    doc.setFillColor(...lane.bg);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.35);
    doc.roundedRect(16, y, pW - 32, 33, 2.2, 2.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...lane.accent);
    doc.text(lane.label, 20, y + 6.2);

    let bx = 20;
    const by = y + 9.5;
    lane.steps.forEach(([title, desc], i) => {
      drawFlowBox(doc, bx, by, boxW, boxH, title, desc, [255, 255, 255], lane.accent, INK);
      if (i < lane.steps.length - 1) {
        drawArrowH(doc, bx + boxW + 0.7, by + boxH / 2, bx + boxW + gapX - 0.7);
      }
      bx += boxW + gapX;
    });

    y += 37.5;
  });

  y += 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('Catatan Pengendalian Alur Penting', 16, y);
  y += 5.5;

  const flowNotes = [
    '•  Pencegahan login akun nonaktif: bila Admin menonaktifkan akun (is_active = false), sesi otomatis ditolak saat login/sinkronisasi dan helper RLS memutus akses data.',
    '•  Kode aktivasi aman: kode asli tidak pernah disimpan dalam database (hanya hash SHA-256), hangus setelah dipakai 1 kali, dan kedaluwarsa otomatis setelah 7 hari.',
    '•  Pemulihan onboarding otomatis: bila akun Auth sempat dibuat sebelum skema lengkap, aplikasi otomatis memanggil RPC onboarding/aktivasi saat pengguna masuk.',
    '•  Anti-bentrok jadwal berlapis: pengecekan tumpang tindih jam dilakukan di formulir frontend sekaligus dijaga oleh trigger prevent_schedule_conflict() di PostgreSQL.',
    '•  Anti-duplikasi absensi berlapis: ditangani lewat pre-fill status tersimpan, upsert berbasis schedule_id, lookup-then-update untuk schedule_id NULL, dan indeks unik parsial.',
  ];
  flowNotes.forEach((n) => {
    y = drawParagraph(doc, n, 18, y, pW - 36, 4.6, 8.6);
    y += 1.6;
  });

  // =========================================================================
  // PAGE 5 — BAB 4: ERD (LANDSCAPE A4 FOR MAXIMUM CLARITY)
  // =========================================================================
  doc.addPage('a4', 'landscape');
  const lW = 297;
  const lH = 210;
  drawHeader(doc, 'Bab 4  •  Entity Relationship Diagram (ERD — 13 Tabel)', lW);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...INK);
  doc.text('04  Entity Relationship Diagram (ERD) — Basis Data Supabase PostgreSQL', 16, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('Seluruh entitas terisolasi berbasis school_id dengan Row Level Security (RLS).  PK = Primary Key  •  FK = Foreign Key  •  1:N = One-to-Many  •  0..1 = Opsional', 16, 27.8);

  // Legend
  doc.setFillColor(...EMERALD);
  doc.rect(223, 21.5, 4.5, 3, 'F');
  doc.setFontSize(6.5);
  doc.setTextColor(...INK);
  doc.text('Entitas Inti / Tenant', 229, 24);

  doc.setFillColor(140, 109, 46);
  doc.rect(223, 25.5, 4.5, 3, 'F');
  doc.text('Transaksi & Pengaturan', 229, 28);

  doc.setFillColor(...DEEP_GREEN);
  doc.rect(258, 21.5, 4.5, 3, 'F');
  doc.text('Autentikasi & Akses', 264, 24);

  // Draw boxes first — carefully spaced grid on 297x210 mm landscape
  // Col 1 (x=14): academic_years, semesters, announcements, announcement_reads
  const tSchools = drawErdBox(doc, 114, 34, 62, 'schools', [
    'PK id : uuid',
    '   name : text',
    '   level : school_level',
    '   npsn : text (opt, uniq)',
    '   npyp : text (opt)',
    '   address, phone, email',
    '   contact_name : text',
    '   principal_name : text',
    '   logo_url : text',
    '   academic_year : text',
    '   active_semester : text',
    '   admin_email : text (uniq)',
    '   account_status : text',
  ], EMERALD);

  const tProfiles = drawErdBox(doc, 216, 31, 64, 'profiles', [
    'PK id : uuid (auth.users)',
    'FK school_id : uuid (null)',
    '   full_name : text',
    '   email : text',
    '   phone : text',
    '   role : user_role',
    '   is_active : boolean',
    '   created_at : timestamptz',
  ], DEEP_GREEN);

  const tAcademicYears = drawErdBox(doc, 14, 36, 56, 'academic_years', [
    'PK id : uuid',
    'FK school_id : uuid',
    '   name : text (YYYY/YYYY)',
    '   start_date : date',
    '   end_date : date',
    '   is_active : boolean',
    '   created_at : timestamptz',
  ], [140, 109, 46]);

  const tSemesters = drawErdBox(doc, 14, 73, 56, 'semesters', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK academic_year_id : uuid',
    '   name : Ganjil | Genap',
    '   start_date : date',
    '   end_date : date',
    '   is_active : boolean',
  ], [140, 109, 46]);

  const tAnnouncements = drawErdBox(doc, 14, 113, 56, 'announcements', [
    'PK id : uuid',
    'FK school_id : uuid',
    '   title : text',
    '   body : text',
    '   audience : all|teachers|stu',
    '   status : draft|published',
    '   published_at : timestamptz',
    'FK created_by : uuid',
  ], [140, 109, 46]);

  const tAnnReads = drawErdBox(doc, 14, 158, 56, 'announcement_reads', [
    'PK/FK announcement_id : uuid',
    'PK/FK profile_id : uuid',
    '   read_at : timestamptz',
  ], [140, 109, 46]);

  // Middle row: classrooms, teachers, students
  const tClassrooms = drawErdBox(doc, 84, 96, 56, 'classrooms', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK homeroom_teacher_id',
    '   name : text',
    '   grade_level : text',
    '   academic_year : text',
    '   capacity : integer',
    '   created_at : timestamptz',
  ], EMERALD);

  const tTeachers = drawErdBox(doc, 152, 96, 58, 'teachers', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK profile_id : uuid (null)',
    '   nip_nuptk : text (opt)',
    '   full_name : text',
    '   email : text (uniq/sch)',
    '   phone, subject_specialty',
    '   gender, employment_status',
    '   is_active : boolean',
  ], EMERALD);

  const tStudents = drawErdBox(doc, 222, 99, 58, 'students', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK classroom_id : uuid',
    'FK profile_id : uuid (null)',
    '   nis_nisn : text (uniq/sch)',
    '   nisn : text (10 dgt opt)',
    '   email : text (opt uniq)',
    '   full_name, gender',
    '   birth_date, address',
    '   guardian_name, phone',
    '   is_active : boolean',
  ], EMERALD);

  // Bottom row: schedules, attendance_records, teacher_attendance_records, account_invites
  const tSchedules = drawErdBox(doc, 84, 145, 56, 'schedules', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK classroom_id : uuid',
    'FK teacher_id : uuid',
    '   day_of_week : int (1-6)',
    '   start_time : time',
    '   end_time : time',
    '   subject_or_activity',
    '   room_label : text',
  ], [140, 109, 46]);

  const tAttRecords = drawErdBox(doc, 152, 145, 62, 'attendance_records', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK student_id : uuid',
    'FK classroom_id : uuid',
    'FK schedule_id : uuid (null)',
    '   attendance_date : date',
    '   status : hadir|izin|sakit|alpa',
    '   notes : text',
    'FK recorded_by : uuid',
    '   recorded_at : timestamptz',
  ], [140, 109, 46]);

  const tTeacherAtt = drawErdBox(doc, 224, 150, 56, 'teacher_attendance', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK teacher_id : uuid',
    '   attendance_date : date',
    '   status : hadir|izin|sakit|t.h',
    '   notes : text',
    'FK recorded_by : uuid',
    '   recorded_at : timestamptz',
  ], [140, 109, 46]);

  const tInvites = drawErdBox(doc, 216, 65, 64, 'account_invites', [
    'PK id : uuid',
    'FK school_id : uuid',
    'FK teacher_id : uuid (null)',
    'FK student_id : uuid (null)',
    '   target_role, target_email',
    '   code_hash : text (SHA-256)',
    '   expires_at, used_at',
  ], DEEP_GREEN);

  // Clean non-overlapping orthogonal relationship connectors
  // schools -> academic_years (1:N)
  drawRelLine(doc, [[tSchools.x, 49], [tAcademicYears.r, 49]], '1:N', [92, 49]);
  // academic_years -> semesters (1:N)
  drawRelLine(doc, [[tAcademicYears.cx, tAcademicYears.b], [tSemesters.cx, tSemesters.y]], '1:N', [tAcademicYears.cx, 69]);
  // schools -> announcements (1:N) via x=76 channel
  drawRelLine(doc, [[tSchools.x, 56], [76, 56], [76, 128], [tAnnouncements.r, 128]], '1:N', [76, 92]);
  // announcements -> announcement_reads (1:N)
  drawRelLine(doc, [[tAnnouncements.cx, tAnnouncements.b], [tAnnReads.cx, tAnnReads.y]], '1:N', [tAnnouncements.cx, 152]);
  // schools -> profiles (1:N)
  drawRelLine(doc, [[tSchools.r, 49], [tProfiles.x, 49]], '1:N', [196, 49]);
  // schools -> account_invites (1:N)
  drawRelLine(doc, [[tSchools.r, 79], [tInvites.x, 79]], '1:N', [196, 79]);
  // schools -> classrooms (1:N)
  drawRelLine(doc, [[128, tSchools.b], [128, 91], [112, 91], [112, tClassrooms.y]], '1:N', [120, 91]);
  // schools -> teachers (1:N)
  drawRelLine(doc, [[160, tSchools.b], [160, 91], [181, 91], [181, tTeachers.y]], '1:N', [171, 91]);
  // schools -> students (1:N)
  drawRelLine(doc, [[170, tSchools.b], [170, 88], [211, 88], [211, 108], [tStudents.x, 108]], '1:N', [196, 88]);
  // teachers -> classrooms (homeroom 0..1)
  drawRelLine(doc, [[tTeachers.x, 113], [tClassrooms.r, 113]], 'wali', [146, 113]);
  // classrooms -> schedules (1:N)
  drawRelLine(doc, [[tClassrooms.cx, tClassrooms.b], [tSchedules.cx, tSchedules.y]], '1:N', [tClassrooms.cx, 138]);
  // teachers -> schedules (1:N)
  drawRelLine(doc, [[166, tTeachers.b], [166, 139], [124, 139], [124, tSchedules.y]], '1:N', [146, 139]);
  // schedules -> attendance_records (0..1:N)
  drawRelLine(doc, [[tSchedules.r, 165], [tAttRecords.x, 165]], '0..1:N', [146, 165]);
  // teachers -> teacher_attendance (1:N)
  drawRelLine(doc, [[203, tTeachers.b], [203, 141], [238, 141], [238, tTeacherAtt.y]], '1:N', [218, 141]);
  // students -> attendance_records (1:N)
  drawRelLine(doc, [[tStudents.x, 133], [217, 133], [217, 155], [tAttRecords.r, 155]], '1:N', [217, 146]);
  // classrooms -> students (1:N) along bottom-right of classrooms to students
  drawRelLine(doc, [[112, tClassrooms.b], [112, 136], [222, 136]], '1:N', [176, 136]);

  // Footer note for landscape page
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.6);
  doc.setTextColor(...MUTED);
  doc.text('Catatan: Nama tabel fisik untuk absensi guru di PostgreSQL adalah public.teacher_attendance_records. Kolom profiles.id merujuk langsung ke auth.users(id).', 16, lH - 15.5);

  // =========================================================================
  // PAGE 6 — KAMUS ENTITAS & KEAMANAN DATABASE
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawHeader(doc, 'Bab 4 (Lanjutan)  •  Kamus Data & Keamanan', pW);

  y = drawSectionHeading(doc, '4.2', 'Kamus 13 Entitas & Mekanisme Keamanan', 21, pW) - 2;

  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['Nama Tabel', 'Kunci Utama & Relasi Penting', 'Fungsi dalam Aplikasi']],
    body: [
      ['schools', 'PK id • uniq(npsn), uniq(admin_email)', 'Identitas sekolah/madrasah, jenjang, logo, kepsek, tahun ajaran & semester aktif.'],
      ['profiles', 'PK id (= auth.users) • FK school_id', 'Peran pengguna (super_admin/school_admin/teacher/student) & status aktif (is_active).'],
      ['teachers', 'PK id • FK school_id, profile_id', 'Biodata guru, NIP/NUPTK opsional, jenis kelamin, status kepegawaian, email unik/sekolah.'],
      ['classrooms', 'PK id • FK school_id, homeroom_teacher_id', 'Rombongan belajar, tingkat, wali kelas, tahun ajaran, dan kapasitas kelas.'],
      ['students', 'PK id • FK school_id, classroom_id, profile_id', 'Data siswa, NIS, NISN opsional (10 digit), email opsional, orang tua/wali, & status aktif.'],
      ['schedules', 'PK id • FK school_id, classroom_id, teacher_id', 'Jadwal pelajaran (Senin–Sabtu, jam mulai-selesai, mapel, ruang) dengan trigger anti-bentrok.'],
      ['attendance_records', 'PK id • FK school_id, student_id, classroom_id, schedule_id', 'Absensi siswa (Hadir/Izin/Sakit/Alpa), catatan, pencatat, waktu & anti-duplikat parsial NULL.'],
      ['teacher_attendance_records', 'PK id • FK school_id, teacher_id, recorded_by', 'Absensi mandiri/pantauan guru (Hadir/Izin/Sakit/Tidak Hadir) unik per tanggal.'],
      ['account_invites', 'PK id • FK school_id, teacher_id, student_id', 'Undangan aktivasi akun sekali pakai (hanya menyimpan hash SHA-256, berlaku 7 hari).'],
      ['academic_years', 'PK id • FK school_id', 'Daftar tahun ajaran (format YYYY/YYYY) dengan tepat 1 tahun ajaran aktif per sekolah.'],
      ['semesters', 'PK id • FK school_id, academic_year_id', 'Semester Ganjil/Genap terhubung ke tahun ajaran dengan 1 semester aktif per sekolah.'],
      ['announcements', 'PK id • FK school_id, created_by', 'Pengumuman sekolah bertarget (semua/guru/siswa) dengan status draf/terbit.'],
      ['announcement_reads', 'PK (announcement_id, profile_id)', 'Penanda sudah dibaca per pengguna untuk tiap pengumuman di sekolahnya.'],
    ],
    headStyles: { fillColor: EMERALD, textColor: 255, fontSize: 7.9, fontStyle: 'bold', cellPadding: 2.0 },
    bodyStyles: { fontSize: 7.15, textColor: INK, cellPadding: 1.75, lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: {
      0: { cellWidth: 49, font: 'courier', fontStyle: 'bold', textColor: DEEP_GREEN },
      1: { cellWidth: 56 },
      2: { cellWidth: 73 },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('Pengamanan Berlapis & Integritas Data (PostgreSQL + Supabase)', 16, y);
  y += 3.5;

  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['Lapisan Keamanan', 'Mekanisme Teknis yang Diterapkan']],
    body: [
      ['Row Level Security (RLS)', 'Aktif pada seluruh 13 tabel. Akses anonim (tanpa login) ditolak total dengan kode 42501 pada semua tabel & RPC.'],
      ['Helper Status Aktif', 'current_user_role() dan current_user_school_id() memvalidasi coalesce(is_active, true) = true sehingga akun nonaktif langsung kehilangan akses database.'],
      ['Trigger Anti-Eskalasi', 'prevent_role_self_elevation() mencegah pengguna mengubah role, school_id, email, maupun is_active sendiri.'],
      ['Proteksi Data Sekolah', 'prevent_school_restricted_field_changes() mencegah Admin Sekolah mengubah account_status, admin_email, atau id sekolah.'],
      ['Validasi Relasi Absensi', 'Kebijakan INSERT/UPDATE attendance_records memverifikasi student_id, classroom_id, dan schedule_id berada di sekolah yang sama.'],
      ['RPC SECURITY DEFINER', 'Seluruh fungsi admin (kode aktivasi, tahun ajaran/semester aktif, status akun) memakai search_path = public dan operator IS DISTINCT FROM.'],
      ['Integritas Jadwal & Absen', 'Trigger prevent_schedule_conflict() mencegah bentrok kelas/guru; unique index parsial mencegah duplikasi absen ketika schedule_id NULL.'],
      ['Keamanan Frontend', 'Tidak ada service_role key di kode klien; sanitasi rumus Excel/CSV pada ekspor; validasi URL/format logo gambar (PNG/JPG/WebP).'],
    ],
    headStyles: { fillColor: DEEP_GREEN, textColor: 255, fontSize: 7.9, fontStyle: 'bold', cellPadding: 2.0 },
    bodyStyles: { fontSize: 7.25, textColor: INK, cellPadding: 1.85, lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: SAND },
    columnStyles: {
      0: { cellWidth: 44, fontStyle: 'bold', textColor: DEEP_GREEN },
      1: { cellWidth: 134 },
    },
  });

  // =========================================================================
  // PAGE 7 — BAB 5: FITUR UTAMA APLIKASI
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawHeader(doc, 'Bab 5  •  Fitur Utama Aplikasi', pW);

  y = drawSectionHeading(doc, '05', 'Daftar & Penjelasan Fitur Utama', 23, pW);

  y = drawParagraph(
    doc,
    'Seluruh fitur berikut telah terimplementasi pada SIHADIR dan terhubung langsung ke basis data Supabase PostgreSQL (tanpa data dummy sebagai pengganti database).',
    16,
    y,
    pW - 32
  );

  y += 5;
  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['No', 'Modul / Fitur Utama', 'Deskripsi Kemampuan Utama', 'Status']],
    body: [
      [
        '1',
        'Landing Page & Pendaftaran Sekolah',
        'Halaman publik responsif berisi informasi SIHADIR, alur pendaftaran sekolah/madrasah baru (NPSN & NPYP opsional terpisah), halaman Login, Lupa Password, dan Aktivasi Akun Mandiri.',
        'Selesai',
      ],
      [
        '2',
        'Dashboard & Ringkasan Aktivitas',
        'Menampilkan jumlah guru, siswa, kelas, ringkasan status kehadiran, grafik kehadiran 7/30 hari/bulanan, pengumuman terbaru, dan aktivitas pengelolaan data dari database asli.',
        'Selesai',
      ],
      [
        '3',
        'Profil Sekolah & Pengaturan Sistem',
        'Mengelola nama sekolah, jenjang, logo resmi (upload PNG/JPG/WebP maks. 150 KB atau URL HTTPS), NPSN, NPYP, alamat, kontak, nama kepala sekolah, serta aktivasi/penonaktifan akun guru/siswa.',
        'Selesai',
      ],
      [
        '4',
        'Tahun Ajaran & Semester',
        'Tambah/edit tahun ajaran (format YYYY/YYYY), kelola Semester Ganjil & Genap, penetapan status aktif secara atomik lewat RPC, dan penyimpanan riwayat periode sebelumnya.',
        'Selesai',
      ],
      [
        '5',
        'Manajemen Guru, Kelas & Siswa',
        'Operasi CRUD lengkap beserta pencarian dan filter. Guru menyimpan NIP/NUPTK opsional & status kepegawaian; kelas menghitung jumlah siswa otomatis & wali kelas; siswa mendukung NIS & NISN opsional.',
        'Selesai',
      ],
      [
        '6',
        'Aktivasi Akun Mandiri Guru & Siswa',
        'Admin membuat kode aktivasi 12 karakter sekali pakai (berlaku 7 hari, tersimpan sebagai hash SHA-256) beserta pesan undangan siap salin agar guru/siswa login memakai email masing-masing.',
        'Selesai',
      ],
      [
        '7',
        'Manajemen Jadwal Pelajaran Anti-Bentrok',
        'Pengelolaan jadwal per hari (Senin–Sabtu), jam mulai/selesai, mapel, ruang, kelas, dan guru pengampu; filter per hari/kelas/guru; validasi anti-bentrok di aplikasi & trigger PostgreSQL.',
        'Selesai',
      ],
      [
        '8',
        'Absensi Digital Siswa & Absensi Guru',
        'Absensi siswa per kelas & jadwal (Hadir/Izin/Sakit/Alpa + catatan + tombol Hadir Semua), absensi mandiri guru (Hadir/Izin/Sakit/Tidak Hadir), stempel waktu lokal, dan pencegahan data ganda.',
        'Selesai',
      ],
      [
        '9',
        'Rekapitulasi, Riwayat & Ekspor Laporan',
        'Rekap per siswa, kelas, guru, dan sekolah; filter tanggal/minggu/bulan/semester/kustom; grafik Recharts; ekspor PDF resmi (kop, logo, periode, TTD kepsek), Excel (.xlsx), CSV, dan cetak.',
        'Selesai',
      ],
      [
        '10',
        'Pengumuman & Pengaturan Akun',
        'Pengumuman bertarget (Guru & Siswa / Guru / Siswa) dengan status draf/terbit dan tanda sudah dibaca; pengguna dapat memperbarui profil dasar dan password lewat Supabase Auth.',
        'Selesai',
      ],
      [
        '11',
        'Pengajuan Izin Daring Siswa',
        'Kerangka antarmuka formulir izin/sakit untuk siswa sudah tersedia; pengiriman langsung ke wali kelas menunggu penambahan tabel permohonan izin (leave_requests) pada iterasi lanjutan.',
        'Rencana\nLanjutan',
      ],
    ],
    headStyles: { fillColor: EMERALD, textColor: 255, fontSize: 8.2, fontStyle: 'bold', cellPadding: 2.6 },
    bodyStyles: { fontSize: 7.75, textColor: INK, cellPadding: 2.5, lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 43, fontStyle: 'bold', textColor: DEEP_GREEN },
      2: { cellWidth: 105 },
      3: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Responsive & UX note
  doc.setFillColor(...SOFT_GOLD);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.35);
  doc.roundedRect(16, y, pW - 32, 24, 2.2, 2.2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('Responsivitas, Pengalaman Pengguna & Audit Kualitas', 21, y + 6.5);
  drawParagraph(
    doc,
    'Antarmuka SIHADIR menggunakan palet warna putih gading, hijau zamrud, dan aksen emas yang tenang dengan sidebar drawer untuk layar ponsel, tabel responsif overflow-x-auto, serta layout khusus cetak (@media print). Audit keamanan kode, uji unit deduplikasi/persentase, kompilasi produksi, dan verifikasi akses anonim ke 13 tabel & 8 RPC Supabase telah lulus.',
    21,
    y + 12,
    pW - 42,
    4.3,
    8.2
  );

  // =========================================================================
  // PAGE 8 — LAMPIRAN PENGUMPULAN UAS
  // =========================================================================
  doc.addPage('a4', 'portrait');
  drawHeader(doc, 'Lampiran  •  Pengumpulan Tugas UAS', pW);

  y = drawSectionHeading(doc, '06', 'Lampiran Pengumpulan & Tumpukan Teknologi', 23, pW);

  // Link Aplikasi Card
  doc.setFillColor(...SOFT_EMERALD);
  doc.setDrawColor(...EMERALD);
  doc.setLineWidth(0.45);
  doc.roundedRect(16, y, pW - 32, 34, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('1. Tautan Aplikasi SIHADIR (Akses Langsung)', 21, y + 7.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  doc.text('Shared App URL (untuk dikumpulkan ke dosen):', 21, y + 14.5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...EMERALD);
  doc.text(SHARED_URL, 21, y + 19.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(`Development URL (cadangan penguji internal): ${DEV_URL}`, 21, y + 26.2);
  doc.text('Catatan: Sebelum mengumpulkan, pastikan tautan Shared sudah dibuka di mode Incognito dan dapat diakses tanpa error.', 21, y + 30.8);

  y += 42;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('2. Tabel Akun Demo untuk Penguji (Isi Sebelum Dikumpulkan)', 16, y);
  y += 3.5;

  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['Peran', 'Email Akun Demo', 'Kata Sandi Demo', 'Catatan Pengujian']],
    body: [
      ['Super Admin', '[isi email super admin demo]', '[isi password demo]', 'Memantau seluruh sekolah & pengaturan sistem.'],
      ['Admin Sekolah', '[isi email admin sekolah demo]', '[isi password demo]', 'CRUD guru, kelas, siswa, jadwal, laporan & undangan.'],
      ['Guru', '[isi email guru demo]', '[isi password demo]', 'Input absensi siswa & absensi mandiri guru.'],
      ['Siswa', '[isi email siswa demo]', '[isi password demo]', 'Melihat riwayat kehadiran & pengumuman siswa.'],
    ],
    headStyles: { fillColor: EMERALD, textColor: 255, fontSize: 8.1, fontStyle: 'bold', cellPadding: 2.5 },
    bodyStyles: { fontSize: 7.75, textColor: INK, cellPadding: 3, lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: IVORY },
    columnStyles: {
      0: { cellWidth: 28, fontStyle: 'bold', textColor: DEEP_GREEN },
      1: { cellWidth: 48, textColor: MUTED },
      2: { cellWidth: 38, textColor: MUTED },
      3: { cellWidth: 64 },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('3. Tumpukan Teknologi (Tech Stack)', 16, y);
  y += 3.5;

  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    head: [['Komponen', 'Teknologi', 'Peran dalam SIHADIR']],
    body: [
      ['Frontend Framework', 'React 19 + TypeScript', 'Antarmuka SPA modular yang type-safe dan responsif.'],
      ['Styling & Ikon', 'Tailwind CSS v4 + Lucide React', 'Sistem desain modern, palet ivory/zamrud/emas, dan ikon konsisten.'],
      ['Build Tool', 'Vite 8', 'Kompilasi cepat dan bundling aset produksi.'],
      ['Backend & Database', 'Supabase (PostgreSQL + Auth + RLS)', 'Autentikasi email/password, 13 tabel relasional, trigger, & 8 RPC aman.'],
      ['Visualisasi Data', 'Recharts', 'Grafik tren kehadiran harian, mingguan, dan bulanan.'],
      ['Ekspor Dokumen', 'jsPDF + AutoTable & SheetJS (xlsx)', 'Ekspor laporan resmi PDF, file Excel (.xlsx), dan CSV aman.'],
    ],
    headStyles: { fillColor: DEEP_GREEN, textColor: 255, fontSize: 8.1, fontStyle: 'bold', cellPadding: 2.5 },
    bodyStyles: { fontSize: 7.8, textColor: INK, cellPadding: 2.4, lineColor: BORDER, lineWidth: 0.25 },
    alternateRowStyles: { fillColor: SAND },
    columnStyles: {
      0: { cellWidth: 38, fontStyle: 'bold' },
      1: { cellWidth: 58 },
      2: { cellWidth: 82 },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Checklist
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...DEEP_GREEN);
  doc.text('4. Daftar Periksa Akhir Sebelum Pengumpulan UAS', 16, y);
  y += 5.5;

  const checks = [
    'Lengkapi identitas diri (NIM, Program Studi, Kelas, Mata Kuliah) pada halaman sampul jika diperlukan dosen.',
    'Uji buka Shared App URL di jendela Incognito / perangkat lain untuk memastikan tidak terkunci atau error.',
    'Isi email dan password akun demo khusus pengujian (bukan akun pribadi utama) sebelum melampirkan ke LMS.',
    'Pastikan seluruh 13 tabel & 8 RPC Supabase aktif (telah terverifikasi) dan data contoh sekolah demo sudah terisi rapi.',
    'Periksa seluruh diagram User Flow, ERD, dan tabel pada PDF ini sudah terbaca jelas sebelum diunggah.',
  ];

  checks.forEach((c) => {
    doc.setDrawColor(...EMERALD);
    doc.setLineWidth(0.35);
    doc.rect(16.5, y - 3, 3.6, 3.6);
    y = drawParagraph(doc, c, 23, y, pW - 39, 4.6, 8.6);
    y += 1.8;
  });

  // Stamp page numbers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    const sz = doc.internal.pageSize;
    drawFooter(doc, p, totalPages, sz.getWidth(), sz.getHeight());
  }

  const outBytes = Buffer.from(doc.output('arraybuffer'));
  const publicPath = path.resolve('public/PRD_SIHADIR_UAS.pdf');
  const artifactPath = path.resolve('.aistudio/artifacts/brain/2cc810d8-f673-40a9-bb12-e1e0d584d437/PRD_SIHADIR_UAS.pdf');
  fs.mkdirSync(path.dirname(publicPath), { recursive: true });
  fs.mkdirSync(path.dirname(artifactPath), { recursive: true });
  fs.writeFileSync(publicPath, outBytes);
  fs.writeFileSync(artifactPath, outBytes);
  console.log(`GENERATED_PRD_PDF: pages=${totalPages}, bytes=${outBytes.length}`);
}

buildPdf();
