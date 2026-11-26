import ExcelJS from 'exceljs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { applicationStatusLabel, type Application, type ReportQuery, type ReportType } from '@icmp/shared';
import { repos } from '../repositories';

export interface ReportFile {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

interface ReportTable {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

function filterApps(apps: Application[], q: ReportQuery): Application[] {
  let out = apps;
  if (q.department) out = out.filter((a) => a.department === q.department);
  if (q.advertisementId) out = out.filter((a) => a.advertisementId === q.advertisementId);
  if (q.dateFrom) {
    const from = new Date(q.dateFrom).getTime();
    out = out.filter((a) => new Date(a.appliedDate).getTime() >= from);
  }
  if (q.dateTo) {
    const to = new Date(q.dateTo).getTime();
    out = out.filter((a) => new Date(a.appliedDate).getTime() <= to);
  }
  return out;
}

async function buildTable(type: ReportType, q: ReportQuery): Promise<ReportTable> {
  const apps = filterApps(await repos.applications.all(), q);

  switch (type) {
    case 'department': {
      const map = new Map<string, { total: number; shortlisted: number; rejected: number; round1: number }>();
      for (const a of apps) {
        const e = map.get(a.department) ?? { total: 0, shortlisted: 0, rejected: 0, round1: 0 };
        e.total += 1;
        if (a.status === 'Interview Scheduled') e.shortlisted += 1;
        if (a.status === 'Rejected') e.rejected += 1;
        const progressedPastInterview = [
          'Selected For Training',
          'Training In Progress',
          'Training Completed',
          'Ready To Join',
          'Joined'
        ].includes(a.status);
        if (progressedPastInterview) e.round1 += 1;
        map.set(a.department, e);
      }
      return {
        title: 'Department Report',
        columns: ['Department', 'Applications', 'Interview Scheduled', 'Rejected', 'Selected & Training'],
        rows: [...map.entries()].map(([dept, e]) => [dept, e.total, e.shortlisted, e.rejected, e.round1]),
      };
    }
    case 'selections': {
      const selected = apps.filter((a) =>
        [
          'Selected For Training',
          'Training In Progress',
          'Training Completed',
          'Ready To Join',
          'Joined'
        ].includes(a.status)
      );
      return {
        title: 'Selection Report',
        columns: ['Student', 'Enrollment', 'Student Dept', 'Post Dept', 'CGPA', 'Status', 'Advertisement'],
        rows: selected.map((a) => [
          a.studentName,
          a.enrollmentNumber,
          a.department,
          // Where the internship happens (picked at Round 1). Full name here, so
          // the CSV/Excel/PDF exports keep it; the screen shows the short form.
          a.postDepartment || a.assignedDepartment || '—',
          a.cgpa,
          applicationStatusLabel(a.status),
          a.advertisementTitle,
        ]),
      };
    }
    case 'final': {
      return {
        title: 'Final Report',
        columns: ['Student', 'Enrollment', 'Department', 'CGPA', 'Attendance %', 'Status', 'Applied'],
        rows: apps.map((a) => [
          a.studentName,
          a.enrollmentNumber,
          a.department,
          a.cgpa,
          a.trainingRecord?.attendance ?? '—',
          applicationStatusLabel(a.status),
          String(a.appliedDate || a.createdAt || '').slice(0, 10),
        ]),
      };
    }
    case 'applications':
    default: {
      return {
        title: 'Applications Report',
        columns: ['Student', 'Enrollment', 'Department', 'CGPA', 'Status', 'Applied', 'Advertisement'],
        rows: apps.map((a) => [
          a.studentName,
          a.enrollmentNumber,
          a.department,
          a.cgpa,
          applicationStatusLabel(a.status),
          String(a.appliedDate || a.createdAt || '').slice(0, 10),
          a.advertisementTitle,
        ]),
      };
    }
  }
}

function toCsv(table: ReportTable): Buffer {
  const escape = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    table.columns.map(escape).join(','),
    ...table.rows.map((r) => r.map(escape).join(',')),
  ];
  return Buffer.from(lines.join('\n'), 'utf-8');
}

async function toExcel(table: ReportTable): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Internship Cell Portal';
  wb.created = new Date();
  const ws = wb.addWorksheet(table.title.slice(0, 31));

  ws.addRow([table.title]);
  ws.mergeCells(1, 1, 1, Math.max(1, table.columns.length));
  ws.getRow(1).font = { size: 14, bold: true };
  ws.addRow([]);

  const header = ws.addRow(table.columns);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    cell.alignment = { vertical: 'middle' };
  });

  for (const row of table.rows) ws.addRow(row);
  ws.columns.forEach((col) => {
    let max = 12;
    col.eachCell?.({ includeEmpty: true }, (cell) => {
      max = Math.max(max, String(cell.value ?? '').length + 2);
    });
    col.width = Math.min(40, max);
  });

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

async function toPdf(table: ReportTable): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 792; // landscape Letter
  const pageH = 612;
  const margin = 40;
  const accent = rgb(0.31, 0.275, 0.898);

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const colCount = table.columns.length;
  const usableW = pageW - margin * 2;
  const colW = usableW / colCount;

  const drawHeader = () => {
    page.drawText('Internship Cell Management Portal', { x: margin, y, size: 10, font, color: rgb(0.5, 0.5, 0.5) });
    y -= 22;
    page.drawText(table.title, { x: margin, y, size: 18, font: bold, color: accent });
    y -= 10;
    page.drawText(`Generated ${new Date().toISOString().slice(0, 10)} · ${table.rows.length} records`, {
      x: margin,
      y: y - 8,
      size: 9,
      font,
      color: rgb(0.55, 0.55, 0.55),
    });
    y -= 30;
    // column headers
    page.drawRectangle({ x: margin, y: y - 4, width: usableW, height: 20, color: accent });
    table.columns.forEach((c, i) => {
      page.drawText(String(c).slice(0, Math.floor(colW / 5)), {
        x: margin + i * colW + 4,
        y: y + 2,
        size: 8,
        font: bold,
        color: rgb(1, 1, 1),
      });
    });
    y -= 24;
  };

  drawHeader();

  for (const row of table.rows) {
    if (y < margin + 30) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - margin;
      drawHeader();
    }
    row.forEach((cell, i) => {
      page.drawText(String(cell).slice(0, Math.floor(colW / 4.5)), {
        x: margin + i * colW + 4,
        y,
        size: 8,
        font,
        color: rgb(0.13, 0.15, 0.19),
      });
    });
    y -= 16;
    page.drawLine({
      start: { x: margin, y: y + 6 },
      end: { x: margin + usableW, y: y + 6 },
      thickness: 0.4,
      color: rgb(0.9, 0.91, 0.93),
    });
  }

  const bytes = await doc.save();
  return Buffer.from(bytes);
}

export async function generateReport(
  type: ReportType,
  format: 'excel' | 'csv' | 'pdf',
  query: ReportQuery,
): Promise<ReportFile> {
  const table = await buildTable(type, query);
  const base = `${type}-report-${new Date().toISOString().slice(0, 10)}`;

  if (format === 'csv') {
    return { buffer: toCsv(table), filename: `${base}.csv`, contentType: 'text/csv' };
  }
  if (format === 'pdf') {
    return { buffer: await toPdf(table), filename: `${base}.pdf`, contentType: 'application/pdf' };
  }
  return {
    buffer: await toExcel(table),
    filename: `${base}.xlsx`,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}

/** JSON preview (for the Reports page table before export). */
export async function previewReport(type: ReportType, query: ReportQuery) {
  return buildTable(type, query);
}
