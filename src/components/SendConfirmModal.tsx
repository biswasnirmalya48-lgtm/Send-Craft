import { AlertTriangle, Mail, X } from 'lucide-react';
import { ContactRow } from '../types/campaign';

export interface ConfirmSendPayload {
  mode: 'gmail' | 'test-self';
  senderEmail: string;
  senderName: string;
  purposeLabel: string;
  personalizationLabel: string;
  targetContacts: ContactRow[];
  batchLabel: string;
  samplePreviews: { to: string; subject: string }[];
}

interface SendConfirmModalProps {
  payload: ConfirmSendPayload | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function SendConfirmModal({
  payload,
  onCancel,
  onConfirm,
}: SendConfirmModalProps) {
  if (!payload) return null;

  const isTest = payload.mode === 'test-self';
  const count = payload.targetContacts.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-send-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
            <h2
              id="confirm-send-title"
              className="text-base font-semibold text-slate-900"
            >
              {isTest
                ? 'Confirm Test Email via Gmail'
                : `Confirm Sending ${count.toLocaleString()} Personalized ${
                    count === 1 ? 'Email' : 'Emails'
                  }`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            aria-label="Cancel sending"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <p className="text-slate-600 leading-relaxed">
            {isTest
              ? 'This will send 1 personalized preview email directly to your own logged-in Gmail inbox.'
              : 'You are about to send real, personalized emails from your logged-in Gmail account. Sent emails cannot be unsent once delivered.'}
          </p>

          <dl className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Sending From (Logged-in Gmail)</dt>
              <dd className="font-mono font-semibold text-slate-900 truncate">
                {payload.senderEmail}
              </dd>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Campaign Purpose</dt>
              <dd className="font-medium text-slate-900 truncate">
                {payload.purposeLabel}
              </dd>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Personalization</dt>
              <dd className="font-medium text-slate-900 truncate">
                {payload.personalizationLabel}
              </dd>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Recipients Affected</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900">
                {isTest
                  ? '1 test email (to yourself)'
                  : `${count.toLocaleString()} recipients (${payload.batchLabel})`}
              </dd>
            </div>
          </dl>

          {payload.samplePreviews.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-700">
                Sample recipients in this send:
              </p>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                {payload.samplePreviews.map((item, idx) => (
                  <div key={idx} className="px-3.5 py-2 space-y-0.5">
                    <p className="font-mono text-slate-800 truncate">{item.to}</p>
                    <p className="text-slate-500 truncate">Subject: {item.subject}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isTest && count > 500 && (
            <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Standard @gmail.com accounts enforce ~500 emails/day (Google Workspace ~2,000/day). If Gmail returns a quota limit, sending will pause automatically and you can export a report and resume later.
              </p>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {isTest
              ? 'Confirm & Send Test Email'
              : `Confirm & Send ${count.toLocaleString()} via Gmail`}
          </button>
        </div>
      </div>
    </div>
  );
}
