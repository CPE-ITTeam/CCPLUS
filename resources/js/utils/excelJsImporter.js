// resources/js/utils/excelJsImporter.js
import ExcelJS from 'exceljs';

function normalizeCellValue(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if (Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text || '').join('');
    }
    if (val.text !== undefined) return String(val.text);
    if (val.result !== undefined) return String(val.result);
    if (val instanceof Date) return val.toISOString().slice(0, 10);
  }
  return String(val);
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Reads an uploaded .xlsx or .csv File in the browser.
 * For .xlsx files, skips "How to Import" tabs automatically and converts the
 * primary data worksheet into a clean UTF-8 CSV File ready for backend import.
 */
export async function prepareImportPayloadFile(file, expectedSheetName = '') {
  const lowerName = (file?.name || '').toLowerCase();
  const isExcel =
    lowerName.endsWith('.xlsx') ||
    file?.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  if (!isExcel) {
    const rawText = await file.text();
    const cleanText = rawText.replace(/^\uFEFF/, '');
    const lines = cleanText.split(/\r?\n/).filter((l) => l.trim() !== '');
    const headers = lines[0] ? lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim()) : [];
    const csvBlob = new Blob([cleanText], { type: 'text/csv;charset=utf-8;' });
    const csvFile = new File([csvBlob], file.name, { type: 'text/csv' });

    return {
      uploadFile: csvFile,
      sheetName: 'CSV',
      headers,
      dataRowCount: Math.max(lines.length - 1, 0),
    };
  }

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const instructionNames = new Set(['how to import', 'howtoimport', 'instructions', 'readme']);
  let targetSheet = null;

  if (expectedSheetName) {
    targetSheet = workbook.worksheets.find(
      (ws) => ws.name.trim().toLowerCase() === expectedSheetName.trim().toLowerCase()
    );
  }
  if (!targetSheet) {
    targetSheet = workbook.worksheets.find(
      (ws) => !instructionNames.has(ws.name.trim().toLowerCase())
    );
  }
  if (!targetSheet) {
    throw new Error('No data worksheet was found in the uploaded Excel workbook.');
  }

  const csvLines = [];
  let headers = [];
  let maxCols = 0;

  targetSheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const rawValues = row.values.slice(1).map(normalizeCellValue);
    if (rowNumber === 1) {
      while (rawValues.length > 0 && rawValues[rawValues.length - 1].trim() === '') {
        rawValues.pop();
      }
      maxCols = rawValues.length;
      headers = rawValues.map((h) => h.trim());
    }
    if (maxCols === 0) return;

    const padded = Array.from({ length: maxCols }, (_, idx) => rawValues[idx] ?? '');
    if (padded.every((cell) => cell.trim() === '')) return;

    csvLines.push(padded.map(escapeCsvCell).join(','));
  });

  const csvContent = csvLines.join('\r\n');
  const csvFileName = file.name.replace(/\.xlsx$/i, '.csv');
  const csvFile = new File([new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })], csvFileName, {
    type: 'text/csv',
  });

  return {
    uploadFile: csvFile,
    sheetName: targetSheet.name,
    headers,
    dataRowCount: Math.max(csvLines.length - 1, 0),
  };
}
