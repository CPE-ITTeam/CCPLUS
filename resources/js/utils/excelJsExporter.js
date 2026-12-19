// resources/js/utils/excelJsExporter.js
import ExcelJS from 'exceljs';
import { getImportSchema } from '@/config/importSchemas.js';

/**
 * Programmatically builds a clean, consistently styled "How to Import" cover sheet
 * from importSchemas.js (eliminating brittle static .xlsx template files).
 */
export function buildHowToImportSheet(workbook, datasetKey, title) {
  const schema = getImportSchema(datasetKey);
  if (!schema) return;

  const sheet = workbook.addWorksheet('How to Import');
  sheet.views = [{ showGridLines: false }];

  sheet.columns = [
    { width: 26 }, // Column Header
    { width: 16 }, // Data Type
    { width: 14 }, // Required
    { width: 16 }, // Default
    { width: 58 }, // Notes & Accepted Values
  ];

  // Title Banner
  const titleRow = sheet.addRow([`CC-Plus ${title || schema.sheetName} — Import & Formatting Guide`]);
  titleRow.height = 28;
  titleRow.getCell(1).font = { size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
  sheet.mergeCells('A1:E1');

  const subRow = sheet.addRow([
    `Edit the "${schema.sheetName}" tab and upload this .xlsx workbook (or a UTF-8 .csv export of that tab) in CC-Plus.`,
  ]);
  subRow.height = 20;
  subRow.getCell(1).font = { italic: true, color: { argb: 'FF475569' } };
  sheet.mergeCells('A2:E2');

  sheet.addRow();

  // General Guidelines Section
  const guideHeader = sheet.addRow(['Import Guidelines']);
  guideHeader.height = 22;
  guideHeader.getCell(1).font = { size: 11, bold: true, color: { argb: 'FF0F172A' } };
  sheet.mergeCells(`A${guideHeader.number}:E${guideHeader.number}`);

  schema.notes.forEach((note) => {
    const r = sheet.addRow([`•  ${note}`]);
    r.getCell(1).alignment = { wrapText: true, vertical: 'top' };
    r.height = note.length > 95 ? 32 : 20;
    sheet.mergeCells(`A${r.number}:E${r.number}`);
  });

  sheet.addRow();

  // Column Reference Table Header
  const tableHeaderRow = sheet.addRow(['Column Header', 'Data Type', 'Required', 'Default', 'Notes & Accepted Values']);
  tableHeaderRow.height = 24;
  tableHeaderRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  // Column Reference Rows
  schema.columns.forEach((col, idx) => {
    const row = sheet.addRow([col.header, col.type, col.required, col.defaultVal, col.notes]);
    row.height = 22;
    const bgArgb = idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';
    row.eachCell((cell, colNum) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      if (colNum === 1) cell.font = { bold: true };
      if (colNum === 3 && String(col.required).startsWith('Yes')) {
        cell.font = { bold: true, color: { argb: 'FFB91C1C' } };
      }
    });
  });
}

async function triggerWorkbookDownload(workbook, fileName) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.URL.revokeObjectURL(url);
}

/**
 * Generates and downloads a blank two-tab .xlsx import template
 * (How to Import guide + empty data tab with live column headers).
 */
export async function downloadImportTemplate(datasetKey, title = '') {
  const schema = getImportSchema(datasetKey);
  if (!schema) return;

  const workbook = new ExcelJS.Workbook();
  buildHowToImportSheet(workbook, datasetKey, title || schema.sheetName);

  const dataSheet = workbook.addWorksheet(schema.sheetName);
  dataSheet.views = [{ showGridLines: true, state: 'frozen', ySplit: 1 }];
  dataSheet.columns = schema.columns.map((col) => ({
    header: col.header,
    key: col.field,
    width: Math.max(col.header.length + 5, 16),
  }));

  const headerRow = dataSheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.height = 22;

  await triggerWorkbookDownload(workbook, `CCplus_${schema.sheetName.replace(/\s+/g, '')}_Template.xlsx`);
}

/**
 * Builds and downloads a pre-populated Credentials + Connections one-step setup workbook (.xlsx).
 * Blank PR/DR/TR/IR cells (unsupported reports) and blank Customer ID/Requestor ID/API Key cells
 * (not required by that platform) are shaded light gray (#E2E8F0).
 */
export async function exportCredentialsSetupWorkbook({
  rows,
  scopeLabel = 'Setup',
  consoKey = 'CCPlus',
  requiredLabel = 'Required',
}) {
  const schema = getImportSchema('credentials');
  if (!schema) return;

  const workbook = new ExcelJS.Workbook();
  buildHowToImportSheet(workbook, 'credentials', schema.sheetName);

  const dataSheet = workbook.addWorksheet(schema.sheetName);
  dataSheet.views = [{ showGridLines: true, state: 'frozen', ySplit: 1 }];

  const setupColumns = schema.columns.filter((col) => col.field !== 'extra_args');
  dataSheet.columns = setupColumns.map((col) => ({
    header: col.header,
    key: col.field,
    width: Math.max(col.header.length + 5, 14),
  }));

  const headerRow = dataSheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.height = 22;

  const reportFields = new Set(['PR', 'DR', 'TR', 'IR']);
  const credFields = new Set(['customer_id', 'requestor_id', 'api_key']);
  const grayFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };

  (rows || []).forEach((rawRow) => {
    const rowObj = {};
    setupColumns.forEach((col) => {
      const val = rawRow[col.field] ?? '';
      rowObj[col.field] = val === '-required-' ? requiredLabel : val;
    });

    const addedRow = dataSheet.addRow(rowObj);

    setupColumns.forEach((col, idx) => {
      const cell = addedRow.getCell(idx + 1);
      if (reportFields.has(col.field)) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        if (cell.value === '') {
          cell.fill = grayFill;
        } else if (cell.value === 'Y') {
          cell.font = { bold: true, color: { argb: 'FF166534' } };
        }
      } else if (credFields.has(col.field)) {
        if (cell.value === '') {
          cell.fill = grayFill;
        } else if (cell.value === requiredLabel) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
          cell.font = { bold: true, color: { argb: 'FF1E3A8A' } };
        }
      }
    });
  });

  dataSheet.columns.forEach((column) => {
    let maxLen = column.header ? String(column.header).length : 0;
    column.eachCell({ includeEmpty: true }, (cell) => {
      if (cell?.value !== undefined && cell?.value !== null) {
        maxLen = Math.max(maxLen, String(cell.value).length);
      }
    });
    column.width = maxLen < 10 ? 12 : Math.min(maxLen + 3, 55);
  });

  const safeScope = String(scopeLabel || 'Setup').replace(/[^a-zA-Z0-9_-]+/g, '_');
  await triggerWorkbookDownload(workbook, `CCplus_${consoKey}_${safeScope}_CredentialsSetup.xlsx`);
}

/**
 * Modernized Export Utility for CCplus datasets using ExcelJS.
 */
export async function exportDatasetToExcel({
  datasetKey,
  title,
  consoKey,
  capDataset,
  exportDataRows,
  filterOptions,
  exportInstScope,
  exportPlatScope,
  exportStatus,
}) {
  let fileName = 'CCplus_' + consoKey;

  if (datasetKey === 'connections') {
    if (filterOptions && filterOptions.results && filterOptions.results['value'] && filterOptions.results['value'].length <= 1) {
      const _val = filterOptions.results['value'].length == 1 ? '_' + filterOptions.results['value'] : '';
      fileName += _val.replaceAll(' ', '');
    } else {
      fileName += '_SomeResults';
    }
  } else {
    fileName += exportInstScope != '' ? exportInstScope : '';
    fileName += exportPlatScope != '' ? exportPlatScope : '';
    fileName += exportStatus != '' ? exportStatus : '';
  }

  let sheet_name = title == 'Credentials' ? 'Credentials' : title + 's';
  const workbook = new ExcelJS.Workbook();

  if (datasetKey == 'audit') {
    fileName += '_COUNTERAudit.xlsx';
    sheet_name = 'Credentials Audit';
  } else {
    buildHowToImportSheet(workbook, datasetKey, title);
    fileName += '_' + capDataset + '.xlsx';
  }

  const itemsSheet = workbook.addWorksheet(sheet_name);
  itemsSheet.views = [{ showGridLines: true, state: 'frozen', ySplit: 1 }];

  const safeDataRows = Array.isArray(exportDataRows) ? exportDataRows : [];

  if (safeDataRows.length > 0) {
    const headers = Object.keys(safeDataRows[0]);

    itemsSheet.columns = headers.map((header) => ({
      header,
      key: header,
    }));
    const headerRow = itemsSheet.getRow(1);
    headerRow.font = { bold: true };

    const isTemplateOnly =
      safeDataRows.length === 1 &&
      headers.every((key) => safeDataRows[0][key] === '' || safeDataRows[0][key] == null);

    if (!isTemplateOnly) {
      const schema = getImportSchema(datasetKey);
      const refHeaders = datasetKey === 'connections' && schema
        ? new Set(
            schema.columns
              .filter((c) => ['req_customer_id', 'req_requestor_id', 'req_api_key'].includes(c.field))
              .map((c) => c.header)
          )
        : new Set();

      safeDataRows.forEach((row) => {
        const rowData = {};
        headers.forEach((key) => {
          rowData[key] = row[key] === null || row[key] === undefined ? '' : row[key];
        });
        const addedRow = itemsSheet.addRow(rowData);

        if (refHeaders.size > 0) {
          headers.forEach((key, idx) => {
            if (!refHeaders.has(key)) return;
            const cell = addedRow.getCell(idx + 1);
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            if (cell.value === '') {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFE2E8F0' },
              };
            } else {
              cell.font = { bold: true, color: { argb: 'FF1E3A8A' } };
            }
          });
        }
      });
    }

    try {
      itemsSheet.columns.forEach((column) => {
        let maxCharacterLength = column.header ? String(column.header).length : 0;
        column.eachCell({ includeEmpty: true }, (cell) => {
          if (cell && cell.value !== undefined && cell.value !== null) {
            const cellLength = String(cell.value).length;
            if (cellLength > maxCharacterLength) {
              maxCharacterLength = cellLength;
            }
          }
        });
        column.width = maxCharacterLength < 10 ? 12 : Math.min(maxCharacterLength + 3, 55);
      });
    } catch (autosizeError) {
      console.warn('Auto-sizing column calculation bypassed safely:', autosizeError);
    }
  }

  try {
    await triggerWorkbookDownload(workbook, fileName);
  } catch (writeError) {
    console.error('Failed executing workbook compilation or download stream:', writeError);
  }
}

export async function exportUsageReportToExcel(headerRows, usageRows, fileName, sheetName = 'CCPlus_Usage') {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.views = [{ showGridLines: true }];

  const safeHeaderRows = Array.isArray(headerRows) ? headerRows : [];
  const safeRows = Array.isArray(usageRows)
    ? usageRows
    : usageRows && typeof usageRows === 'object'
      ? Object.values(usageRows)
      : [];

  safeHeaderRows.forEach((hRow, idx) => {
    const added = sheet.addRow(Array.isArray(hRow) ? hRow : Object.values(hRow || {}));
    if (idx === safeHeaderRows.length - 1) {
      added.font = { bold: true };
    }
  });

  safeRows.forEach((row) => {
    if (Array.isArray(row)) {
      sheet.addRow(row);
    } else if (row && typeof row === 'object') {
      sheet.addRow(Object.values(row));
    }
  });

  sheet.columns.forEach((column) => {
    let maxLen = 0;
    column.eachCell({ includeEmpty: true }, (cell) => {
      if (cell?.value !== undefined && cell?.value !== null) {
        maxLen = Math.max(maxLen, String(cell.value).length);
      }
    });
    column.width = maxLen < 10 ? 12 : Math.min(maxLen + 3, 60);
  });

  const cleanName = (fileName || 'CCPlus_Usage.xlsx').replace(/\.csv$/i, '.xlsx');
  const finalName = cleanName.endsWith('.xlsx') ? cleanName : `${cleanName}.xlsx`;

  await triggerWorkbookDownload(workbook, finalName);
}
