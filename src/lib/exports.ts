import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ExportColumn {
  header: string;
  key: string;
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | null | undefined>[]
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportToPDF(
  filename: string,
  title: string,
  subtitle: string,
  columns: ExportColumn[],
  rows: Record<string, string | number | null | undefined>[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  doc.setFillColor(30, 58, 138); // Royal Blue #1E3A8A
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 72, 'F');

  doc.setTextColor(250, 204, 21); // Yellow #FACC15
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('GIANT STRIDES ONLINE SCHOOL', 40, 32);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 40, 52);

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(
    `${subtitle} • Generated ${new Date().toLocaleString()}`,
    40,
    92
  );

  autoTable(doc, {
    startY: 108,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) => columns.map((c) => String(r[c.key] ?? '—'))),
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    styles: {
      fontSize: 9,
      cellPadding: 6,
    },
  });

  doc.save(`${filename}.pdf`);
}
