import { CampaignDraft, ContactRow, PurposePreset } from '../types/campaign';
import { extractFacultyFields, normalizeHeaderKey } from './contacts';

export const PURPOSE_PRESETS: PurposePreset[] = [
  {
    id: 'product-launch',
    label: 'Product or Feature Launch',
    category: 'Announcement',
    summary: 'Introduce a new release, service, or milestone directly to each contact.',
    detailLabel: 'What are you launching?',
    detailPlaceholder: 'e.g. SendCraft 2.0 automated scheduling and analytics',
    defaultSubject: '{{first_name}}, introducing {{reason_detail}}',
    defaultBody: `Hi {{first_name}},

I wanted to share a quick update with you personally — we just launched {{reason_detail}}.

We built this with people like you in mind, and I would love for you to be among the first to try it out and tell us what you think.

Reply directly to this email if you would like early access or a quick walkthrough.

Best regards,
{{sender_name}}`,
  },
  {
    id: 'event-invite',
    label: 'Event or Webinar Invitation',
    category: 'Invitation',
    summary: 'Invite contacts to a workshop, live demo, conference, or private gathering.',
    detailLabel: 'Event name, date & time',
    detailPlaceholder: 'e.g. Q2 Customer Workshop on Thursday at 2:00 PM EST',
    defaultSubject: 'You are invited, {{first_name}} — {{reason_detail}}',
    defaultBody: `Hi {{first_name}},

I would like to personally invite you to join us for {{reason_detail}}.

We are keeping the session practical and interactive so you can ask questions directly and leave with actionable takeaways.

Just reply "Count me in" and I will hold a spot for you.

Warm regards,
{{sender_name}}`,
  },
  {
    id: 'client-followup',
    label: 'Client Follow-Up & Check-In',
    category: 'Relationship',
    summary: 'Reconnect with existing clients, leads, or past customers with a personal note.',
    detailLabel: 'Context for checking in',
    detailPlaceholder: 'e.g. our recent conversation about your Q2 onboarding plan',
    defaultSubject: 'Quick check-in, {{first_name}}',
    defaultBody: `Hi {{first_name}},

Hope your week is going well. I am following up regarding {{reason_detail}} to see if you need anything from our side.

If there is a good 10-minute window this week to reconnect, let me know what works best for you.

Best,
{{sender_name}}`,
  },
  {
    id: 'newsletter',
    label: 'Newsletter & Community Update',
    category: 'Update',
    summary: 'Deliver a concise monthly digest, company milestone, or community briefing.',
    detailLabel: 'Main highlight of this update',
    detailPlaceholder: 'e.g. our March community highlights and upcoming roadmap',
    defaultSubject: '{{first_name}}, here is our latest update: {{reason_detail}}',
    defaultBody: `Hi {{first_name}},

Thank you for staying connected with us. Here is a brief look at {{reason_detail}}:

- What shipped this month and how it helps your workflow
- Key dates and upcoming sessions to keep on your calendar
- Direct ways to share feedback on what we should prioritize next

As always, hit reply anytime — I read every response personally.

All the best,
{{sender_name}}`,
  },
  {
    id: 'partnership',
    label: 'Partnership & Outreach',
    category: 'Outreach',
    summary: 'Reach out to prospective partners, sponsors, or collaborators one-to-one.',
    detailLabel: 'Collaboration idea or goal',
    detailPlaceholder: 'e.g. co-hosting a joint customer case study this quarter',
    defaultSubject: 'Collaboration idea for {{name}}',
    defaultBody: `Hi {{first_name}},

I have been following your work and wanted to reach out personally about {{reason_detail}}.

I think there is a clear, low-effort way for us to collaborate that brings real value to both of our audiences.

Would you be open to a brief 15-minute intro call next week?

Best regards,
{{sender_name}}`,
  },
  {
    id: 'special-offer',
    label: 'Exclusive Offer or Promotion',
    category: 'Promotion',
    summary: 'Share a limited-time discount, renewal incentive, or VIP perk with contacts.',
    detailLabel: 'Offer details & deadline',
    detailPlaceholder: 'e.g. 25% off annual plans through Friday',
    defaultSubject: '{{first_name}}, a private offer for you: {{reason_detail}}',
    defaultBody: `Hi {{first_name}},

As a thank-you for being part of our network, I wanted to share an exclusive offer directly with you: {{reason_detail}}.

If you have any questions about how to apply it or which option fits best, simply reply to this email and I will take care of it personally.

Best,
{{sender_name}}`,
  },
  {
    id: 'feedback-survey',
    label: 'Feedback & Survey Request',
    category: 'Feedback',
    summary: 'Ask customers, members, or attendees for quick feedback, reviews, or testimonials.',
    detailLabel: 'Topic you want feedback on',
    detailPlaceholder: 'e.g. your experience with our recent onboarding session',
    defaultSubject: '{{first_name}}, quick question about {{reason_detail}}',
    defaultBody: `Hi {{first_name}},

I hope things are going smoothly on your end. I would really value your honest thoughts on {{reason_detail}}.

Even a two-sentence reply about what worked well — or what we could improve — helps us make things better for everyone.

Thank you for your time,
{{sender_name}}`,
  },
  {
    id: 'professor-research',
    label: 'Professor Research Outreach',
    category: 'Academic',
    summary:
      'Approach faculty members (Name, Email, Rank, Department) as a 1st-year B.Tech CSE-AIML student (IEM Kolkata) for remote research, paper publishing, and in-person follow-up.',
    detailLabel: 'Research area, skills, or professor’s topic',
    detailPlaceholder:
      'e.g. machine learning, NLP, computer vision, or your recent work on LLMs',
    defaultSubject:
      'Request for remote research opportunity - B.Tech CSE-AIML, IEM Kolkata',
    defaultBody: `Dear {{salutation}},

I hope you are doing well. My name is {{sender_name}}, and I am a first-year B.Tech student in CSE (AI & Machine Learning) at IEM Kolkata. I came across your profile as {{rank}} in {{department}} and found your work in {{reason_detail}} really interesting.

Even though I am in my first year, I am keen to start learning research early and would love to help out remotely with any ongoing work in your group, whether with literature review, data work, coding, or running experiments. Over time, I hope to learn proper research practices under your guidance and contribute enough to work toward publishing a research paper together.

Starting remotely would make it easy for me to stay consistent alongside my college classes. If the work goes well and you feel it would be helpful, I would also be very happy to continue researching with you in person later on.

If you have any opening for a student helper, I would be glad to share my CV and the projects I have been building so far. Thank you so much for your time, and I look forward to hearing from you.

Warm regards,
{{sender_name}}
B.Tech CSE-AIML (1st Year), IEM Kolkata`,
  },
  {
    id: 'custom',
    label: 'Custom Reason',
    category: 'Custom',
    summary: 'Write your own purpose and personalized message from scratch using merge fields.',
    detailLabel: 'Why are you emailing these contacts?',
    detailPlaceholder: 'e.g. sharing updated account instructions for April',
    defaultSubject: 'Personal note for {{first_name}}',
    defaultBody: `Hi {{first_name}},

I am reaching out regarding {{reason_detail}}.

Please let me know if you have any questions or need further details.

Best regards,
{{sender_name}}`,
  },
];

export function getPurposePreset(purposeId: string): PurposePreset {
  return PURPOSE_PRESETS.find((p) => p.id === purposeId) ?? PURPOSE_PRESETS[0];
}

const LEGACY_PROFESSOR_SUBJECT_SIGNATURES = [
  'Remote Research & Paper Collaboration Inquiry',
];

const LEGACY_PROFESSOR_BODY_SIGNATURES = [
  'I am eager to contribute sincerely',
  'respectfully inquire about a remote research opportunity',
];

export function migrateSavedDraft(
  saved: Partial<CampaignDraft> | null
): Partial<CampaignDraft> | null {
  if (!saved) return null;

  const replaceIimWithIem = (value?: string): string | undefined =>
    typeof value === 'string'
      ? value.replace(/\bIIM\s*,?\s*Kolkata\b/gi, 'IEM Kolkata')
      : value;

  const hasUploadedDraft = Boolean(saved.uploadedDraftName?.trim());

  if (saved.purposeId === 'professor-research' && !hasUploadedDraft) {
    const preset = getPurposePreset('professor-research');
    const savedSubject = saved.subject ?? '';
    const savedBody = saved.body ?? '';
    const isLegacySubject =
      LEGACY_PROFESSOR_SUBJECT_SIGNATURES.some((sig) =>
        savedSubject.includes(sig)
      ) || /\bIIM\s*,?\s*Kolkata\b/i.test(savedSubject);
    const isLegacyBody = LEGACY_PROFESSOR_BODY_SIGNATURES.some((sig) =>
      savedBody.includes(sig)
    );

    return {
      ...saved,
      subject: isLegacySubject
        ? preset.defaultSubject
        : replaceIimWithIem(saved.subject),
      body: isLegacyBody
        ? preset.defaultBody
        : replaceIimWithIem(saved.body),
    };
  }

  return {
    ...saved,
    subject: replaceIimWithIem(saved.subject),
    body: replaceIimWithIem(saved.body),
  };
}

export interface RenderTemplateInput {
  subject: string;
  body: string;
  purposeDetail: string;
  senderName: string;
  purposeId?: string;
}

export interface RenderedEmail {
  subject: string;
  body: string;
  unresolvedTags: string[];
}

export function renderPersonalizedEmail(
  template: RenderTemplateInput,
  contact: ContactRow
): RenderedEmail {
  const tokenMap = new Map<string, string>();
  const faculty = extractFacultyFields(contact);

  tokenMap.set('name', contact.name);
  tokenMap.set('faculty_name', contact.name);
  tokenMap.set('professor_name', contact.name);
  tokenMap.set('salutation', faculty.salutation);
  tokenMap.set('professor_salutation', faculty.salutation);
  tokenMap.set('first_name', contact.firstName);
  tokenMap.set('firstname', contact.firstName);
  tokenMap.set('email', contact.email);
  tokenMap.set('gmail', contact.email);
  tokenMap.set('rank', faculty.rank || 'Professor');
  tokenMap.set('ranks', faculty.rank || 'Professor');
  tokenMap.set('designation', faculty.rank || 'Professor');
  tokenMap.set('department', faculty.department || 'your department');
  tokenMap.set('dept', faculty.department || 'your department');
  if (contact.company.trim()) {
    tokenMap.set('company', contact.company.trim());
    tokenMap.set('company_name', contact.company.trim());
    tokenMap.set('brand', contact.company.trim());
  }
  const defaultReasonDetail =
    template.purposeId === 'professor-research'
      ? 'AI and Machine Learning'
      : 'our latest update';
  tokenMap.set(
    'reason_detail',
    template.purposeDetail.trim() || defaultReasonDetail
  );
  tokenMap.set('sender_name', template.senderName.trim() || 'Your Team');

  for (const [colName, colValue] of Object.entries(contact.customFields)) {
    const normalized = normalizeHeaderKey(colName);
    if (normalized && !tokenMap.has(normalized)) {
      tokenMap.set(normalized, colValue);
    }
    const lowerExact = colName.trim().toLowerCase();
    if (lowerExact && !tokenMap.has(lowerExact)) {
      tokenMap.set(lowerExact, colValue);
    }
  }

  const unresolvedSet = new Set<string>();

  const replaceTokens = (text: string): string =>
    text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (match, rawKey: string) => {
      const normalized = normalizeHeaderKey(rawKey);
      const exactLower = rawKey.trim().toLowerCase();
      if (tokenMap.has(normalized)) {
        return tokenMap.get(normalized) ?? '';
      }
      if (tokenMap.has(exactLower)) {
        return tokenMap.get(exactLower) ?? '';
      }
      unresolvedSet.add(rawKey.trim());
      return match;
    });

  return {
    subject: replaceTokens(template.subject),
    body: replaceTokens(template.body),
    unresolvedTags: Array.from(unresolvedSet),
  };
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeRfc2047Word(text: string): string {
  const clean = sanitizeHeaderValue(text);
  // Only encode if non-ASCII characters exist
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  const bytes = new TextEncoder().encode(clean);
  return `=?UTF-8?B?${bytesToBase64(bytes)}?=`;
}

export interface MimeEmailParams {
  fromEmail: string;
  fromName?: string;
  toEmail: string;
  toName?: string;
  replyTo?: string;
  subject: string;
  body: string;
}

export function encodeMimeEmail(params: MimeEmailParams): string {
  const fromEmail = sanitizeHeaderValue(params.fromEmail);
  const toEmail = sanitizeHeaderValue(params.toEmail);
  const fromHeader = params.fromName?.trim()
    ? `${encodeRfc2047Word(params.fromName)} <${fromEmail}>`
    : fromEmail;
  const toHeader = params.toName?.trim()
    ? `${encodeRfc2047Word(params.toName)} <${toEmail}>`
    : toEmail;

  const headers: string[] = [
    `From: ${fromHeader}`,
    `To: ${toHeader}`,
    `Subject: ${encodeRfc2047Word(params.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];

  if (params.replyTo && params.replyTo.trim()) {
    headers.push(`Reply-To: ${sanitizeHeaderValue(params.replyTo)}`);
  }

  const normalizedBody = params.body.replace(/\r?\n/g, '\r\n');
  const rawMessage = `${headers.join('\r\n')}\r\n\r\n${normalizedBody}`;
  return encodeBase64Url(rawMessage);
}

export function computeBatchSlice<T>(
  items: T[],
  startRow1Based: number,
  endRow1Based: number
): { slice: T[]; start: number; end: number } {
  if (items.length === 0) {
    return { slice: [], start: 0, end: 0 };
  }
  const safeStart = Math.max(1, Math.min(Math.floor(startRow1Based) || 1, items.length));
  const safeEnd = Math.max(safeStart, Math.min(Math.floor(endRow1Based) || items.length, items.length));
  return {
    slice: items.slice(safeStart - 1, safeEnd),
    start: safeStart,
    end: safeEnd,
  };
}
