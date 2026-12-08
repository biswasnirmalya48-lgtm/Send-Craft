import { DragEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {
  CampaignDraft,
  ContactRow,
  GoogleAccountProfile,
} from '../types/campaign';
import {
  extractFacultyFields,
  normalizeHeaderKey,
} from '../utils/contacts';
import {
  ParsedDraftEmail,
  parseDraftEmailText,
  SAMPLE_DRAFT_EML,
  SAMPLE_DRAFT_FILENAME,
} from '../utils/draftParser';
import {
  downloadSampleDraftEml,
  parseDraftEmailFile,
} from '../services/draftUpload';
import {
  getPurposePreset,
  PURPOSE_PRESETS,
  renderPersonalizedEmail,
} from '../utils/templates';

interface PurposeComposerProps {
  draft: CampaignDraft;
  validContacts: ContactRow[];
  customCols: string[];
  companyCol: string;
  account: GoogleAccountProfile | null;
  onDraftChange: (updater: (prev: CampaignDraft) => CampaignDraft) => void;
  onDraftUploaded: (parsed: ParsedDraftEmail) => void;
  onClearUploadedDraft: () => void;
  onSelectPurpose: (purposeId: string) => void;
  onResetTemplateToPurpose: () => void;
  onDownloadFacultyTemplate: () => void;
  onLoadFacultySample: () => void;
  onProceedToDispatch: () => void;
}

export function PurposeComposer({
  draft,
  validContacts,
  customCols,
  companyCol,
  account,
  onDraftChange,
  onDraftUploaded,
  onClearUploadedDraft,
  onSelectPurpose,
  onResetTemplateToPurpose,
  onDownloadFacultyTemplate,
  onLoadFacultySample,
  onProceedToDispatch,
}: PurposeComposerProps) {
  const [previewIndex, setPreviewIndex] = useState(0);
  const [isReadingDraft, setIsReadingDraft] = useState(false);
  const [isDragOverDraft, setIsDragOverDraft] = useState(false);
  const [draftUploadError, setDraftUploadError] = useState<string | null>(null);
  const [draftUploadNote, setDraftUploadNote] = useState<string | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const draftFileInputRef = useRef<HTMLInputElement>(null);

  const activePreset = getPurposePreset(draft.purposeId);
  const isProfessorOutreach = draft.purposeId === 'professor-research';

  const handleDraftFile = async (file: File) => {
    setIsReadingDraft(true);
    setDraftUploadError(null);
    setDraftUploadNote(null);
    try {
      const parsed = await parseDraftEmailFile(file);
      onDraftUploaded(parsed);
      const parts: string[] = [];
      if (parsed.subject) parts.push('subject extracted');
      if (parsed.convertedPlaceholders > 0) {
        parts.push(
          `${parsed.convertedPlaceholders} placeholder${
            parsed.convertedPlaceholders === 1 ? '' : 's'
          } mapped for personalization`
        );
      }
      setDraftUploadNote(
        parts.length > 0
          ? parts.join(' · ')
          : 'Draft loaded and ready to personalize per recipient.'
      );
    } catch (err) {
      setDraftUploadError(
        err instanceof Error
          ? err.message
          : 'Could not read the uploaded draft email file.'
      );
    } finally {
      setIsReadingDraft(false);
    }
  };

  const handleDraftDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverDraft(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleDraftFile(file);
    }
  };

  const handleLoadSampleDraft = () => {
    setDraftUploadError(null);
    const parsed = parseDraftEmailText(SAMPLE_DRAFT_FILENAME, SAMPLE_DRAFT_EML);
    onDraftUploaded(parsed);
    setDraftUploadNote(
      `subject extracted · ${parsed.convertedPlaceholders} placeholders mapped for personalization`
    );
  };

  const previewContact: ContactRow = useMemo(() => {
    if (validContacts.length > 0) {
      return validContacts[Math.min(previewIndex, validContacts.length - 1)];
    }
    if (isProfessorOutreach) {
      return {
        id: 'preview-faculty-placeholder',
        rowNumber: 2,
        email: 'ananya.sen@iitkgp.ac.in',
        name: 'Dr. Ananya Sen',
        firstName: 'Dr.',
        company: 'Computer Science and Engineering',
        customFields: {
          Rank: 'Associate Professor',
          Department: 'Computer Science and Engineering',
        },
        status: 'valid',
        deliveryStatus: 'pending',
      };
    }
    return {
      id: 'preview-placeholder',
      rowNumber: 2,
      email: 'priya.sharma@gmail.com',
      name: 'Priya Sharma',
      firstName: 'Priya',
      company: 'Stripe',
      customFields: customCols.reduce<Record<string, string>>((acc, col) => {
        acc[col] = `[${col}]`;
        return acc;
      }, {}),
      status: 'valid',
      deliveryStatus: 'pending',
    };
  }, [validContacts, previewIndex, customCols, isProfessorOutreach]);

  const effectiveSenderName =
    draft.senderDisplayName.trim() || account?.displayName || 'Your Name';

  const renderedEmail = useMemo(
    () =>
      renderPersonalizedEmail(
        {
          subject: draft.subject,
          body: draft.body,
          purposeDetail: draft.purposeDetail,
          senderName: effectiveSenderName,
          purposeId: draft.purposeId,
        },
        previewContact
      ),
    [
      draft.subject,
      draft.body,
      draft.purposeDetail,
      draft.purposeId,
      effectiveSenderName,
      previewContact,
    ]
  );

  const mergeFields = useMemo(() => {
    const base = isProfessorOutreach
      ? [
          { label: 'Salutation', token: '{{salutation}}' },
          { label: 'Faculty Name', token: '{{name}}' },
          { label: 'Rank', token: '{{rank}}' },
          { label: 'Department', token: '{{department}}' },
          { label: 'Email', token: '{{email}}' },
          { label: 'Research Topic', token: '{{reason_detail}}' },
          { label: 'Sender Name', token: '{{sender_name}}' },
        ]
      : [
          { label: 'First Name', token: '{{first_name}}' },
          { label: 'Full Name', token: '{{name}}' },
          { label: 'Email', token: '{{email}}' },
          { label: 'Purpose Detail', token: '{{reason_detail}}' },
          { label: 'Sender Name', token: '{{sender_name}}' },
        ];
    const extraHeaders = companyCol ? [companyCol, ...customCols] : customCols;
    const seen = new Set(base.map((b) => b.token));
    const extras = extraHeaders
      .map((col) => ({
        label: col,
        token: `{{${normalizeHeaderKey(col)}}}`,
      }))
      .filter((item) => item.token !== '{{}}' && !seen.has(item.token));
    return [...base, ...extras];
  }, [customCols, companyCol, isProfessorOutreach]);

  const previewFaculty = useMemo(
    () => extractFacultyFields(previewContact),
    [previewContact]
  );

  const insertMergeTag = (token: string) => {
    const textarea = bodyTextareaRef.current;
    if (!textarea) {
      onDraftChange((prev) => ({ ...prev, body: `${prev.body}${token}` }));
      return;
    }
    const start = textarea.selectionStart ?? draft.body.length;
    const end = textarea.selectionEnd ?? draft.body.length;
    const nextBody = draft.body.slice(0, start) + token + draft.body.slice(end);
    onDraftChange((prev) => ({ ...prev, body: nextBody }));
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + token.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const safePreviewIdx =
    validContacts.length > 0
      ? Math.min(previewIndex, validContacts.length - 1)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Campaign Purpose &amp; Draft Email
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pick your campaign purpose, upload or edit your draft email, and merge spreadsheet columns automatically for up to 50,000 contacts.
          </p>
        </div>

        <button
          type="button"
          onClick={onProceedToDispatch}
          className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Continue to Review &amp; Send
        </button>
      </div>

      {/* Section 1: Why are you sending these emails? */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Why are you sending these emails?
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Choose a purpose to pre-fill a personalized subject line and email template using your spreadsheet columns.
          </p>
        </div>

        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3"
          role="radiogroup"
          aria-label="Reason for sending emails"
        >
          {PURPOSE_PRESETS.map((preset) => {
            const selected = draft.purposeId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onSelectPurpose(preset.id)}
                className={`p-4 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 ${
                  selected
                    ? 'border-blue-700 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <span
                  className={`block text-sm font-semibold ${
                    selected ? 'text-blue-900' : 'text-slate-900'
                  }`}
                >
                  {preset.label}
                </span>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {preset.summary}
                </p>
              </button>
            );
          })}
        </div>

        {isProfessorOutreach && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div className="text-slate-600">
              <span className="font-semibold text-slate-900">Faculty Excel Columns:</span>{' '}
              Include{' '}
              <span className="font-mono text-slate-800">Faculty Name</span>,{' '}
              <span className="font-mono text-slate-800">Email</span>,{' '}
              <span className="font-mono text-slate-800">Rank</span>, and{' '}
              <span className="font-mono text-slate-800">Department</span> — SendCraft maps them automatically into{' '}
              <span className="font-mono text-blue-800">{'{{salutation}}'}</span>,{' '}
              <span className="font-mono text-blue-800">{'{{rank}}'}</span>, and{' '}
              <span className="font-mono text-blue-800">{'{{department}}'}</span>.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onLoadFacultySample}
                className="px-2.5 py-1.5 font-medium text-blue-700 bg-white border border-blue-200 rounded-md hover:bg-blue-50 transition-colors whitespace-nowrap"
              >
                Load Faculty Sample
              </button>
              <button
                type="button"
                onClick={onDownloadFacultyTemplate}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Faculty .xlsx
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          {draft.purposeId === 'custom' && (
            <div>
              <label
                htmlFor="custom-purpose-title"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Custom Purpose Label
              </label>
              <input
                id="custom-purpose-title"
                type="text"
                value={draft.customPurposeTitle}
                onChange={(e) =>
                  onDraftChange((prev) => ({
                    ...prev,
                    customPurposeTitle: e.target.value,
                  }))
                }
                placeholder="e.g. Q3 Account Renewal"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}

          <div
            className={
              draft.purposeId === 'custom' ? 'lg:col-span-1' : 'lg:col-span-2'
            }
          >
            <label
              htmlFor="purpose-detail-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              {activePreset.detailLabel}
            </label>
            <input
              id="purpose-detail-input"
              type="text"
              value={draft.purposeDetail}
              onChange={(e) =>
                onDraftChange((prev) => ({
                  ...prev,
                  purposeDetail: e.target.value,
                }))
              }
              placeholder={activePreset.detailPlaceholder}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="sender-display-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Sender Name
            </label>
            <input
              id="sender-display-name"
              type="text"
              value={draft.senderDisplayName}
              onChange={(e) =>
                onDraftChange((prev) => ({
                  ...prev,
                  senderDisplayName: e.target.value,
                }))
              }
              placeholder={account?.displayName || 'Your Name or Team'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Base Draft Composer + Live Personalized Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Draft Email Template Composer */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Base Draft Email Template
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload a draft email or edit below. Placeholders like [Faculty Name], [Rank], and [Department] map automatically to your sheet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraftUploadError(null);
                setDraftUploadNote(null);
                onResetTemplateToPurpose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>

          {/* Upload Draft Email Zone */}
          <div>
            <input
              ref={draftFileInputRef}
              type="file"
              accept=".eml,.txt,.md,.html,.htm,.docx"
              aria-label="Upload draft email file"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleDraftFile(file);
                }
                e.target.value = '';
              }}
            />

            {draft.uploadedDraftName ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-blue-50/50 border border-blue-200 rounded-lg">
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileText
                    className="w-4 h-4 text-blue-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      Uploaded draft:{' '}
                      <span className="font-mono text-blue-900">
                        {draft.uploadedDraftName}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {draftUploadNote ||
                        'Emails will be personalized directly from this uploaded draft.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isReadingDraft}
                    onClick={() => draftFileInputRef.current?.click()}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftUploadNote(null);
                      setDraftUploadError(null);
                      onClearUploadedDraft();
                    }}
                    aria-label="Remove uploaded draft file"
                    className="p-1.5 text-slate-500 hover:text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOverDraft(true);
                }}
                onDragLeave={() => setIsDragOverDraft(false)}
                onDrop={handleDraftDrop}
                className={`p-4 rounded-lg border border-dashed transition-colors ${
                  isDragOverDraft
                    ? 'border-blue-600 bg-blue-50/60'
                    : 'border-slate-300 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-2.5">
                    <Upload
                      className="w-4 h-4 text-slate-500 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        Upload a draft email to personalize from
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Drop or select{' '}
                        <span className="font-mono">.eml</span>,{' '}
                        <span className="font-mono">.txt</span>,{' '}
                        <span className="font-mono">.docx</span>,{' '}
                        <span className="font-mono">.html</span>, or{' '}
                        <span className="font-mono">.md</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pl-6">
                    <button
                      type="button"
                      disabled={isReadingDraft}
                      onClick={() => draftFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      {isReadingDraft ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          Reading...
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          Upload Draft
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSampleDraft}
                      className="px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Load Sample Draft
                    </button>
                    <button
                      type="button"
                      onClick={downloadSampleDraftEml}
                      title="Download example .eml draft file"
                      aria-label="Download sample .eml draft file"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Download Sample .eml
                    </button>
                  </div>
                </div>
              </div>
            )}

            {draftUploadError && (
              <div
                role="alert"
                className="mt-2.5 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
              >
                <AlertTriangle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>{draftUploadError}</p>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="email-subject"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Subject Line
            </label>
            <input
              id="email-subject"
              type="text"
              value={draft.subject}
              onChange={(e) =>
                onDraftChange((prev) => ({ ...prev, subject: e.target.value }))
              }
              placeholder="Write a personalized subject line..."
              className="w-full px-3.5 py-2.5 text-sm font-medium border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">
              Insert spreadsheet variable
            </p>
            <div className="flex flex-wrap gap-1.5">
              {mergeFields.map((field) => (
                <button
                  key={field.token}
                  type="button"
                  onClick={() => insertMergeTag(field.token)}
                  className="px-2.5 py-1.5 text-xs font-mono text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                  title={`Insert ${field.label}`}
                >
                  {field.token}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="email-body"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              {draft.uploadedDraftName ? 'Uploaded Draft Body (editable)' : 'Email Body'}
            </label>
            <textarea
              ref={bodyTextareaRef}
              id="email-body"
              rows={11}
              value={draft.body}
              onChange={(e) =>
                onDraftChange((prev) => ({ ...prev, body: e.target.value }))
              }
              placeholder="Write your personalized email message..."
              className="w-full px-3.5 py-3 text-sm leading-relaxed border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="reply-to-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Reply-To Email (optional — defaults to your logged-in Gmail account)
            </label>
            <input
              id="reply-to-input"
              type="email"
              value={draft.replyTo}
              onChange={(e) =>
                onDraftChange((prev) => ({ ...prev, replyTo: e.target.value }))
              }
              placeholder={account?.email || 'Optional alternate reply address'}
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {renderedEmail.unresolvedTags.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900"
            >
              <AlertTriangle
                className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p>
                Unrecognized merge variables found:{' '}
                <span className="font-mono font-semibold">
                  {renderedEmail.unresolvedTags.map((t) => `{{${t}}}`).join(', ')}
                </span>
                . Check that they match a column in your uploaded spreadsheet.
              </p>
            </div>
          )}
        </section>

        {/* Right: Live Personalized Preview */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/60">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900">
                Live Personalized Preview
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums truncate">
                {validContacts.length > 0
                  ? isProfessorOutreach
                    ? `Faculty ${(safePreviewIdx + 1).toLocaleString()} of ${validContacts.length.toLocaleString()}${
                        previewFaculty.rank ? ` · ${previewFaculty.rank}` : ''
                      }${previewFaculty.department ? ` · ${previewFaculty.department}` : ''}`
                    : `Contact ${(safePreviewIdx + 1).toLocaleString()} of ${validContacts.length.toLocaleString()}${
                        previewContact.company ? ` · ${previewContact.company}` : ''
                      }`
                  : isProfessorOutreach
                  ? 'Example faculty member (Associate Professor · Computer Science and Engineering)'
                  : 'Example recipient (upload contacts to preview yours)'}
              </p>
            </div>

            {validContacts.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIndex((idx) =>
                      idx <= 0 ? validContacts.length - 1 : idx - 1
                    )
                  }
                  className="p-2 bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
                  aria-label="Preview previous contact"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIndex((idx) =>
                      idx >= validContacts.length - 1 ? 0 : idx + 1
                    )
                  }
                  className="p-2 bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
                  aria-label="Preview next contact"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Email Headers */}
          <div className="p-5 space-y-3 border-b border-slate-100 text-xs">
            <div className="grid grid-cols-[64px_1fr] gap-2">
              <span className="text-slate-400 font-medium">From</span>
              {account?.email ? (
                <span className="font-mono text-slate-800 truncate">
                  {effectiveSenderName} &lt;{account.email}&gt;
                </span>
              ) : (
                <span className="text-slate-500 truncate">
                  {effectiveSenderName} (uses your signed-in Gmail account)
                </span>
              )}
            </div>
            <div className="grid grid-cols-[64px_1fr] gap-2">
              <span className="text-slate-400 font-medium">To</span>
              <span className="font-mono text-slate-900 font-medium truncate">
                {previewContact.name} &lt;{previewContact.email}&gt;
              </span>
            </div>
            <div className="grid grid-cols-[64px_1fr] gap-2 items-center">
              <span className="text-slate-400 font-medium">Subject</span>
              <span className="font-semibold text-slate-900">
                {renderedEmail.subject || '(No subject)'}
              </span>
            </div>
          </div>

          {/* Email Body Preview */}
          <div className="p-5 bg-white">
            <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed min-h-[280px]">
              {renderedEmail.body || (
                <span className="text-slate-400">
                  Your personalized message will appear here...
                </span>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
