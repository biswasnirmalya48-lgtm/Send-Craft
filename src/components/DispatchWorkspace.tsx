import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FlaskConical,
  Pause,
  Play,
  RefreshCw,
  Send,
  Square,
} from 'lucide-react';
import {
  CampaignDraft,
  ContactRow,
  DispatchConfig,
  GoogleAccountProfile,
  MAX_CONTACTS,
} from '../types/campaign';
import { computeBatchSlice, getPurposePreset } from '../utils/templates';
import { GoogleSignInButton } from './GoogleSignInButton';

export interface DispatchRunState {
  status: 'idle' | 'running' | 'paused' | 'completed' | 'stopped' | 'error';
  mode: 'gmail' | 'dry-run';
  totalInBatch: number;
  processedCount: number;
  sentCount: number;
  failedCount: number;
  errorBanner: string | null;
  lastTestMessage: string | null;
}

interface DispatchWorkspaceProps {
  account: GoogleAccountProfile | null;
  hasGmailToken: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSwitchAccount: () => void;
  validContacts: ContactRow[];
  draft: CampaignDraft;
  config: DispatchConfig;
  onConfigChange: (next: DispatchConfig) => void;
  runState: DispatchRunState;
  onRequestSendGmail: () => void;
  onRequestSendTestSelf: () => void;
  onRunDryRun: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onExportReport: () => void;
  onGoToContacts: () => void;
  onGoToCompose: () => void;
}

export function DispatchWorkspace({
  account,
  hasGmailToken,
  isSigningIn,
  onSignIn,
  onSwitchAccount,
  validContacts,
  draft,
  config,
  onConfigChange,
  runState,
  onRequestSendGmail,
  onRequestSendTestSelf,
  onRunDryRun,
  onPause,
  onResume,
  onStop,
  onExportReport,
  onGoToContacts,
  onGoToCompose,
}: DispatchWorkspaceProps) {
  const [logFilter, setLogFilter] = useState<'all' | 'sent' | 'failed'>('all');

  const preset = getPurposePreset(draft.purposeId);
  const purposeLabel =
    draft.purposeId === 'custom' && draft.customPurposeTitle.trim()
      ? draft.customPurposeTitle.trim()
      : preset.label;

  const isProfessorOutreach = draft.purposeId === 'professor-research';

  const { slice: batchContacts, start, end } = useMemo(
    () => computeBatchSlice(validContacts, config.startRow, config.endRow),
    [validContacts, config.startRow, config.endRow]
  );

  const isSendingActive =
    runState.status === 'running' || runState.status === 'paused';

  const hasRequiredBrief =
    draft.subject.trim().length > 0 && draft.body.trim().length > 0;

  const canSendGmail =
    Boolean(account && hasGmailToken) &&
    batchContacts.length > 0 &&
    hasRequiredBrief &&
    !isSendingActive;

  const progressPct =
    runState.totalInBatch > 0
      ? Math.min(
          100,
          Math.round((runState.processedCount / runState.totalInBatch) * 100)
        )
      : 0;

  const deliveryLogRows = useMemo(() => {
    const active = validContacts.filter(
      (c) => c.deliveryStatus !== 'pending' && c.deliveryStatus !== 'skipped'
    );
    if (logFilter === 'sent') {
      return active
        .filter((c) => c.deliveryStatus === 'sent')
        .slice(-100)
        .reverse();
    }
    if (logFilter === 'failed') {
      return active
        .filter((c) => c.deliveryStatus === 'failed')
        .slice(-100)
        .reverse();
    }
    return active.slice(-100).reverse();
  }, [validContacts, logFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Review &amp; Send
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Verify your logged-in Gmail account, choose your batch range (up to{' '}
          <span className="font-mono tabular-nums font-medium text-slate-900">
            {MAX_CONTACTS.toLocaleString()}
          </span>{' '}
          contacts), and send personalized emails directly from Gmail.
        </p>
      </div>

      {/* Sender Gmail Account Verification */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              1. Logged-In Sender Gmail Account
            </h2>
            {account && hasGmailToken ? (
              <div className="flex items-center gap-3 pt-1">
                {account.photoURL ? (
                  <img
                    src={account.photoURL}
                    alt={account.displayName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-blue-700 text-white text-sm font-semibold flex items-center justify-center">
                    {account.displayName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {account.displayName}{' '}
                    <span className="font-normal text-emerald-700">
                      · Ready to send
                    </span>
                  </p>
                  <p className="text-xs font-mono text-slate-600">
                    All emails will be sent from <strong>{account.email}</strong>
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                Sign in with the Google account you want to send emails from. Every personalized email will be sent directly from whichever account is logged in.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {account && hasGmailToken ? (
              <>
                <button
                  type="button"
                  onClick={onRequestSendTestSelf}
                  disabled={!hasRequiredBrief || isSendingActive}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  Send Test to Myself
                </button>
                <button
                  type="button"
                  onClick={onSwitchAccount}
                  disabled={isSigningIn || isSendingActive}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Switch Google Account
                </button>
              </>
            ) : (
              <GoogleSignInButton
                onClick={onSignIn}
                loading={isSigningIn}
                label={account ? 'Reconnect Google Account' : 'Sign in with Google'}
              />
            )}
          </div>
        </div>

        {runState.lastTestMessage && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900"
          >
            <CheckCircle2
              className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p>{runState.lastTestMessage}</p>
          </div>
        )}
      </section>

      {/* Campaign & Batch Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              2. Batch Range &amp; Sending Pace
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              For large sheets (up to 50,000 contacts), send in controlled daily batches to stay within Gmail&apos;s sending limits.
            </p>
          </div>

          {validContacts.length === 0 ? (
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-slate-700">
                No valid contacts imported yet. Upload an Excel/CSV sheet first.
              </p>
              <button
                type="button"
                onClick={onGoToContacts}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
              >
                Import Contacts
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="batch-start-row"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Start Contact #
                  </label>
                  <input
                    id="batch-start-row"
                    type="number"
                    min={1}
                    max={validContacts.length}
                    disabled={isSendingActive}
                    value={config.startRow}
                    onChange={(e) =>
                      onConfigChange({
                        ...config,
                        startRow: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="batch-end-row"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    End Contact #
                  </label>
                  <input
                    id="batch-end-row"
                    type="number"
                    min={1}
                    max={validContacts.length}
                    disabled={isSendingActive}
                    value={config.endRow}
                    onChange={(e) =>
                      onConfigChange({
                        ...config,
                        endRow: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="send-delay-select"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Delay Between Emails
                  </label>
                  <select
                    id="send-delay-select"
                    disabled={isSendingActive}
                    value={config.delayMs}
                    onChange={(e) =>
                      onConfigChange({
                        ...config,
                        delayMs: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
                  >
                    <option value={250}>250 ms (Fast)</option>
                    <option value={500}>500 ms (Balanced)</option>
                    <option value={1000}>1,000 ms (Recommended)</option>
                    <option value={2000}>2,000 ms (Conservative)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 mr-1">Quick batch:</span>
                {[
                  { label: 'First 5', end: Math.min(5, validContacts.length) },
                  { label: 'First 50', end: Math.min(50, validContacts.length) },
                  {
                    label: 'First 500 (Gmail daily)',
                    end: Math.min(500, validContacts.length),
                  },
                  {
                    label: `All (${validContacts.length.toLocaleString()})`,
                    end: validContacts.length,
                  },
                ].map((presetBatch) => (
                  <button
                    key={presetBatch.label}
                    type="button"
                    disabled={isSendingActive}
                    onClick={() =>
                      onConfigChange({
                        ...config,
                        startRow: 1,
                        endRow: presetBatch.end,
                      })
                    }
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    {presetBatch.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Purpose</p>
              <p className="font-semibold text-slate-900 mt-1 truncate">
                {purposeLabel}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Selected Batch</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 mt-1">
                {batchContacts.length > 0
                  ? `${batchContacts.length.toLocaleString()} (#${start.toLocaleString()}–#${end.toLocaleString()})`
                  : '0'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Personalization</p>
              <p className="font-semibold text-slate-900 mt-1 truncate">
                Sheet Merge Fields
              </p>
            </div>
            <div>
              <p className="text-slate-500">Total Valid Sheet</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 mt-1">
                {validContacts.length.toLocaleString()} / 50,000
              </p>
            </div>
          </div>

          {draft.uploadedDraftName && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">Base Draft Email</span>
              <span className="font-mono font-medium text-slate-900 truncate">
                {draft.uploadedDraftName}
              </span>
            </div>
          )}
        </section>

        {/* Action Launch Panel */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            3. Launch Campaign
          </h2>

          {!hasRequiredBrief && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between gap-2">
              <span>A subject line and email body are required before sending.</span>
              <button
                type="button"
                onClick={onGoToCompose}
                className="font-semibold underline whitespace-nowrap"
              >
                Edit Message
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onRequestSendGmail}
              disabled={!canSendGmail}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              {batchContacts.length > 0
                ? `Send ${batchContacts.length.toLocaleString()} Personalized ${
                    batchContacts.length === 1 ? 'Email' : 'Emails'
                  } via Gmail`
                : 'Send Personalized Emails via Gmail'}
            </button>

            {(!account || !hasGmailToken) && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Sign in with your Google account above to enable live Gmail sending.
              </p>
            )}

            <button
              type="button"
              onClick={onRunDryRun}
              disabled={batchContacts.length === 0 || !hasRequiredBrief || isSendingActive}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
              Run Local Dry-Run Preview (No Emails Sent)
            </button>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Every email is personalized directly in your browser using your spreadsheet columns—no external AI services or API keys needed. Before live sending begins, you will review a final confirmation dialog.
          </p>
        </section>
      </div>

      {/* Live Progress & Delivery Log */}
      {runState.status !== 'idle' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-6 border-b border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {runState.mode === 'dry-run'
                    ? 'Local Dry-Run Preview Progress'
                    : 'Live Gmail Dispatch Progress'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Status:{' '}
                  <strong className="capitalize text-slate-900">
                    {runState.status}
                  </strong>{' '}
                  · {runState.processedCount.toLocaleString()} of{' '}
                  {runState.totalInBatch.toLocaleString()} processed ({progressPct}
                  %)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {runState.status === 'running' && (
                  <button
                    type="button"
                    onClick={onPause}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    Pause
                  </button>
                )}
                {runState.status === 'paused' && (
                  <button
                    type="button"
                    onClick={onResume}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Resume
                  </button>
                )}
                {isSendingActive && (
                  <button
                    type="button"
                    onClick={onStop}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap"
                  >
                    <Square className="w-3.5 h-3.5" aria-hidden="true" />
                    Stop
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExportReport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export Report (.csv)
                </button>
              </div>
            </div>

            <div
              className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Campaign sending progress"
            >
              <div
                className="h-full bg-blue-700 transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${progressPct / 100})` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-4 pt-1 text-xs tabular-nums">
              <div>
                <p className="text-slate-500">
                  {runState.mode === 'dry-run'
                    ? 'Simulated Sent'
                    : 'Delivered via Gmail'}
                </p>
                <p className="text-xl font-mono font-semibold text-emerald-700 mt-0.5">
                  {runState.sentCount.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Failed</p>
                <p className="text-xl font-mono font-semibold text-red-700 mt-0.5">
                  {runState.failedCount.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Remaining</p>
                <p className="text-xl font-mono font-semibold text-slate-900 mt-0.5">
                  {Math.max(
                    0,
                    runState.totalInBatch - runState.processedCount
                  ).toLocaleString()}
                </p>
              </div>
            </div>

            {runState.errorBanner && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
              >
                <AlertCircle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>{runState.errorBanner}</p>
              </div>
            )}
          </div>

          {/* Delivery Log Table */}
          <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-700">
              Recent Delivery Activity (showing latest 100)
            </span>
            <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md text-xs">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'sent', label: 'Sent' },
                  { id: 'failed', label: 'Failed' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLogFilter(tab.id)}
                  className={`px-2.5 py-1 rounded font-medium whitespace-nowrap ${
                    logFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 pl-6 pr-3 w-16 font-mono">Row</th>
                  <th className="py-2.5 px-3">
                    {isProfessorOutreach ? 'Faculty Member' : 'Recipient'}
                  </th>
                  <th className="py-2.5 px-3">
                    {isProfessorOutreach ? 'Department' : 'Company'}
                  </th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {deliveryLogRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No matching delivery entries yet.
                    </td>
                  </tr>
                ) : (
                  deliveryLogRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pl-6 pr-3 font-mono tabular-nums text-slate-400">
                        {row.rowNumber}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {row.company || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {row.email}
                      </td>
                      <td className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap font-medium">
                        {row.deliveryStatus === 'sent' ? (
                          <span className="text-emerald-700">
                            {runState.mode === 'dry-run' ? 'Simulated' : 'Sent'}
                          </span>
                        ) : row.deliveryStatus === 'sending' ? (
                          <span className="text-blue-700">Sending...</span>
                        ) : (
                          <span className="text-red-700" title={row.deliveryError}>
                            Failed
                            {row.deliveryError
                              ? ` · ${row.deliveryError.slice(0, 42)}`
                              : ''}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
