import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ColumnMapping,
  ContactImportSummary,
  ContactRow,
  MAX_CONTACTS,
} from '../types/campaign';

interface ContactsWorkspaceProps {
  fileName: string | null;
  headers: string[];
  mapping: ColumnMapping;
  contacts: ContactRow[];
  summary: ContactImportSummary;
  isParsing: boolean;
  parseError: string | null;
  isFacultyMode: boolean;
  onFileSelected: (file: File) => void;
  onMappingChange: (nextMapping: ColumnMapping) => void;
  onLoadSample: () => void;
  onLoadFacultySample: () => void;
  onDownloadTemplate: () => void;
  onDownloadFacultyTemplate: () => void;
  onPasteContacts: (rawCsv: string) => void;
  onAddSingleContact: (
    name: string,
    email: string,
    company: string,
    rank?: string
  ) => void;
  onClearContacts: () => void;
  onProceedToCompose: () => void;
}

const PAGE_SIZE = 50;

export function ContactsWorkspace({
  fileName,
  headers,
  mapping,
  contacts,
  summary,
  isParsing,
  parseError,
  isFacultyMode,
  onFileSelected,
  onMappingChange,
  onLoadSample,
  onLoadFacultySample,
  onDownloadTemplate,
  onDownloadFacultyTemplate,
  onPasteContacts,
  onAddSingleContact,
  onClearContacts,
  onProceedToCompose,
}: ContactsWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'valid' | 'issues'>('all');
  const [page, setPage] = useState(1);

  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newRank, setNewRank] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter === 'valid' && c.status !== 'valid') return false;
      if (statusFilter === 'issues' && c.status === 'valid') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        Object.values(c.customFields).some((v) => v.toLowerCase().includes(q))
      );
    });
  }, [contacts, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredContacts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageContacts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredContacts.slice(start, start + PAGE_SIZE);
  }, [filteredContacts, safePage]);

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      setPage(1);
      onFileSelected(file);
    }
  };

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setPage(1);
      onFileSelected(file);
      event.target.value = '';
    }
  };

  const handlePasteSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!pasteText.trim()) {
      setPasteError('Paste at least one row with a name and email address.');
      return;
    }
    setPasteError(null);
    onPasteContacts(pasteText);
    setPasteText('');
    setShowPasteModal(false);
    setPage(1);
  };

  const handleAddSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedEmail = newEmail.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setAddError('Enter a valid email address.');
      return;
    }
    setAddError(null);
    onAddSingleContact(
      newName.trim(),
      trimmedEmail,
      newCompany.trim(),
      newRank.trim() || undefined
    );
    setNewName('');
    setNewEmail('');
    setNewCompany('');
    setNewRank('');
    setShowAddModal(false);
  };

  const visibleCustomCols = mapping.customCols.slice(0, 2);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Import Gmail Contacts Sheet
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload an Excel (.xlsx, .xls) or CSV sheet containing contact or faculty names and email addresses. Supports up to{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {MAX_CONTACTS.toLocaleString()}
            </span>{' '}
            valid recipients per sheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={isFacultyMode ? onDownloadFacultyTemplate : onDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {isFacultyMode ? 'Download Faculty .xlsx' : 'Download .xlsx Template'}
          </button>
          <button
            type="button"
            onClick={() => setShowPasteModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
            Paste Rows
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Contact
          </button>
        </div>
      </div>

      {/* Hidden file input shared by dropzone and replace button */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.tsv"
        onChange={handleFileInputChange}
        className="sr-only"
        aria-label="Upload Excel or CSV contacts file"
      />

      {parseError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{parseError}</p>
        </div>
      )}

      {summary.truncatedCount > 0 && (
        <div
          role="status"
          className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900"
        >
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Sheet limit reached: imported the first{' '}
            <span className="font-mono tabular-nums font-semibold">
              {MAX_CONTACTS.toLocaleString()}
            </span>{' '}
            valid contacts and skipped{' '}
            <span className="font-mono tabular-nums font-semibold">
              {summary.truncatedCount.toLocaleString()}
            </span>{' '}
            additional rows above the 50,000 maximum.
          </p>
        </div>
      )}

      {contacts.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`bg-white border-2 border-dashed rounded-xl p-10 sm:p-14 text-center transition-colors ${
            isDragging
              ? 'border-blue-600 bg-blue-50/40'
              : 'border-slate-300 hover:border-slate-400'
          }`}
        >
          <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-4">
            <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            {isParsing ? 'Reading spreadsheet rows...' : 'Drop your Excel or CSV contacts sheet here'}
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 max-w-lg mx-auto">
            Include columns for names and emails—for faculty research outreach, include{' '}
            <span className="font-medium text-slate-800">
              Faculty Name, Email, Rank, and Department
            </span>
            . Every extra column becomes an automatic personalization variable.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              Select Excel / CSV File
            </button>
            <button
              type="button"
              disabled={isParsing}
              onClick={() => {
                setPage(1);
                onLoadFacultySample();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              Load Faculty Sample (Rank &amp; Dept)
            </button>
            <button
              type="button"
              disabled={isParsing}
              onClick={() => {
                setPage(1);
                onLoadSample();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              Load Sample Sheet (12 contacts)
            </button>
          </div>

          <p className="text-xs text-slate-500 mt-5">
            Accepted formats: .xlsx · .xls · .csv · Maximum 50,000 recipients · Parsed locally in your browser
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Top Summary & File Actions */}
          <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <FileSpreadsheet className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                <span className="truncate">{fileName ?? 'Imported Contacts'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 tabular-nums">
                <span>
                  <strong className="font-mono text-emerald-700">
                    {summary.validCount.toLocaleString()}
                  </strong>{' '}
                  valid ready
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  <strong className="font-mono text-amber-700">
                    {summary.duplicateCount.toLocaleString()}
                  </strong>{' '}
                  duplicates skipped
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  <strong className="font-mono text-red-700">
                    {summary.invalidCount.toLocaleString()}
                  </strong>{' '}
                  invalid emails
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono text-slate-500">
                  {((summary.validCount / MAX_CONTACTS) * 100).toFixed(
                    summary.validCount < 500 ? 2 : 1
                  )}
                  % of 50,000 cap
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Replace File
              </button>
              <button
                type="button"
                onClick={onClearContacts}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Clear List
              </button>
              <button
                type="button"
                onClick={onProceedToCompose}
                disabled={summary.validCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                Choose Purpose & Message
              </button>
            </div>
          </div>

          {/* Column Mapping Bar */}
          {headers.length > 0 && (
            <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center gap-4">
              <span className="text-xs font-semibold text-slate-700">
                Column Mapping
              </span>
              <div className="flex items-center gap-2">
                <label htmlFor="map-email-col" className="text-xs text-slate-600 whitespace-nowrap">
                  Email
                </label>
                <select
                  id="map-email-col"
                  value={mapping.emailCol}
                  onChange={(e) => {
                    const nextEmail = e.target.value;
                    const customCols = headers.filter(
                      (h) =>
                        h !== nextEmail &&
                        h !== mapping.nameCol &&
                        h !== mapping.companyCol
                    );
                    onMappingChange({
                      emailCol: nextEmail,
                      nameCol: mapping.nameCol,
                      companyCol: mapping.companyCol,
                      customCols,
                    });
                  }}
                  className="text-xs font-medium bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="map-name-col" className="text-xs text-slate-600 whitespace-nowrap">
                  {isFacultyMode ? 'Faculty Name' : 'Name'}
                </label>
                <select
                  id="map-name-col"
                  value={mapping.nameCol}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    const customCols = headers.filter(
                      (h) =>
                        h !== mapping.emailCol &&
                        h !== nextName &&
                        h !== mapping.companyCol
                    );
                    onMappingChange({
                      emailCol: mapping.emailCol,
                      nameCol: nextName,
                      companyCol: mapping.companyCol,
                      customCols,
                    });
                  }}
                  className="text-xs font-medium bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">None (use email prefix)</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="map-company-col" className="text-xs text-slate-600 whitespace-nowrap">
                  {isFacultyMode ? 'Department' : 'Company / Brand'}
                </label>
                <select
                  id="map-company-col"
                  value={mapping.companyCol}
                  onChange={(e) => {
                    const nextCompany = e.target.value;
                    const customCols = headers.filter(
                      (h) =>
                        h !== mapping.emailCol &&
                        h !== mapping.nameCol &&
                        h !== nextCompany
                    );
                    onMappingChange({
                      emailCol: mapping.emailCol,
                      nameCol: mapping.nameCol,
                      companyCol: nextCompany,
                      customCols,
                    });
                  }}
                  className="text-xs font-medium bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">Auto-detect from email domain</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              {mapping.customCols.length > 0 && (
                <span className="text-xs text-slate-500">
                  Extra fields: {mapping.customCols.join(', ')}
                </span>
              )}
            </div>
          )}

          {/* Search & Filter Toolbar */}
          <div className="px-5 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search contacts by name, company, or email..."
                aria-label="Search contacts by name, company, or email"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
              role="group"
              aria-label="Filter contacts by status"
            >
              {(
                [
                  { id: 'all', label: `All (${contacts.length.toLocaleString()})` },
                  { id: 'valid', label: `Valid (${summary.validCount.toLocaleString()})` },
                  {
                    id: 'issues',
                    label: `Skipped (${(summary.invalidCount + summary.duplicateCount).toLocaleString()})`,
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(opt.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                    statusFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* High-Density Contact Data Grid */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pl-5 pr-3 w-16 font-mono">Row</th>
                  <th className="py-2.5 px-3">{isFacultyMode ? 'Faculty Name' : 'Name'}</th>
                  <th className="py-2.5 px-3">Email Address</th>
                  <th className="py-2.5 px-3">
                    {isFacultyMode ? 'Department' : 'Company / Brand'}
                  </th>
                  {visibleCustomCols.map((col) => (
                    <th key={col} className="py-2.5 px-3">
                      {col}
                    </th>
                  ))}
                  <th className="py-2.5 pl-3 pr-5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pageContacts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5 + visibleCustomCols.length}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      No contacts match your current search or filter.
                    </td>
                  </tr>
                ) : (
                  pageContacts.map((contact) => (
                    <tr
                      key={contact.id}
                      className="hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="py-2.5 pl-5 pr-3 text-xs font-mono tabular-nums text-slate-400">
                        {contact.rowNumber}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {contact.name}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {contact.email || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium text-slate-800 whitespace-nowrap max-w-[180px] truncate">
                        {contact.company || <span className="text-slate-400 font-normal">Not set</span>}
                      </td>
                      {visibleCustomCols.map((col) => (
                        <td
                          key={col}
                          className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap max-w-[180px] truncate"
                        >
                          {contact.customFields[col] || '—'}
                        </td>
                      ))}
                      <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap text-xs font-medium">
                        {contact.status === 'valid' ? (
                          <span className="text-emerald-700">Valid</span>
                        ) : contact.status === 'duplicate' ? (
                          <span className="text-amber-700">Duplicate</span>
                        ) : (
                          <span className="text-red-700">
                            {contact.validationNote || 'Invalid'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Showing{' '}
              <strong className="font-mono text-slate-900">
                {filteredContacts.length === 0
                  ? 0
                  : ((safePage - 1) * PAGE_SIZE + 1).toLocaleString()}
              </strong>
              –
              <strong className="font-mono text-slate-900">
                {Math.min(safePage * PAGE_SIZE, filteredContacts.length).toLocaleString()}
              </strong>{' '}
              of{' '}
              <strong className="font-mono text-slate-900">
                {filteredContacts.length.toLocaleString()}
              </strong>{' '}
              rows
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Previous
              </button>
              <span className="font-mono tabular-nums px-2">
                Page {safePage.toLocaleString()} / {totalPages.toLocaleString()}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paste Contacts Modal */}
      {showPasteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="paste-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="paste-modal-title" className="text-lg font-semibold text-slate-900">
                Paste Contacts (CSV or Tab-Separated)
              </h2>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Close paste modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePasteSubmit} className="space-y-4">
              <div>
                <label htmlFor="paste-csv-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Paste directly from Excel, Google Sheets, or CSV
                </label>
                <textarea
                  id="paste-csv-input"
                  rows={7}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={
                    isFacultyMode
                      ? 'Faculty Name,Email,Rank,Department\nDr. Ananya Sen,ananya.sen@iitkgp.ac.in,Associate Professor,Computer Science and Engineering\nProf. Rajesh Kulkarni,rkulkarni@iisc.ac.in,Professor,Computational and Data Sciences'
                      : 'Name,Gmail,Company\nPriya Sharma,priya.sharma@gmail.com,Kestrel Labs\nMarcus Vance,marcus.vance@gmail.com,Northwind Studio'
                  }
                  className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {pasteError && (
                  <p className="text-xs text-red-700 mt-1.5">{pasteError}</p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasteModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                >
                  Import Pasted Rows
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Single Contact Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-contact-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="add-contact-modal-title" className="text-lg font-semibold text-slate-900">
                Add Individual Contact
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Close add contact modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="single-name" className="block text-xs font-medium text-slate-700 mb-1">
                  {isFacultyMode ? 'Faculty Name' : 'Contact Name'}
                </label>
                <input
                  id="single-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={isFacultyMode ? 'e.g. Dr. Ananya Sen' : 'e.g. Jordan Patel'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label htmlFor="single-email" className="block text-xs font-medium text-slate-700 mb-1">
                  {isFacultyMode ? 'Faculty Email Address' : 'Gmail / Email Address'}
                </label>
                <input
                  id="single-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder={isFacultyMode ? 'ananya.sen@iitkgp.ac.in' : 'jordan.patel@gmail.com'}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              {isFacultyMode && (
                <div>
                  <label htmlFor="single-rank" className="block text-xs font-medium text-slate-700 mb-1">
                    Rank (optional)
                  </label>
                  <input
                    id="single-rank"
                    type="text"
                    value={newRank}
                    onChange={(e) => setNewRank(e.target.value)}
                    placeholder="e.g. Assistant Professor"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}
              <div>
                <label htmlFor="single-company" className="block text-xs font-medium text-slate-700 mb-1">
                  {isFacultyMode ? 'Department (optional)' : 'Company (optional)'}
                </label>
                <input
                  id="single-company"
                  type="text"
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder={
                    isFacultyMode
                      ? 'e.g. Computer Science and Engineering'
                      : 'e.g. Acme Studio'
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              {addError && <p className="text-xs text-red-700">{addError}</p>}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                >
                  Add to List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
