import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { UploadCloud, FileSpreadsheet, Download, CheckCircle2, XCircle, SkipForward, RotateCcw, ArrowLeft } from 'lucide-react';
import {
  importPrices,
  clearPricesError,
  clearImportResult,
  selectPrices,
} from '../../redux/slices/priceSlice.js';
import { getErrorMessage } from '../../utils/helpers.js';
import { downloadTemplateCsv } from '../../utils/csv.js';
import { IMPORT_TEMPLATE_COLUMNS, CSV_IMPORT_LIMITS } from '../../constants/agri.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/admin/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import { cn } from '../../utils/helpers.js';

export default function CsvImport() {
  useDocumentTitle('CSV Price Import');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { importStatus, importError, importResult, lastMessage } = useSelector(selectPrices);

  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [importedFileName, setImportedFileName] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    if (importError) {
      toast.error(importError);
      dispatch(clearPricesError());
    }
  }, [importError, dispatch]);

  useEffect(() => {
    if (importStatus === 'succeeded' && lastMessage) {
      toast.success(lastMessage);
    }
  }, [importStatus, lastMessage]);

  const handleFile = (file) => {
    if (!file) return;
    const isCsv =
      file.type === 'text/csv' || file.type === 'application/vnd.ms-excel' || /\.csv$/i.test(file.name);
    if (!isCsv) {
      toast.error('Please select a CSV file.');
      return;
    }
    if (file.size > CSV_IMPORT_LIMITS.maxFileSizeBytes) {
      toast.error(`File exceeds the ${CSV_IMPORT_LIMITS.maxFileSizeMb}MB size limit.`);
      if (fileRef.current) fileRef.current.value = '';
      setFileName('');
      setFileSize(0);
      return;
    }
    setFileName(file.name);
    setFileSize(file.size);
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    handleFile(event.dataTransfer.files?.[0]);
  };

  const handleSubmit = async () => {
    if (importing) return;
    const file = fileRef.current?.files?.[0];
    if (!file) {
      toast.error('Please choose a CSV file to upload.');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    try {
      const result = await dispatch(importPrices(formData)).unwrap();
      setImportedFileName(file.name);
      setFileName('');
      setFileSize(0);
      if (fileRef.current) fileRef.current.value = '';
      toast.success(result.message || 'CSV import completed.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const resetImport = () => {
    dispatch(clearImportResult());
    setFileName('');
    setFileSize(0);
    setImportedFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const importing = importStatus === 'loading';

  return (
    <div className="space-y-6">
      <PageHeader
        title="CSV Price Import"
        subtitle="Bulk upload daily crop prices from a CSV file."
        actions={
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/admin/prices')}>
            Back to Prices
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Upload a CSV file
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Each row must reference an existing crop and market name.
                </p>
              </div>
              <Button variant="outline" icon={Download} onClick={downloadTemplateCsv}>
                Download template
              </Button>
            </div>

            <label
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={onDrop}
              className={cn(
                'mt-6 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors',
                dragActive
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40'
                  : 'border-slate-300 hover:border-primary-400 dark:border-slate-700 dark:hover:border-primary-500'
              )}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
                <UploadCloud size={26} />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {fileName || 'Drag & drop your CSV file here'}
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  or click to browse · CSV files up to {CSV_IMPORT_LIMITS.maxFileSizeMb}MB · max{' '}
                  {CSV_IMPORT_LIMITS.maxRows.toLocaleString('en-IN')} rows
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv,application/vnd.ms-excel"
                className="hidden"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
            </label>

            {fileName && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                <div className="flex min-w-0 items-center gap-3">
                  <FileSpreadsheet className="h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {fileName}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {formatFileSize(fileSize)} · Ready to import
                    </p>
                  </div>
                </div>
                <Button icon={UploadCloud} loading={importing} onClick={handleSubmit}>
                  {importing ? 'Importing...' : 'Import CSV'}
                </Button>
              </div>
            )}

            {importing && (
              <div className="mt-3 rounded-xl border border-primary-100 bg-primary-50 px-4 py-3 text-xs text-primary-700 dark:border-primary-900 dark:bg-primary-950 dark:text-primary-300">
                <span className="font-semibold">Importing CSV...</span> Large files can take a minute
                or two. Please keep this tab open and do not resubmit.
              </div>
            )}

            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Expected columns
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {IMPORT_TEMPLATE_COLUMNS.map((column) => (
                  <span
                    key={column}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {column}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                Column aliases are accepted (e.g. <span className="font-mono">commodity</span> for{' '}
                <span className="font-mono">crop</span>, <span className="font-mono">mandi</span> for{' '}
                <span className="font-mono">market</span>). Duplicate records are automatically skipped.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {importResult ? (
            <div className="card p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Import Summary
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                    {importedFileName}
                  </p>
                </div>
                <Button variant="ghost" onClick={resetImport} icon={RotateCcw}>
                  New import
                </Button>
              </div>

              <div className="mt-5 space-y-3">
                <SummaryRow
                  icon={FileSpreadsheet}
                  label="Total rows"
                  value={importResult.summary?.total}
                  className="text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300"
                />
                <SummaryRow
                  icon={CheckCircle2}
                  label="Imported"
                  value={importResult.summary?.imported}
                  className="text-emerald-600 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-400"
                />
                <SummaryRow
                  icon={SkipForward}
                  label="Skipped (duplicates)"
                  value={importResult.summary?.skipped}
                  className="text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400"
                />
                <SummaryRow
                  icon={XCircle}
                  label="Failed"
                  value={importResult.summary?.failed}
                  className="text-red-600 bg-red-50 dark:bg-red-950 dark:text-red-400"
                />
              </div>

              {importResult.skipped?.length > 0 && (
                <IssueList title="Skipped rows" rows={importResult.skipped} tone="warning" />
              )}
              {importResult.failed?.length > 0 && (
                <IssueList title="Failed rows" rows={importResult.failed} tone="danger" />
              )}
              {importResult.errorsTruncated && (
                <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                  Only the first {CSV_IMPORT_LIMITS.maxReportedErrors} row details are shown. Full
                  counts are in the summary above.
                </p>
              )}
            </div>
          ) : (
            <div className="card flex flex-col items-center gap-3 p-8 text-center">
              <FileSpreadsheet className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No import yet
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Import results will appear here with a full summary.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SummaryRow({ icon: Icon, label, value, className }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
      <span className="flex items-center gap-2.5">
        <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', className)}>
          <Icon size={15} />
        </span>
        <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      </span>
      <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
        {value ?? 0}
      </span>
    </div>
  );
}

function IssueList({ title, rows, tone }) {
  const color = tone === 'danger' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400';
  return (
    <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
      <h4 className={cn('text-xs font-bold uppercase tracking-wide', color)}>{title}</h4>
      <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto text-xs text-slate-500 dark:text-slate-400">
        {rows.map((item, index) => (
          <li key={index} className="flex gap-2">
            <span className="shrink-0 font-mono text-slate-400 dark:text-slate-500">
              #{item.row}
            </span>
            <span className="min-w-0">{item.reason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
