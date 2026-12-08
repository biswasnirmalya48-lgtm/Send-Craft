import mammoth from 'mammoth';
import {
  ParsedDraftEmail,
  parseDraftEmailText,
  SAMPLE_DRAFT_EML,
  SAMPLE_DRAFT_FILENAME,
  SUPPORTED_DRAFT_EXTENSIONS,
} from '../utils/draftParser';

const MAX_DRAFT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function parseDraftEmailFile(
  file: File
): Promise<ParsedDraftEmail> {
  const lowerName = file.name.toLowerCase();
  const isSupported = SUPPORTED_DRAFT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  if (!isSupported) {
    throw new Error(
      `Unsupported draft format. Please upload a ${SUPPORTED_DRAFT_EXTENSIONS.join(', ')} file.`
    );
  }

  if (file.size > MAX_DRAFT_FILE_BYTES) {
    throw new Error('Draft email file is too large (maximum 5 MB).');
  }

  let rawText = '';
  if (lowerName.endsWith('.docx')) {
    const arrayBuffer = await file.arrayBuffer();
    const extracted = await mammoth.extractRawText({ arrayBuffer });
    rawText = extracted.value || '';
  } else {
    rawText = await file.text();
  }

  if (!rawText.trim()) {
    throw new Error('The uploaded draft file appears to be empty.');
  }

  const parsed = parseDraftEmailText(file.name, rawText);
  if (!parsed.subject && !parsed.body) {
    throw new Error('Could not extract a subject or email body from this file.');
  }

  return parsed;
}

export function downloadSampleDraftEml(): void {
  const blob = new Blob([SAMPLE_DRAFT_EML], {
    type: 'message/rfc822;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = SAMPLE_DRAFT_FILENAME;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
