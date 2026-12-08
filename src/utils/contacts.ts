import {
  ColumnMapping,
  ContactImportSummary,
  ContactRow,
  MAX_CONTACTS,
} from '../types/campaign';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const GENERIC_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'zoho.com',
  'yandex.com',
  'gmx.com',
  'mail.com',
]);

export function inferCompanyTarget(params: {
  explicitCompany?: string;
  email: string;
  customFields?: Record<string, string>;
}): string {
  const direct = (params.explicitCompany ?? '').trim();
  if (direct.length > 0) return direct;

  if (params.customFields) {
    for (const [key, value] of Object.entries(params.customFields)) {
      if (
        /department|dept|university|institution|company|brand|org|organization|business|website|domain|firm|agency|studio/i.test(
          key
        ) &&
        value.trim().length > 0
      ) {
        return value.trim();
      }
    }
  }

  const domain = (params.email.trim().split('@')[1] ?? '').toLowerCase();
  if (domain && !GENERIC_EMAIL_DOMAINS.has(domain)) {
    return domain;
  }

  return '';
}

export function isValidEmail(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 254) return false;
  return EMAIL_REGEX.test(cleaned);
}

export function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function extractFirstName(fullName: string, email: string): string {
  const trimmed = fullName.trim();
  if (trimmed.length > 0) {
    const parts = trimmed.split(/\s+/);
    if (parts[0]) return parts[0];
  }
  const localPart = email.trim().split('@')[0] ?? '';
  const cleanedLocal = localPart.split(/[._+-]/)[0] ?? '';
  if (cleanedLocal.length > 1) {
    return cleanedLocal.charAt(0).toUpperCase() + cleanedLocal.slice(1).toLowerCase();
  }
  return 'there';
}

export function detectColumns(headers: string[]): ColumnMapping {
  const cleanHeaders = headers.filter((h) => h.trim().length > 0);
  if (cleanHeaders.length === 0) {
    return { emailCol: '', nameCol: '', companyCol: '', customCols: [] };
  }

  const emailPriorities = [
    /^gmail$/i,
    /^email$/i,
    /^e-?mail(\s*address)?$/i,
    /gmail/i,
    /email/i,
    /mail/i,
  ];

  let emailCol = '';
  for (const pattern of emailPriorities) {
    const match = cleanHeaders.find((h) => pattern.test(h.trim()));
    if (match) {
      emailCol = match;
      break;
    }
  }

  const namePriorities = [
    /^faculty\s*member(\s*name)?$/i,
    /^faculty(\s*name)?$/i,
    /^professor(\s*name)?$/i,
    /^full\s*name$/i,
    /^name$/i,
    /^contact\s*name$/i,
    /^recipient(\s*name)?$/i,
    /^first\s*name$/i,
    /professor|faculty|instructor|name/i,
  ];

  let nameCol = '';
  for (const pattern of namePriorities) {
    const match = cleanHeaders.find((h) => h !== emailCol && pattern.test(h.trim()));
    if (match) {
      nameCol = match;
      break;
    }
  }

  const companyPriorities = [
    /^department(\s*name)?$/i,
    /^dept\.?$/i,
    /^university$/i,
    /^institution$/i,
    /^institute$/i,
    /^college$/i,
    /^school$/i,
    /^lab$/i,
    /^affiliation$/i,
    /^company(\s*name)?$/i,
    /^brand(\s*name)?$/i,
    /^organization$/i,
    /^business$/i,
    /^website$/i,
    /department|dept|university|institution|institute|college|school|lab|affiliation|company|brand|org|business|agency|studio/i,
  ];

  let companyCol = '';
  for (const pattern of companyPriorities) {
    const match = cleanHeaders.find(
      (h) => h !== emailCol && h !== nameCol && pattern.test(h.trim())
    );
    if (match) {
      companyCol = match;
      break;
    }
  }

  if (!emailCol) {
    emailCol = cleanHeaders[0];
  }
  if (!nameCol) {
    nameCol = cleanHeaders.find((h) => h !== emailCol && h !== companyCol) ?? '';
  }

  const customCols = cleanHeaders.filter(
    (h) => h !== emailCol && h !== nameCol && h !== companyCol
  );
  return { emailCol, nameCol, companyCol, customCols };
}

export function isFacultyHeaderSet(headers: string[]): boolean {
  return headers.some((h) =>
    /\b(faculty|professor|ranks?|designation|departments?|dept)\b/i.test(h.trim())
  );
}

export function formatFacultySalutation(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'Professor';
  if (/^(prof\.?|professor|dr\.?)\s+/i.test(cleaned)) {
    return cleaned;
  }
  return `Professor ${cleaned}`;
}

export function extractFacultyFields(contact: {
  name: string;
  company: string;
  customFields: Record<string, string>;
}): { rank: string; department: string; salutation: string } {
  let rank = '';
  let department = '';

  for (const [key, value] of Object.entries(contact.customFields)) {
    const trimmedKey = key.trim();
    const trimmedVal = value.trim();
    if (!trimmedVal) continue;

    if (
      !rank &&
      /^(academic\s*)?ranks?$|^designation$|^academic\s*title$|^title$|^position$|^role$/i.test(
        trimmedKey
      )
    ) {
      rank = trimmedVal;
    }

    if (
      !department &&
      /^dept\.?$|^departments?(\s*name)?$|^school$|^division$/i.test(trimmedKey)
    ) {
      department = trimmedVal;
    }
  }

  if (!department && contact.company.trim() && !contact.company.includes('.')) {
    department = contact.company.trim();
  }

  return {
    rank,
    department,
    salutation: formatFacultySalutation(contact.name),
  };
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
  return String(val).trim();
}

export function processSheetRows(
  rawRows: Record<string, unknown>[],
  mapping: ColumnMapping,
  maxContacts: number = MAX_CONTACTS
): { contacts: ContactRow[]; summary: ContactImportSummary } {
  const contacts: ContactRow[] = [];
  const seenEmails = new Set<string>();

  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;
  let truncatedCount = 0;

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    const rowNumber = i + 2; // Excel row 1 is header
    const emailRaw = mapping.emailCol ? cellToString(row[mapping.emailCol]) : '';
    const nameRaw = mapping.nameCol ? cellToString(row[mapping.nameCol]) : '';
    const companyRaw = mapping.companyCol
      ? cellToString(row[mapping.companyCol])
      : '';

    // Skip completely empty rows
    const hasAnyValue =
      emailRaw.length > 0 ||
      nameRaw.length > 0 ||
      companyRaw.length > 0 ||
      mapping.customCols.some((c) => cellToString(row[c]).length > 0);
    if (!hasAnyValue) continue;

    const customFields: Record<string, string> = {};
    if (mapping.companyCol && companyRaw) {
      customFields[mapping.companyCol] = companyRaw;
    }
    for (const col of mapping.customCols) {
      customFields[col] = cellToString(row[col]);
    }

    const resolvedCompany = inferCompanyTarget({
      explicitCompany: companyRaw,
      email: emailRaw,
      customFields,
    });

    const normalizedEmail = emailRaw.toLowerCase();

    if (!isValidEmail(emailRaw)) {
      invalidCount++;
      contacts.push({
        id: `row-${rowNumber}-${i}`,
        rowNumber,
        email: emailRaw,
        name: nameRaw || 'Unnamed Contact',
        firstName: extractFirstName(nameRaw, emailRaw),
        company: resolvedCompany,
        customFields,
        status: 'invalid',
        validationNote: emailRaw ? 'Invalid email format' : 'Missing email address',
        deliveryStatus: 'skipped',
      });
      continue;
    }

    if (seenEmails.has(normalizedEmail)) {
      duplicateCount++;
      contacts.push({
        id: `row-${rowNumber}-${i}`,
        rowNumber,
        email: emailRaw,
        name: nameRaw || extractFirstName('', emailRaw),
        firstName: extractFirstName(nameRaw, emailRaw),
        company: resolvedCompany,
        customFields,
        status: 'duplicate',
        validationNote: 'Duplicate email address',
        deliveryStatus: 'skipped',
      });
      continue;
    }

    if (validCount >= maxContacts) {
      truncatedCount++;
      continue;
    }

    seenEmails.add(normalizedEmail);
    validCount++;
    const resolvedName = nameRaw || extractFirstName('', emailRaw);

    contacts.push({
      id: `row-${rowNumber}-${i}`,
      rowNumber,
      email: emailRaw,
      name: resolvedName,
      firstName: extractFirstName(nameRaw, emailRaw),
      company: resolvedCompany,
      customFields,
      status: 'valid',
      deliveryStatus: 'pending',
    });
  }

  return {
    contacts,
    summary: {
      totalRawRows: rawRows.length,
      validCount,
      invalidCount,
      duplicateCount,
      truncatedCount,
    },
  };
}

export function parseCsvText(text: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const input = text.replace(/^\uFEFF/, '').trim();
  if (!input) return { headers: [], rows: [] };

  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',' || ch === '\t') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      matrix.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      matrix.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    matrix.push(currentRow);
  }

  if (matrix.length === 0) return { headers: [], rows: [] };

  const firstRow = matrix[0];
  const hasEmailInFirstRow = firstRow.some((cell) => isValidEmail(cell));
  const looksLikeHeader =
    !hasEmailInFirstRow && firstRow.some((cell) => /[a-zA-Z]/.test(cell));

  let headers: string[];
  let dataStartIndex: number;

  if (looksLikeHeader) {
    headers = firstRow.map((h, idx) => h || `Column ${idx + 1}`);
    dataStartIndex = 1;
  } else {
    // Support headerless "Name, email@gmail.com" pastes cleanly
    const emailIdx = firstRow.findIndex((cell) => isValidEmail(cell));
    headers = firstRow.map((_, idx) =>
      idx === emailIdx ? 'Email' : idx === 0 && emailIdx !== 0 ? 'Name' : `Column ${idx + 1}`
    );
    dataStartIndex = 0;
  }

  const rows: Record<string, string>[] = [];
  for (let r = dataStartIndex; r < matrix.length; r++) {
    const line = matrix[r];
    if (line.every((c) => c.trim() === '')) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = line[c] ?? '';
    }
    rows.push(obj);
  }

  return { headers, rows };
}

export const SAMPLE_SHEET_HEADERS = ['Name', 'Gmail', 'Company', 'Role'];

export const SAMPLE_SHEET_ROWS: Record<string, string>[] = [
  { Name: 'Priya Sharma', Gmail: 'priya.sharma@gmail.com', Company: 'Stripe', Role: 'Operations Lead' },
  { Name: 'Marcus Vance', Gmail: 'marcus.vance@gmail.com', Company: 'Notion', Role: 'Product Director' },
  { Name: 'Elena Rostova', Gmail: 'elena.rostova@gmail.com', Company: 'Figma', Role: 'Partnerships' },
  { Name: 'David Okafor', Gmail: 'david.okafor@gmail.com', Company: 'Shopify', Role: 'Growth Lead' },
  { Name: 'Hannah Lindqvist', Gmail: 'hannah.lindqvist@gmail.com', Company: 'Linear', Role: 'Design Lead' },
  { Name: 'Kenji Takahashi', Gmail: 'kenji.takahashi@gmail.com', Company: 'Vercel', Role: 'Engineering Manager' },
  { Name: 'Sofia Alvarez', Gmail: 'sofia.alvarez@gmail.com', Company: 'Canva', Role: 'Brand Marketing' },
  { Name: 'Liam Gallagher', Gmail: 'liam.gallagher.ops@gmail.com', Company: 'Airbnb', Role: 'Partner Success' },
  { Name: 'Amara Mensah', Gmail: 'amara.mensah@gmail.com', Company: 'Patagonia', Role: 'Digital Commerce' },
  { Name: 'Noah Chen', Gmail: 'noah.chen.dev@gmail.com', Company: 'Loom', Role: 'Product Lead' },
  { Name: 'Priya Sharma', Gmail: 'priya.sharma@gmail.com', Company: 'Stripe', Role: 'Duplicate Row' },
  { Name: 'Jordan Invalid', Gmail: 'not-a-valid-email', Company: 'Test Corp', Role: 'QA' },
];

export const FACULTY_SAMPLE_HEADERS = ['Faculty Name', 'Email', 'Rank', 'Department'];

export const FACULTY_SAMPLE_ROWS: Record<string, string>[] = [
  {
    'Faculty Name': 'Dr. Ananya Sen',
    Email: 'ananya.sen@iitkgp.ac.in',
    Rank: 'Associate Professor',
    Department: 'Computer Science and Engineering',
  },
  {
    'Faculty Name': 'Prof. Rajesh Kulkarni',
    Email: 'rkulkarni@iisc.ac.in',
    Rank: 'Professor',
    Department: 'Computational and Data Sciences',
  },
  {
    'Faculty Name': 'Subhajit Chatterjee',
    Email: 'subhajit.c@isical.ac.in',
    Rank: 'Assistant Professor',
    Department: 'Machine Intelligence Unit',
  },
  {
    'Faculty Name': 'Dr. Meera Krishnan',
    Email: 'meera.krishnan@iitm.ac.in',
    Rank: 'Assistant Professor',
    Department: 'Data Science and Artificial Intelligence',
  },
  {
    'Faculty Name': 'Prof. Siddharth Banerjee',
    Email: 'sbanerjee@iitb.ac.in',
    Rank: 'Professor',
    Department: 'Computer Science and Engineering',
  },
  {
    'Faculty Name': 'Dr. Kavita Deshmukh',
    Email: 'k.deshmukh@iiit.ac.in',
    Rank: 'Associate Professor',
    Department: 'Machine Learning Lab',
  },
];
