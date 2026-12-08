import { CampaignDraft, CampaignRecord } from '../types/campaign';

const HISTORY_KEY = 'sendcraft_campaign_history_v1';
const DRAFT_KEY = 'sendcraft_campaign_draft_v1';

export function loadCampaignHistory(): CampaignRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCampaignHistory(records: CampaignRecord[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, 50)));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadSavedDraft(): Partial<CampaignDraft> | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCampaignDraft(draft: CampaignDraft): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota issues
  }
}
