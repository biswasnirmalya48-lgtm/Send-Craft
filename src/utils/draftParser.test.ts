import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCommonPlaceholders,
  parseDraftEmailText,
  SAMPLE_DRAFT_EML,
  SAMPLE_DRAFT_FILENAME,
} from './draftParser';

test('parseDraftEmailText parses standard .eml with headers, reply-to, and placeholder conversion', () => {
  const parsed = parseDraftEmailText(SAMPLE_DRAFT_FILENAME, SAMPLE_DRAFT_EML);
  assert.equal(parsed.format, 'eml');
  assert.equal(parsed.subject, 'Quick idea for {{company}} — collaborating this quarter');
  assert.equal(parsed.replyTo, 'partnerships@sendcraft.app');
  assert.ok(parsed.body.includes('Hi {{first_name}},'));
  assert.ok(parsed.body.includes('team at {{company}}'));
  assert.ok(parsed.body.includes('{{sender_name}}'));
  assert.ok(parsed.convertedPlaceholders >= 4);
});

test('parseDraftEmailText decodes multipart/alternative .eml with quoted-printable and RFC 2047 subject', () => {
  const encodedSubject = Buffer.from('Hello [Company] — Q2', 'utf8').toString('base64');
  const multipartEml = [
    `Subject: =?UTF-8?B?${encodedSubject}?=`,
    'Reply-To: Alex Rivera <alex@studio.io>',
    'Content-Type: multipart/alternative; boundary="boundary123"',
    '',
    '--boundary123',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: quoted-printable',
    '',
    'Hi [First Name],=0A=0AWe loved seeing [Company] grow this year=21',
    '--boundary123',
    'Content-Type: text/html; charset="UTF-8"',
    '',
    '<p>HTML fallback</p>',
    '--boundary123--',
  ].join('\r\n');

  const parsed = parseDraftEmailText('outreach.eml', multipartEml);
  assert.equal(parsed.subject, 'Hello {{company}} — Q2');
  assert.equal(parsed.replyTo, 'alex@studio.io');
  assert.equal(parsed.body, 'Hi {{first_name}},\n\nWe loved seeing {{company}} grow this year!');
});

test('parseDraftEmailText extracts Subject and body from plain .txt and body-only .txt', () => {
  const withSubject = `Subject: Partnership with {company}

Hello [First Name],

Let's talk soon.

Best,
[Your Name]`;

  const parsedWith = parseDraftEmailText('pitch.txt', withSubject);
  assert.equal(parsedWith.subject, 'Partnership with {{company}}');
  assert.ok(parsedWith.body.startsWith('Hello {{first_name}},'));
  assert.ok(parsedWith.body.endsWith('{{sender_name}}'));

  const bodyOnly = 'Hi [First Name],\n\nJust checking in about [Company].';
  const parsedBodyOnly = parseDraftEmailText('note.md', bodyOnly);
  assert.equal(parsedBodyOnly.subject, '');
  assert.equal(parsedBodyOnly.body, 'Hi {{first_name}},\n\nJust checking in about {{company}}.');
});

test('parseDraftEmailText converts .html draft cleanly to plain text and extracts title', () => {
  const html = `<!doctype html>
  <html>
    <head><title>Invite for [Company]</title><style>body{color:red}</style></head>
    <body>
      <p>Hi [First Name],</p>
      <p>We&apos;d love to invite <strong>[Company]</strong> to our summit &amp; workshop.</p>
      <p>Cheers,<br/>[Sender Name]</p>
    </body>
  </html>`;

  const parsed = parseDraftEmailText('invite.html', html);
  assert.equal(parsed.format, 'html');
  assert.equal(parsed.subject, 'Invite for {{company}}');
  assert.ok(parsed.body.includes('Hi {{first_name}},'));
  assert.ok(parsed.body.includes("We'd love to invite {{company}} to our summit & workshop."));
  assert.ok(!parsed.body.includes('color:red'));
});

test('normalizeCommonPlaceholders preserves existing double braces and unknown brackets', () => {
  const res = normalizeCommonPlaceholders(
    'Hi {{first_name}}, check [Section 2] for [Brand Name]!'
  );
  assert.equal(res.text, 'Hi {{first_name}}, check [Section 2] for {{company}}!');
  assert.equal(res.convertedCount, 1);
});
