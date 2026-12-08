import {
  FileSpreadsheet,
  History,
  LogOut,
  Mail,
  PenLine,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import {
  GoogleAccountProfile,
  MAX_CONTACTS,
  WorkspaceTab,
} from '../types/campaign';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  validContactCount: number;
  historyCount: number;
  account: GoogleAccountProfile | null;
  hasGmailToken: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  validContactCount,
  historyCount,
  account,
  hasGmailToken,
  isSigningIn,
  onSignIn,
  onSwitchAccount,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: {
    id: WorkspaceTab;
    label: string;
    meta?: string;
    icon: typeof FileSpreadsheet;
  }[] = [
    {
      id: 'contacts',
      label: '1. Contacts',
      meta: validContactCount.toLocaleString(),
      icon: FileSpreadsheet,
    },
    {
      id: 'compose',
      label: '2. Purpose & Message',
      icon: PenLine,
    },
    {
      id: 'dispatch',
      label: '3. Review & Send',
      icon: Send,
    },
    {
      id: 'history',
      label: 'Send History',
      meta: historyCount > 0 ? String(historyCount) : undefined,
      icon: History,
    },
  ];

  const capacityPercent = Math.min(100, (validContactCount / MAX_CONTACTS) * 100);

  const handleNavClick = (tab: WorkspaceTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 shrink-0">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            SendCraft
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-lg focus-visible:outline-2 focus-visible:outline-blue-700"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left focus-visible:outline-2 focus-visible:outline-blue-700 ${
                isActive
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </span>
              {item.meta && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                >
                  {item.meta}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-5 mt-5 border-t border-slate-100 px-3">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Sheet Capacity</span>
            <span className="font-mono tabular-nums text-slate-700">
              {validContactCount.toLocaleString()} / {MAX_CONTACTS.toLocaleString()}
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${capacityPercent / 100})` }}
            />
          </div>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70 shrink-0">
        <p className="text-xs font-medium text-slate-500 mb-2.5">
          Sender Gmail Account
        </p>

        {account && hasGmailToken ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {account.photoURL ? (
                <img
                  src={account.photoURL}
                  alt={account.displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {account.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {account.displayName}
                </p>
                <p className="text-xs font-mono text-slate-600 truncate" title={account.email}>
                  {account.email}
                </p>
              </div>
            </div>

            <p className="text-xs text-emerald-700 font-medium">
              Connected · Ready to send
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onSwitchAccount}
                disabled={isSigningIn}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Switch
              </button>
              <button
                type="button"
                onClick={onSignOut}
                disabled={isSigningIn}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-700"
                aria-label="Sign out of Google account"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        ) : account && !hasGmailToken ? (
          <div className="space-y-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {account.displayName}
              </p>
              <p className="text-xs font-mono text-slate-600 truncate">
                {account.email}
              </p>
            </div>
            <p className="text-xs text-amber-700">
              Session expired · Sign in to re-enable Gmail sending
            </p>
            <GoogleSignInButton
              onClick={onSignIn}
              loading={isSigningIn}
              label="Reconnect Google"
              fullWidth
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-600 leading-relaxed">
              Sign in with Google. Emails send directly from whichever Gmail account is logged in.
            </p>
            <GoogleSignInButton
              onClick={onSignIn}
              loading={isSigningIn}
              fullWidth
            />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex h-screen sticky top-0 shrink-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
