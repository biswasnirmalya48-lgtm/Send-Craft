import * as XLSX from 'xlsx';
import { ContactRow } from '../types/campaign';
import {
  FACULTY_SAMPLE_ROWS,
  parseCsvText,
  SAMPLE_SHEET_ROWS,
} from '../utils/contacts';

export interface ParsedSpreadsheet {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

export async function parseSpreadsheetFile(
  file: File
): Promise<ParsedSpreadsheet> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const text = await file.text();
    const { headers, rows } = parseCsvText(text);
    if (headers.length === 0 || rows.length === 0) {
      throw new Error('The uploaded CSV file appears to be empty.');
    }
    return {
      fileName: file.name,
      sheetName: 'CSV',
      headers,
      rows,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, {
    type: 'array',
    dense: false,
    cellDates: false,
  });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('No sheets were found in this workbook.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  if (rows.length === 0) {
    throw new Error('The first sheet in this Excel workbook has no contact rows.');
  }

  const headerSet = new Set<string>();
  const sampleLimit = Math.min(rows.length, 25);
  for (let i = 0; i < sampleLimit; i++) {
    for (const key of Object.keys(rows[i])) {
      if (key && !key.startsWith('__EMPTY')) {
        headerSet.add(key);
      }
    }
  }
  const headers =
    headerSet.size > 0
      ? Array.from(headerSet)
      : Object.keys(rows[0] ?? {});

  return {
    fileName: file.name,
    sheetName: firstSheetName,
    headers,
    rows,
  };
}

export function downloadExcelTemplate(): void {
  const worksheet = XLSX.utils.json_to_sheet(SAMPLE_SHEET_ROWS.slice(0, 10));
  worksheet['!cols'] = [
    { wch: 22 },
    { wch: 30 },
    { wch: 22 },
    { wch: 22 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Contacts');
  XLSX.writeFile(workbook, 'sendcraft_contacts_template.xlsx');
}

export function downloadFacultyExcelTemplate(): void {
  const worksheet = XLSX.utils.json_to_sheet(FACULTY_SAMPLE_ROWS);
  worksheet['!cols'] = [
    { wch: 26 },
    { wch: 30 },
    { wch: 22 },
    { wch: 38 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Faculty');
  XLSX.writeFile(workbook, 'sendcraft_faculty_research_template.xlsx');
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportDeliveryReportCsv(contacts: ContactRow[]): void {
  const headers = [
    'Sheet Row',
    'Name',
    'Email',
    'Validation Status',
    'Delivery Status',
    'Sent At',
    'Gmail Message ID',
    'Notes / Error',
  ];

  const lines: string[] = [headers.join(',')];
  for (const c of contacts) {
    const row = [
      String(c.rowNumber),
      c.name,
      c.email,
      c.status,
      c.deliveryStatus,
      c.sentAt ?? '',
      c.messageId ?? '',
      c.deliveryError || c.validationNote || '',
    ].map(escapeCsvCell);
    lines.push(row.join(','));
  }

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `sendcraft_delivery_report_${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
