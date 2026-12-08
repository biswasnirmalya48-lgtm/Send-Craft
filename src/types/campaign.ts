export const MAX_CONTACTS = 50_000;

export type WorkspaceTab = 'contacts' | 'compose' | 'dispatch' | 'history';

export type ContactValidationStatus = 'valid' | 'invalid' | 'duplicate';

export type DeliveryStatus =
  | 'pending'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'skipped';

export interface ContactRow {
  id: string;
  rowNumber: number;
  email: string;
  name: string;
  firstName: string;
  company: string;
  customFields: Record<string, string>;
  status: ContactValidationStatus;
  validationNote?: string;
  deliveryStatus: DeliveryStatus;
  deliveryError?: string;
  sentAt?: string;
  messageId?: string;
}

export interface ColumnMapping {
  emailCol: string;
  nameCol: string;
  companyCol: string;
  customCols: string[];
}

export interface ContactImportSummary {
  totalRawRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  truncatedCount: number;
}

export interface PurposePreset {
  id: string;
  label: string;
  category: string;
  summary: string;
  detailLabel: string;
  detailPlaceholder: string;
  defaultSubject: string;
  defaultBody: string;
}

export interface CampaignDraft {
  purposeId: string;
  customPurposeTitle: string;
  purposeDetail: string;
  subject: string;
  body: string;
  senderDisplayName: string;
  replyTo: string;
  uploadedDraftName?: string;
}

export interface DispatchConfig {
  startRow: number;
  endRow: number;
  delayMs: number;
}

export interface CampaignRecord {
  id: string;
  createdAt: string;
  senderEmail: string;
  purposeLabel: string;
  subject: string;
  targetedCount: number;
  sentCount: number;
  failedCount: number;
  mode: 'gmail' | 'dry-run';
}

export interface GoogleAccountProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}
