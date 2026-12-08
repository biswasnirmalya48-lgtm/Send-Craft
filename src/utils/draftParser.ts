export interface ParsedDraftEmail {
  fileName: string;
  format: 'eml' | 'txt' | 'md' | 'html' | 'docx';
  subject: string;
  body: string;
  replyTo: string;
  convertedPlaceholders: number;
}

export const SUPPORTED_DRAFT_EXTENSIONS = [
  '.eml',
  '.txt',
  '.md',
  '.html',
  '.htm',
  '.docx',
] as const;

export const SAMPLE_DRAFT_FILENAME = 'partnership_outreach_draft.eml';

export const SAMPLE_DRAFT_EML = `Subject: Quick idea for [Company] — collaborating this quarter
Reply-To: partnerships@sendcraft.app
Content-Type: text/plain; charset="UTF-8"

Hi [First Name],

I have been following what the team at [Company] has been shipping recently and wanted to share a quick collaboration idea.

We help product and growth teams launch faster personalized outreach campaigns without adding manual workflow overhead. Given [Company]'s recent momentum, I think a brief pilot or joint customer showcase could be a natural fit.

Would you be open to a quick 15-minute call next week to explore if this makes sense for your team?

Best regards,
[Sender Name]
`;

const PLACEHOLDER_MAP: Record<string, string> = {
  'first name': 'first_name',
  'firstname': 'first_name',
  'first_name': 'first_name',
  'recipient first name': 'first_name',
  'name': 'name',
  'full name': 'name',
  'fullname': 'name',
  'full_name': 'name',
  'recipient name': 'name',
  'contact name': 'name',
  'email': 'email',
  'email address': 'email',
  'gmail': 'email',
  'company': 'company',
  'company name': 'company',
  'company_name': 'company',
  'brand': 'company',
  'brand name': 'company',
  'organization': 'company',
  'org': 'company',
  'role': 'role',
  'title': 'role',
  'job title': 'role',
  'faculty': 'name',
  'faculty name': 'name',
  'faculty member': 'name',
  'professor': 'name',
  'professor name': 'name',
  'salutation': 'salutation',
  'rank': 'rank',
  'ranks': 'rank',
  'academic rank': 'rank',
  'designation': 'rank',
  'department': 'department',
  'departments': 'department',
  'dept': 'department',
  'sender': 'sender_name',
  'sender name': 'sender_name',
  'sender_name': 'sender_name',
  'your name': 'sender_name',
  'my name': 'sender_name',
  'reason': 'reason_detail',
  'reason_detail': 'reason_detail',
  'offer': 'reason_detail',
};

export function normalizeCommonPlaceholders(input: string): {
  text: string;
  convertedCount: number;
} {
  let convertedCount = 0;

  // Convert [Company], [First Name], <Company>, or single-brace {company} (not already double-braced {{...}})
  const text = input.replace(
    /(?<!\{)\{\s*([A-Za-z][A-Za-z0-9 _-]{1,30})\s*\}(?!\})|\[\s*([A-Za-z][A-Za-z0-9 _-]{1,30})\s*\]/g,
    (match, singleBraceKey?: string, bracketKey?: string) => {
      const rawKey = (singleBraceKey ?? bracketKey ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
      const mapped = PLACEHOLDER_MAP[rawKey];
      if (!mapped) {
        return match;
      }
      convertedCount++;
      return `{{${mapped}}}`;
    }
  );

  return { text, convertedCount };
}

function decodeBase64Utf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '');
  if (!cleaned) return '';
  try {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(cleaned, 'base64').toString('utf8');
    }
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return base64;
  }
}

function decodeQuotedPrintable(input: string): string {
  // Remove soft line breaks first
  const unfolded = input.replace(/=\r?\n/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < unfolded.length; i++) {
    if (
      unfolded[i] === '=' &&
      i + 2 < unfolded.length &&
      /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))
    ) {
      bytes.push(parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(unfolded.charCodeAt(i) & 0xff);
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
}

function decodeRfc2047Header(value: string): string {
  return value.replace(
    /=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi,
    (match, _charset: string, encoding: string, encodedText: string) => {
      try {
        if (encoding.toUpperCase() === 'B') {
          return decodeBase64Utf8(encodedText);
        }
        return decodeQuotedPrintable(encodedText.replace(/_/g, ' '));
      } catch {
        return match;
      }
    }
  );
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

export function stripHtmlToPlainText(html: string): {
  title: string;
  text: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, ' ').trim() : '';

  const withoutIgnored = html
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '');

  const withBreaks = withoutIgnored
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|tr|section|article|blockquote)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, '');

  const stripped = decodeHtmlEntities(withBreaks.replace(/<[^>]+>/g, ''));
  const normalized = stripped
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, text: normalized };
}

function splitMimeHeaderAndBody(raw: string): {
  headers: Map<string, string>;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, '\n');
  const splitIdx = normalized.indexOf('\n\n');
  if (splitIdx === -1) {
    return { headers: new Map(), body: normalized };
  }

  const headerSection = normalized.slice(0, splitIdx);
  const body = normalized.slice(splitIdx + 2);
  const unfolded = headerSection.replace(/\n[ \t]+/g, ' ');
  const headers = new Map<string, string>();

  for (const line of unfolded.split('\n')) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();
    if (!headers.has(key)) {
      headers.set(key, val);
    }
  }

  return { headers, body };
}

function decodeMimeTransferBody(body: string, encodingHeader: string): string {
  const enc = encodingHeader.trim().toLowerCase();
  if (enc.includes('base64')) {
    return decodeBase64Utf8(body);
  }
  if (enc.includes('quoted-printable')) {
    return decodeQuotedPrintable(body);
  }
  return body;
}

function extractBodyFromMimePart(
  headers: Map<string, string>,
  rawBody: string
): string {
  const contentType = headers.get('content-type') || 'text/plain';
  const transferEncoding = headers.get('content-transfer-encoding') || '';

  if (/^multipart\//i.test(contentType)) {
    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
    const boundary = boundaryMatch?.[1] || boundaryMatch?.[2];
    if (boundary) {
      const escapedBoundary = boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rawParts = rawBody.split(new RegExp(`--${escapedBoundary}(?:--)?`));
      let plainCandidate = '';
      let htmlCandidate = '';

      for (const part of rawParts) {
        const trimmed = part.trim();
        if (!trimmed || trimmed === '--') continue;
        const parsedPart = splitMimeHeaderAndBody(trimmed);
        const partType = (
          parsedPart.headers.get('content-type') || 'text/plain'
        ).toLowerCase();

        if (partType.startsWith('multipart/')) {
          const nested = extractBodyFromMimePart(
            parsedPart.headers,
            parsedPart.body
          );
          if (nested && !plainCandidate) plainCandidate = nested;
        } else if (partType.startsWith('text/plain') && !plainCandidate) {
          plainCandidate = decodeMimeTransferBody(
            parsedPart.body,
            parsedPart.headers.get('content-transfer-encoding') || ''
          ).trim();
        } else if (partType.startsWith('text/html') && !htmlCandidate) {
          const decodedHtml = decodeMimeTransferBody(
            parsedPart.body,
            parsedPart.headers.get('content-transfer-encoding') || ''
          );
          htmlCandidate = stripHtmlToPlainText(decodedHtml).text;
        }
      }

      if (plainCandidate) return plainCandidate;
      if (htmlCandidate) return htmlCandidate;
    }
  }

  const decoded = decodeMimeTransferBody(rawBody, transferEncoding);
  if (/^text\/html/i.test(contentType)) {
    return stripHtmlToPlainText(decoded).text;
  }
  return decoded.trim();
}

function parseLeadingTextHeaders(rawText: string): {
  subject: string;
  replyTo: string;
  body: string;
} {
  const lines = rawText.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').split('\n');
  let subject = '';
  let replyTo = '';
  let idx = 0;
  let foundAnyHeader = false;

  while (idx < lines.length && idx < 10) {
    const line = lines[idx];
    if (line.trim() === '') {
      if (foundAnyHeader) {
        idx++;
      }
      break;
    }
    const headerMatch = line.match(
      /^(Subject|Reply-To|From|To|Date|Cc|Bcc)\s*:\s*(.*)$/i
    );
    if (!headerMatch) {
      break;
    }
    foundAnyHeader = true;
    const key = headerMatch[1].toLowerCase();
    const val = headerMatch[2].trim();
    if (key === 'subject' && !subject) subject = val;
    if (key === 'reply-to' && !replyTo) replyTo = val;
    idx++;
  }

  const body = (foundAnyHeader ? lines.slice(idx) : lines).join('\n').trim();
  return { subject, replyTo, body };
}

function extractEmailAddress(headerVal: string): string {
  const angleMatch = headerVal.match(/<([^>\s]+@[^>\s]+)>/);
  if (angleMatch) return angleMatch[1].trim();
  const bareMatch = headerVal.match(/[^\s,;<>]+@[^\s,;<>]+/);
  return bareMatch ? bareMatch[0].trim() : '';
}

export function detectDraftFormat(
  fileName: string
): 'eml' | 'txt' | 'md' | 'html' | 'docx' {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.eml')) return 'eml';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.md')) return 'md';
  if (lower.endsWith('.docx')) return 'docx';
  return 'txt';
}

export function parseDraftEmailText(
  fileName: string,
  rawText: string
): ParsedDraftEmail {
  const format = detectDraftFormat(fileName);
  const cleanedRaw = rawText.replace(/^\uFEFF/, '');
  let subject = '';
  let replyTo = '';
  let body = '';

  if (format === 'eml') {
    const { headers, body: rawBody } = splitMimeHeaderAndBody(cleanedRaw);
    if (headers.size > 0) {
      subject = decodeRfc2047Header(headers.get('subject') || '').trim();
      replyTo = extractEmailAddress(headers.get('reply-to') || '');
      body = extractBodyFromMimePart(headers, rawBody);
    } else {
      const parsed = parseLeadingTextHeaders(cleanedRaw);
      subject = parsed.subject;
      replyTo = extractEmailAddress(parsed.replyTo);
      body = parsed.body;
    }
  } else if (format === 'html') {
    const stripped = stripHtmlToPlainText(cleanedRaw);
    subject = stripped.title;
    body = stripped.text;
  } else {
    const parsed = parseLeadingTextHeaders(cleanedRaw);
    subject = parsed.subject;
    replyTo = extractEmailAddress(parsed.replyTo);
    body = parsed.body;
  }

  const normalizedSubject = normalizeCommonPlaceholders(subject);
  const normalizedBody = normalizeCommonPlaceholders(body);

  return {
    fileName,
    format,
    subject: normalizedSubject.text.trim(),
    body: normalizedBody.text.trim(),
    replyTo: replyTo.trim(),
    convertedPlaceholders:
      normalizedSubject.convertedCount + normalizedBody.convertedCount,
  };
}
