import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ExternalLink, Menu, X } from 'lucide-react';
import {
  CampaignDraft,
  CampaignRecord,
  ColumnMapping,
  ContactImportSummary,
  ContactRow,
  DispatchConfig,
  GoogleAccountProfile,
  MAX_CONTACTS,
  WorkspaceTab,
} from './types/campaign';
import {
  detectColumns,
  FACULTY_SAMPLE_HEADERS,
  FACULTY_SAMPLE_ROWS,
  isFacultyHeaderSet,
  parseCsvText,
  processSheetRows,
  SAMPLE_SHEET_HEADERS,
  SAMPLE_SHEET_ROWS,
} from './utils/contacts';
import {
  computeBatchSlice,
  encodeMimeEmail,
  getPurposePreset,
  migrateSavedDraft,
  PURPOSE_PRESETS,
  renderPersonalizedEmail,
} from './utils/templates';
import type { ParsedDraftEmail } from './utils/draftParser';
import {
  getAccessToken,
  GmailAuthExpiredError,
  GmailRateLimitError,
  googleSignIn,
  GoogleSignInError,
  googleSignInWithRedirect,
  initAuth,
  logout,
  sendGmailMessage,
  switchGoogleAccount,
} from './services/gmailAuth';
import type { FormattedGoogleAuthError } from './utils/authErrors';
import {
  downloadExcelTemplate,
  downloadFacultyExcelTemplate,
  exportDeliveryReportCsv,
  parseSpreadsheetFile,
} from './services/spreadsheet';
import {
  loadCampaignHistory,
  loadSavedDraft,
  saveCampaignDraft,
  saveCampaignHistory,
} from './services/storage';
import { Sidebar } from './components/Sidebar';
import { ContactsWorkspace } from './components/ContactsWorkspace';
import { PurposeComposer } from './components/PurposeComposer';
import {
  DispatchRunState,
  DispatchWorkspace,
} from './components/DispatchWorkspace';
import {
  ConfirmSendPayload,
  SendConfirmModal,
} from './components/SendConfirmModal';
import { HistoryWorkspace } from './components/HistoryWorkspace';

const EMPTY_SUMMARY: ContactImportSummary = {
  totalRawRows: 0,
  validCount: 0,
  invalidCount: 0,
  duplicateCount: 0,
  truncatedCount: 0,
};

function createInitialDraft(): CampaignDraft {
  const defaultPreset = PURPOSE_PRESETS[0];
  const saved = migrateSavedDraft(loadSavedDraft());
  const savedPreset = saved?.purposeId
    ? getPurposePreset(saved.purposeId)
    : defaultPreset;
  return {
    purposeId: saved?.purposeId || defaultPreset.id,
    customPurposeTitle: saved?.customPurposeTitle || '',
    purposeDetail: saved?.purposeDetail || '',
    subject: saved?.subject || savedPreset.defaultSubject,
    body: saved?.body || savedPreset.defaultBody,
    senderDisplayName: saved?.senderDisplayName || '',
    replyTo: saved?.replyTo || '',
    uploadedDraftName: saved?.uploadedDraftName || '',
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('contacts');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Google Auth State
  const [account, setAccount] = useState<GoogleAccountProfile | null>(null);
  const [hasGmailToken, setHasGmailToken] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorDetails, setAuthErrorDetails] =
    useState<FormattedGoogleAuthError | null>(null);

  // Contacts Sheet State
  const [fileName, setFileName] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    emailCol: '',
    nameCol: '',
    companyCol: '',
    customCols: [],
  });
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [summary, setSummary] = useState<ContactImportSummary>(EMPTY_SUMMARY);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Campaign Draft State
  const [draft, setDraft] = useState<CampaignDraft>(createInitialDraft);

  // Batch & Dispatch State
  const [dispatchConfig, setDispatchConfig] = useState<DispatchConfig>({
    startRow: 1,
    endRow: 500,
    delayMs: 500,
  });

  const [runState, setRunState] = useState<DispatchRunState>({
    status: 'idle',
    mode: 'gmail',
    totalInBatch: 0,
    processedCount: 0,
    sentCount: 0,
    failedCount: 0,
    errorBanner: null,
    lastTestMessage: null,
  });

  const [confirmPayload, setConfirmPayload] =
    useState<ConfirmSendPayload | null>(null);

  // Campaign History
  const [history, setHistory] = useState<CampaignRecord[]>(loadCampaignHistory);

  // Refs for pause / stop control
  const pauseRef = useRef(false);
  const stopRef = useRef(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (profile) => {
        setAccount(profile);
        setHasGmailToken(true);
        setAuthError(null);
        setAuthErrorDetails(null);
      },
      (profileWithoutToken) => {
        setAccount(profileWithoutToken ?? null);
        setHasGmailToken(false);
      },
      (redirectErr) => {
        setAuthError(redirectErr.message);
        setAuthErrorDetails(redirectErr);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    saveCampaignDraft(draft);
  }, [draft]);

  const validContacts = useMemo(
    () => contacts.filter((c) => c.status === 'valid'),
    [contacts]
  );

  const isFacultyMode = useMemo(
    () => draft.purposeId === 'professor-research' || isFacultyHeaderSet(headers),
    [draft.purposeId, headers]
  );

  const applyImportedRows = useCallback(
    (
      nextFileName: string,
      nextHeaders: string[],
      nextRows: Record<string, unknown>[]
    ) => {
      const detected = detectColumns(nextHeaders);
      const processed = processSheetRows(nextRows, detected, MAX_CONTACTS);
      setFileName(nextFileName);
      setHeaders(nextHeaders);
      setRawRows(nextRows);
      setMapping(detected);
      setContacts(processed.contacts);
      setSummary(processed.summary);
      setParseError(null);
      setDispatchConfig((prev) => ({
        ...prev,
        startRow: 1,
        endRow: Math.min(Math.max(processed.summary.validCount, 1), 500),
      }));
      setRunState({
        status: 'idle',
        mode: 'gmail',
        totalInBatch: 0,
        processedCount: 0,
        sentCount: 0,
        failedCount: 0,
        errorBanner: null,
        lastTestMessage: null,
      });
    },
    []
  );

  const handleFileSelected = async (file: File) => {
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      applyImportedRows(parsed.fileName, parsed.headers, parsed.rows);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not read the uploaded spreadsheet file.';
      setParseError(message);
    } finally {
      setIsParsing(false);
    }
  };

  const handleMappingChange = (nextMapping: ColumnMapping) => {
    setMapping(nextMapping);
    const processed = processSheetRows(rawRows, nextMapping, MAX_CONTACTS);
    setContacts(processed.contacts);
    setSummary(processed.summary);
    setDispatchConfig((prev) => ({
      ...prev,
      startRow: 1,
      endRow: Math.min(Math.max(processed.summary.validCount, 1), 500),
    }));
  };

  const handleLoadSample = () => {
    applyImportedRows(
      'sample_gmail_contacts.xlsx',
      SAMPLE_SHEET_HEADERS,
      SAMPLE_SHEET_ROWS
    );
  };

  const handleLoadFacultySample = () => {
    applyImportedRows(
      'faculty_outreach_sample.xlsx',
      FACULTY_SAMPLE_HEADERS,
      FACULTY_SAMPLE_ROWS
    );
    if (!draft.uploadedDraftName && draft.purposeId !== 'professor-research') {
      const preset = getPurposePreset('professor-research');
      setDraft((prev) => ({
        ...prev,
        purposeId: 'professor-research',
        subject: preset.defaultSubject,
        body: preset.defaultBody,
      }));
    }
  };

  const handlePasteContacts = (rawCsv: string) => {
    const parsed = parseCsvText(rawCsv);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      setParseError('No contact rows could be extracted from pasted text.');
      return;
    }
    applyImportedRows('pasted_contacts.csv', parsed.headers, parsed.rows);
  };

  const handleAddSingleContact = (
    name: string,
    email: string,
    company: string,
    rank?: string
  ) => {
    const baseHeaders =
      headers.length > 0
        ? [...headers]
        : isFacultyMode
        ? ['Faculty Name', 'Email', 'Rank', 'Department']
        : ['Name', 'Email', 'Company'];
    const emailKey = mapping.emailCol || 'Email';
    const nameKey = mapping.nameCol || (isFacultyMode ? 'Faculty Name' : 'Name');
    const newRow: Record<string, unknown> = {
      [nameKey]: name,
      [emailKey]: email,
    };
    if (rank) {
      const rankKey =
        baseHeaders.find((h) => /\branks?\b|designation/i.test(h)) || 'Rank';
      newRow[rankKey] = rank;
      if (!baseHeaders.includes(rankKey)) {
        baseHeaders.push(rankKey);
      }
    }
    if (company) {
      const companyKey =
        mapping.companyCol ||
        baseHeaders.find((h) =>
          isFacultyMode
            ? /department|dept|university|institution/i.test(h)
            : /company|brand/i.test(h)
        ) ||
        (isFacultyMode ? 'Department' : 'Company');
      newRow[companyKey] = company;
      if (!baseHeaders.includes(companyKey)) {
        baseHeaders.push(companyKey);
      }
    }
    const nextRows = [...rawRows, newRow];
    applyImportedRows(fileName || 'manual_contacts.csv', baseHeaders, nextRows);
  };

  const handleClearContacts = () => {
    setFileName(null);
    setHeaders([]);
    setRawRows([]);
    setMapping({ emailCol: '', nameCol: '', companyCol: '', customCols: [] });
    setContacts([]);
    setSummary(EMPTY_SUMMARY);
    setParseError(null);
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthErrorDetails(null);
    try {
      const result = await googleSignIn();
      setAccount(result.profile);
      setHasGmailToken(true);
      setDraft((prev) => ({
        ...prev,
        senderDisplayName: prev.senderDisplayName || result.profile.displayName,
      }));
    } catch (err) {
      if (err instanceof GoogleSignInError) {
        setAuthError(err.details.message);
        setAuthErrorDetails(err.details);
      } else {
        const message =
          err instanceof Error
            ? err.message
            : 'Google Sign-In was cancelled or failed. Please try again.';
        setAuthError(message);
        setAuthErrorDetails(null);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignInRedirect = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthErrorDetails(null);
    try {
      await googleSignInWithRedirect();
    } catch (err) {
      if (err instanceof GoogleSignInError) {
        setAuthError(err.details.message);
        setAuthErrorDetails(err.details);
      } else {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Full-page Google Sign-In failed. Please try again.'
        );
      }
      setIsSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthErrorDetails(null);
    try {
      const result = await switchGoogleAccount();
      setAccount(result.profile);
      setHasGmailToken(true);
      setDraft((prev) => ({
        ...prev,
        senderDisplayName: result.profile.displayName,
      }));
    } catch (err) {
      if (err instanceof GoogleSignInError) {
        setAuthError(err.details.message);
        setAuthErrorDetails(err.details);
      } else {
        const message =
          err instanceof Error
            ? err.message
            : 'Could not switch Google accounts. Please try again.';
        setAuthError(message);
        setAuthErrorDetails(null);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setAccount(null);
    setHasGmailToken(false);
    setAuthError(null);
    setAuthErrorDetails(null);
  };

  const handleSelectPurpose = (purposeId: string) => {
    const preset = getPurposePreset(purposeId);
    setDraft((prev) => ({
      ...prev,
      purposeId,
      subject: preset.defaultSubject,
      body: preset.defaultBody,
      uploadedDraftName: '',
    }));
  };

  const handleResetTemplateToPurpose = () => {
    const preset = getPurposePreset(draft.purposeId);
    setDraft((prev) => ({
      ...prev,
      subject: preset.defaultSubject,
      body: preset.defaultBody,
      uploadedDraftName: '',
    }));
  };

  const handleDraftUploaded = (parsed: ParsedDraftEmail) => {
    setDraft((prev) => ({
      ...prev,
      subject: parsed.subject || prev.subject,
      body: parsed.body || prev.body,
      replyTo: parsed.replyTo || prev.replyTo,
      uploadedDraftName: parsed.fileName,
    }));
  };

  const handleClearUploadedDraft = () => {
    setDraft((prev) => ({
      ...prev,
      uploadedDraftName: '',
    }));
  };

  const currentPurposeLabel = useMemo(() => {
    const preset = getPurposePreset(draft.purposeId);
    if (draft.purposeId === 'custom' && draft.customPurposeTitle.trim()) {
      return draft.customPurposeTitle.trim();
    }
    return preset.label;
  }, [draft.purposeId, draft.customPurposeTitle]);

  const effectiveSenderName =
    draft.senderDisplayName.trim() || account?.displayName || 'Your Team';

  const handleRequestSendGmail = () => {
    if (!account || !hasGmailToken) {
      setAuthError('Please sign in with Google before sending emails.');
      return;
    }
    const { slice, start, end } = computeBatchSlice(
      validContacts,
      dispatchConfig.startRow,
      dispatchConfig.endRow
    );
    if (slice.length === 0) return;

    const samplePreviews = slice.slice(0, 3).map((contact) => {
      const rendered = renderPersonalizedEmail(
        {
          subject: draft.subject,
          body: draft.body,
          purposeDetail: draft.purposeDetail,
          senderName: effectiveSenderName,
          purposeId: draft.purposeId,
        },
        contact
      );
      return {
        to: `${contact.name} <${contact.email}>`,
        subject: rendered.subject,
      };
    });

    setConfirmPayload({
      mode: 'gmail',
      senderEmail: account.email,
      senderName: effectiveSenderName,
      purposeLabel: currentPurposeLabel,
      personalizationLabel: draft.uploadedDraftName
        ? `Uploaded Draft (${draft.uploadedDraftName}) + Sheet Variables`
        : 'Sheet Merge Variables',
      targetContacts: slice,
      batchLabel: `Contacts #${start.toLocaleString()}–#${end.toLocaleString()}`,
      samplePreviews,
    });
  };

  const handleRequestSendTestSelf = () => {
    if (!account || !hasGmailToken) {
      setAuthError('Please sign in with Google before sending a test email.');
      return;
    }
    const sampleContact: ContactRow = validContacts[0] ?? {
      id: 'self-test',
      rowNumber: 1,
      email: account.email,
      name: account.displayName,
      firstName: account.displayName.split(/\s+/)[0] || 'there',
      company: '',
      customFields: {},
      status: 'valid',
      deliveryStatus: 'pending',
    };
    const testTarget: ContactRow = {
      ...sampleContact,
      email: account.email,
    };
    const previewSubject = renderPersonalizedEmail(
      {
        subject: draft.subject,
        body: draft.body,
        purposeDetail: draft.purposeDetail,
        senderName: effectiveSenderName,
        purposeId: draft.purposeId,
      },
      testTarget
    ).subject;

    setConfirmPayload({
      mode: 'test-self',
      senderEmail: account.email,
      senderName: effectiveSenderName,
      purposeLabel: currentPurposeLabel,
      personalizationLabel: draft.uploadedDraftName
        ? `Uploaded Draft (${draft.uploadedDraftName}) + Sheet Variables`
        : 'Sheet Merge Variables',
      targetContacts: [testTarget],
      batchLabel: 'Self Test',
      samplePreviews: [
        {
          to: `${account.displayName} <${account.email}>`,
          subject: `[Test] ${previewSubject}`,
        },
      ],
    });
  };

  const executeBatch = async (
    targets: ContactRow[],
    mode: 'gmail' | 'dry-run',
    senderEmail: string
  ) => {
    pauseRef.current = false;
    stopRef.current = false;

    const targetIds = new Set(targets.map((t) => t.id));
    setContacts((prev) =>
      prev.map((c) =>
        targetIds.has(c.id)
          ? {
              ...c,
              deliveryStatus: 'pending',
              deliveryError: undefined,
              sentAt: undefined,
              messageId: undefined,
            }
          : c
      )
    );

    setRunState({
      status: 'running',
      mode,
      totalInBatch: targets.length,
      processedCount: 0,
      sentCount: 0,
      failedCount: 0,
      errorBanner: null,
      lastTestMessage: null,
    });

    let sentCount = 0;
    let failedCount = 0;
    let processedCount = 0;
    let fatalError: string | null = null;

    const batchDelay =
      mode === 'dry-run'
        ? Math.min(dispatchConfig.delayMs, 60)
        : dispatchConfig.delayMs;

    for (let i = 0; i < targets.length; i++) {
      while (pauseRef.current && !stopRef.current) {
        await sleep(150);
      }
      if (stopRef.current) {
        break;
      }

      const contact = targets[i];

      try {
        const rendered = renderPersonalizedEmail(
          {
            subject: draft.subject,
            body: draft.body,
            purposeDetail: draft.purposeDetail,
            senderName: effectiveSenderName,
            purposeId: draft.purposeId,
          },
          contact
        );

        if (stopRef.current) break;

        setContacts((prev) =>
          prev.map((c) =>
            c.id === contact.id ? { ...c, deliveryStatus: 'sending' } : c
          )
        );

        if (mode === 'gmail') {
          const token = getAccessToken();
          if (!token) {
            throw new GmailAuthExpiredError(
              'Gmail session expired. Please sign in with Google again.'
            );
          }

          const rawMime = encodeMimeEmail({
            fromEmail: senderEmail,
            fromName: effectiveSenderName,
            toEmail: contact.email,
            toName: contact.name,
            replyTo: draft.replyTo.trim() || undefined,
            subject: rendered.subject,
            body: rendered.body,
          });

          const res = await sendGmailMessage(token, rawMime);
          sentCount++;
          processedCount++;
          const sentAt = new Date().toISOString();
          setContacts((prev) =>
            prev.map((c) =>
              c.id === contact.id
                ? {
                    ...c,
                    deliveryStatus: 'sent',
                    sentAt,
                    messageId: res.id,
                  }
                : c
            )
          );
        } else {
          encodeMimeEmail({
            fromEmail: senderEmail,
            fromName: effectiveSenderName,
            toEmail: contact.email,
            toName: contact.name,
            replyTo: draft.replyTo.trim() || undefined,
            subject: rendered.subject,
            body: rendered.body,
          });
          sentCount++;
          processedCount++;
          const sentAt = new Date().toISOString();
          setContacts((prev) =>
            prev.map((c) =>
              c.id === contact.id
                ? {
                    ...c,
                    deliveryStatus: 'sent',
                    sentAt,
                    messageId: `dry-run-${i + 1}`,
                  }
                : c
            )
          );
        }
      } catch (err) {
        failedCount++;
        processedCount++;
        const errMsg =
          err instanceof Error ? err.message : 'Failed to send email';
        setContacts((prev) =>
          prev.map((c) =>
            c.id === contact.id
              ? {
                  ...c,
                  deliveryStatus: 'failed',
                  deliveryError: errMsg,
                }
              : c
          )
        );

        if (err instanceof GmailAuthExpiredError) {
          setHasGmailToken(false);
          fatalError = err.message;
          break;
        }
        if (err instanceof GmailRateLimitError) {
          fatalError = err.message;
          break;
        }
      }

      setRunState((prev) => ({
        ...prev,
        processedCount,
        sentCount,
        failedCount,
      }));

      if (i < targets.length - 1 && batchDelay > 0 && !stopRef.current) {
        await sleep(batchDelay);
      }
    }

    const finalStatus = fatalError
      ? 'error'
      : stopRef.current
      ? 'stopped'
      : 'completed';

    setRunState((prev) => ({
      ...prev,
      status: finalStatus,
      processedCount,
      sentCount,
      failedCount,
      errorBanner: fatalError,
    }));

    const newRecord: CampaignRecord = {
      id: `cmp-${Date.now()}`,
      createdAt: new Date().toISOString(),
      senderEmail,
      purposeLabel: currentPurposeLabel,
      subject: draft.subject,
      targetedCount: targets.length,
      sentCount,
      failedCount,
      mode,
    };

    setHistory((prev) => {
      const updated = [newRecord, ...prev];
      saveCampaignHistory(updated);
      return updated;
    });
  };

  const handleConfirmModalProceed = async () => {
    if (!confirmPayload) return;
    const payload = confirmPayload;
    setConfirmPayload(null);

    if (payload.mode === 'test-self') {
      const token = getAccessToken();
      if (!token) {
        setHasGmailToken(false);
        setAuthError('Gmail session expired. Sign in with Google again.');
        return;
      }
      const contact = payload.targetContacts[0];
      try {
        const rendered = renderPersonalizedEmail(
          {
            subject: draft.subject,
            body: draft.body,
            purposeDetail: draft.purposeDetail,
            senderName: payload.senderName,
            purposeId: draft.purposeId,
          },
          contact
        );
        const rawMime = encodeMimeEmail({
          fromEmail: payload.senderEmail,
          fromName: payload.senderName,
          toEmail: payload.senderEmail,
          toName: payload.senderName,
          replyTo: draft.replyTo.trim() || undefined,
          subject: `[Test] ${rendered.subject}`,
          body: rendered.body,
        });
        await sendGmailMessage(token, rawMime);
        setRunState((prev) => ({
          ...prev,
          lastTestMessage: `Test email sent successfully to ${payload.senderEmail}.`,
          errorBanner: null,
        }));
      } catch (err) {
        if (err instanceof GmailAuthExpiredError) {
          setHasGmailToken(false);
        }
        setAuthError(
          err instanceof Error ? err.message : 'Failed to send test email.'
        );
      }
      return;
    }

    await executeBatch(payload.targetContacts, 'gmail', payload.senderEmail);
  };

  const handleRunDryRun = async () => {
    const { slice } = computeBatchSlice(
      validContacts,
      dispatchConfig.startRow,
      dispatchConfig.endRow
    );
    if (slice.length === 0) return;
    const senderLabel = account?.email || 'dry-run-preview@gmail.com';
    await executeBatch(slice, 'dry-run', senderLabel);
  };

  const handlePause = () => {
    pauseRef.current = true;
    setRunState((prev) => ({ ...prev, status: 'paused' }));
  };

  const handleResume = () => {
    pauseRef.current = false;
    setRunState((prev) => ({ ...prev, status: 'running' }));
  };

  const handleStop = () => {
    stopRef.current = true;
    pauseRef.current = false;
  };

  const tabBreadcrumb: Record<WorkspaceTab, string> = {
    contacts: 'Contacts Sheet',
    compose: 'Purpose & Draft Email',
    dispatch: 'Review & Send',
    history: 'Send History',
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        validContactCount={summary.validCount}
        historyCount={history.length}
        account={account}
        hasGmailToken={hasGmailToken}
        isSigningIn={isSigningIn}
        onSignIn={handleSignIn}
        onSwitchAccount={handleSwitchAccount}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean single-row SaaS top header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg focus-visible:outline-2 focus-visible:outline-blue-700"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                SendCraft
              </span>
              <span
                className="text-slate-300 hidden sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {tabBreadcrumb[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {account && hasGmailToken ? (
              <span className="hidden md:inline text-xs font-mono text-slate-600 truncate max-w-[260px]">
                Sending from {account.email}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isSigningIn}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                {isSigningIn ? 'Connecting...' : 'Sign in with Google'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {authError && (
            <div
              role="alert"
              className="mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-red-950">
                    Google Sign-In could not be completed
                  </p>
                  <p className="leading-relaxed text-red-800">{authError}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 pl-6 sm:pl-0">
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={isSigningIn}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  Try Again
                </button>
                {authErrorDetails?.consoleHelpUrl && (
                  <a
                    href={authErrorDetails.consoleHelpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Add Test User in Google Cloud
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
                {authErrorDetails?.canOpenNewTab && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Open in New Tab
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
                {authErrorDetails?.canUseRedirect && (
                  <button
                    type="button"
                    onClick={handleSignInRedirect}
                    disabled={isSigningIn}
                    className="px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    Sign in via Full Page
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthErrorDetails(null);
                  }}
                  aria-label="Dismiss sign-in error"
                  className="p-1.5 text-red-600 hover:text-red-900 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'contacts' && (
            <ContactsWorkspace
              fileName={fileName}
              headers={headers}
              mapping={mapping}
              contacts={contacts}
              summary={summary}
              isParsing={isParsing}
              parseError={parseError}
              isFacultyMode={isFacultyMode}
              onFileSelected={handleFileSelected}
              onMappingChange={handleMappingChange}
              onLoadSample={handleLoadSample}
              onLoadFacultySample={handleLoadFacultySample}
              onDownloadTemplate={downloadExcelTemplate}
              onDownloadFacultyTemplate={downloadFacultyExcelTemplate}
              onPasteContacts={handlePasteContacts}
              onAddSingleContact={handleAddSingleContact}
              onClearContacts={handleClearContacts}
              onProceedToCompose={() => setActiveTab('compose')}
            />
          )}

          {activeTab === 'compose' && (
            <PurposeComposer
              draft={draft}
              validContacts={validContacts}
              customCols={mapping.customCols}
              companyCol={mapping.companyCol}
              account={account}
              onDraftChange={setDraft}
              onDraftUploaded={handleDraftUploaded}
              onClearUploadedDraft={handleClearUploadedDraft}
              onSelectPurpose={handleSelectPurpose}
              onResetTemplateToPurpose={handleResetTemplateToPurpose}
              onDownloadFacultyTemplate={downloadFacultyExcelTemplate}
              onLoadFacultySample={handleLoadFacultySample}
              onProceedToDispatch={() => setActiveTab('dispatch')}
            />
          )}

          {activeTab === 'dispatch' && (
            <DispatchWorkspace
              account={account}
              hasGmailToken={hasGmailToken}
              isSigningIn={isSigningIn}
              onSignIn={handleSignIn}
              onSwitchAccount={handleSwitchAccount}
              validContacts={validContacts}
              draft={draft}
              config={dispatchConfig}
              onConfigChange={setDispatchConfig}
              runState={runState}
              onRequestSendGmail={handleRequestSendGmail}
              onRequestSendTestSelf={handleRequestSendTestSelf}
              onRunDryRun={handleRunDryRun}
              onPause={handlePause}
              onResume={handleResume}
              onStop={handleStop}
              onExportReport={() => exportDeliveryReportCsv(contacts)}
              onGoToContacts={() => setActiveTab('contacts')}
              onGoToCompose={() => setActiveTab('compose')}
            />
          )}

          {activeTab === 'history' && (
            <HistoryWorkspace
              records={history}
              onClearHistory={() => {
                setHistory([]);
                saveCampaignHistory([]);
              }}
              onStartNewCampaign={() => setActiveTab('contacts')}
            />
          )}
        </main>
      </div>

      <SendConfirmModal
        payload={confirmPayload}
        onCancel={() => setConfirmPayload(null)}
        onConfirm={handleConfirmModalProceed}
      />
    </div>
  );
}
