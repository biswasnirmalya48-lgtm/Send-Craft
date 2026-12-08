import { History, Trash2 } from 'lucide-react';
import { CampaignRecord } from '../types/campaign';

interface HistoryWorkspaceProps {
  records: CampaignRecord[];
  onClearHistory: () => void;
  onStartNewCampaign: () => void;
}

export function HistoryWorkspace({
  records,
  onClearHistory,
  onStartNewCampaign,
}: HistoryWorkspaceProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Campaign Send History
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Audit past Gmail dispatches and dry-run previews sent from this browser.
          </p>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear History
          </button>
        )}
      </div>

      {records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mb-4">
            <History className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            No campaigns sent yet
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Once you send personalized emails or run a preview batch, your campaign summary will be recorded here.
          </p>
          <button
            type="button"
            onClick={onStartNewCampaign}
            className="mt-5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            Import Contacts to Begin
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-5 pr-3">Date & Time</th>
                  <th className="py-3 px-3">Sender Account</th>
                  <th className="py-3 px-3">Purpose & Subject</th>
                  <th className="py-3 px-3 text-right">Sent</th>
                  <th className="py-3 px-3 text-right">Failed</th>
                  <th className="py-3 pl-3 pr-5 text-right">Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pl-5 pr-3 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {new Date(rec.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono text-slate-800 whitespace-nowrap">
                      {rec.senderEmail}
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {rec.purposeLabel}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {rec.subject}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-emerald-700">
                      {rec.sentCount.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-red-700">
                      {rec.failedCount.toLocaleString()}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right text-xs whitespace-nowrap text-slate-600">
                      {rec.mode === 'gmail' ? 'Gmail Live' : 'Dry-Run'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
