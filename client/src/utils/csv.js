import { IMPORT_TEMPLATE_COLUMNS, IMPORT_SAMPLE_ROW } from '../constants/agri.js';

export function buildCsvTemplate() {
  const header = IMPORT_TEMPLATE_COLUMNS.join(',');
  const values = IMPORT_TEMPLATE_COLUMNS.map((column) => IMPORT_SAMPLE_ROW[column] ?? '');
  return `${header}\n${values.join(',')}\n`;
}

export function downloadCsv(content, filename) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTemplateCsv() {
  downloadCsv(buildCsvTemplate(), 'agripredict-price-import-template.csv');
}
