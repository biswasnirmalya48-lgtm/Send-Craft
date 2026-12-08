import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBatchSlice,
  encodeMimeEmail,
  getPurposePreset,
  migrateSavedDraft,
  renderPersonalizedEmail,
} from './templates';
import { ContactRow } from '../types/campaign';

const sampleContact: ContactRow = {
  id: 'row-2-0',
  rowNumber: 2,
  email: 'priya.sharma@gmail.com',
  name: 'Priya Sharma',
  firstName: 'Priya',
  company: 'Kestrel Labs',
  customFields: {
    Company: 'Kestrel Labs',
    'Job Title': 'Operations Lead',
  },
  status: 'valid',
  deliveryStatus: 'pending',
};

test('renderPersonalizedEmail replaces built-in and custom spreadsheet variables', () => {
  const result = renderPersonalizedEmail(
    {
      subject: 'Hi {{first_name}} from {{company}}',
      body: 'Hello {{name}} ({{job_title}}), reaching out about {{reason_detail}}. — {{sender_name}}',
      purposeDetail: 'our Q2 launch',
      senderName: 'Alex Rivera',
    },
    sampleContact
  );

  assert.equal(result.subject, 'Hi Priya from Kestrel Labs');
  assert.equal(
    result.body,
    'Hello Priya Sharma (Operations Lead), reaching out about our Q2 launch. — Alex Rivera'
  );
  assert.deepEqual(result.unresolvedTags, []);
});

test('renderPersonalizedEmail reports unknown merge variables', () => {
  const result = renderPersonalizedEmail(
    {
      subject: 'Hi {{first_name}}',
      body: 'Your code is {{unknown_column}}',
      purposeDetail: 'update',
      senderName: 'Alex',
    },
    sampleContact
  );

  assert.deepEqual(result.unresolvedTags, ['unknown_column']);
  assert.equal(result.body, 'Your code is {{unknown_column}}');
});

test('professor-research preset renders tailored remote-to-in-person research email with Faculty Name, Rank, and Department', () => {
  const preset = getPurposePreset('professor-research');
  assert.equal(preset.label, 'Professor Research Outreach');

  const titledProf: ContactRow = {
    ...sampleContact,
    name: 'Dr. Ananya Sen',
    firstName: 'Dr.',
    email: 'ananya.sen@iitkgp.ac.in',
    company: 'Computer Science and Engineering',
    customFields: {
      Rank: 'Associate Professor',
      Department: 'Computer Science and Engineering',
    },
  };

  const renderedTitled = renderPersonalizedEmail(
    {
      subject: preset.defaultSubject,
      body: preset.defaultBody,
      purposeDetail: 'multimodal LLMs and vision transformers',
      senderName: 'Rohan Das',
      purposeId: 'professor-research',
    },
    titledProf
  );

  assert.deepEqual(renderedTitled.unresolvedTags, []);
  assert.ok(renderedTitled.body.includes('Dear Dr. Ananya Sen,'));
  assert.ok(!renderedTitled.body.includes('Dear Professor Dr.'));
  assert.ok(renderedTitled.body.includes('Associate Professor'));
  assert.ok(renderedTitled.body.includes('Computer Science and Engineering'));
  assert.ok(renderedTitled.subject.includes('IEM Kolkata'));
  assert.ok(renderedTitled.body.includes('IEM Kolkata'));
  assert.ok(!renderedTitled.body.includes('IIM Kolkata'));
  assert.ok(renderedTitled.body.includes('remote'));
  assert.ok(renderedTitled.body.includes('in person'));
  assert.ok(renderedTitled.body.includes('research paper'));
  assert.ok(renderedTitled.body.includes('Rohan Das'));

  const untitledProf: ContactRow = {
    ...sampleContact,
    name: 'Subhajit Chatterjee',
    firstName: 'Subhajit',
    email: 'subhajit.c@isical.ac.in',
    company: 'Machine Intelligence Unit',
    customFields: {
      Rank: 'Assistant Professor',
      Department: 'Machine Intelligence Unit',
    },
  };

  const renderedUntitled = renderPersonalizedEmail(
    {
      subject: preset.defaultSubject,
      body: preset.defaultBody,
      purposeDetail: '',
      senderName: 'Rohan Das',
      purposeId: 'professor-research',
    },
    untitledProf
  );

  assert.deepEqual(renderedUntitled.unresolvedTags, []);
  assert.ok(renderedUntitled.body.includes('Dear Professor Subhajit Chatterjee,'));
  assert.ok(renderedUntitled.body.includes('Assistant Professor in Machine Intelligence Unit'));
  assert.ok(renderedUntitled.body.includes('AI and Machine Learning'));
  assert.ok(!renderedUntitled.subject.includes('IIM'));
  assert.ok(!renderedUntitled.body.includes('IIM'));
});

test('migrateSavedDraft upgrades cached legacy IIM Kolkata professor drafts to the new IEM Kolkata template', () => {
  const preset = getPurposePreset('professor-research');
  const migrated = migrateSavedDraft({
    purposeId: 'professor-research',
    subject:
      'Remote Research & Paper Collaboration Inquiry — B.Tech CSE-AIML (IIM Kolkata)',
    body: 'I am a first-year B.Tech student at IIM Kolkata. I am eager to contribute sincerely—whether through literature review.',
  });

  assert.equal(migrated?.subject, preset.defaultSubject);
  assert.equal(migrated?.body, preset.defaultBody);
  assert.ok(migrated?.subject?.includes('IEM Kolkata'));
  assert.ok(!migrated?.subject?.includes('IIM'));
  assert.ok(!migrated?.body?.includes('IIM'));

  const uploaded = migrateSavedDraft({
    purposeId: 'professor-research',
    uploadedDraftName: 'my-draft.eml',
    subject: 'Custom subject from IIM Kolkata',
    body: 'Custom body from IIM Kolkata',
  });
  assert.equal(uploaded?.subject, 'Custom subject from IEM Kolkata');
  assert.equal(uploaded?.body, 'Custom body from IEM Kolkata');
});

test('encodeMimeEmail produces valid base64url RFC 2822 message without header injection', () => {
  const encoded = encodeMimeEmail({
    fromEmail: 'sender@gmail.com',
    fromName: 'Alex\r\nBcc: evil@example.com',
    toEmail: 'priya.sharma@gmail.com',
    toName: 'Priya Sharma',
    subject: 'Welcome — Priya!',
    body: 'Line 1\nLine 2',
  });

  // Ensure valid base64url characters only
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);

  const decoded = Buffer.from(
    encoded.replace(/-/g, '+').replace(/_/g, '/'),
    'base64'
  ).toString('utf-8');

  assert.ok(decoded.includes('From: Alex Bcc: evil@example.com <sender@gmail.com>'));
  assert.ok(!decoded.includes('\r\nBcc: evil@example.com'));
  assert.ok(decoded.includes('To: Priya Sharma <priya.sharma@gmail.com>'));
  assert.ok(decoded.includes('Subject: =?UTF-8?B?'));
  assert.ok(decoded.includes('Line 1\r\nLine 2'));
});

test('computeBatchSlice safely clamps 1-indexed batch boundaries', () => {
  const items = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(computeBatchSlice(items, 2, 4), {
    slice: ['b', 'c', 'd'],
    start: 2,
    end: 4,
  });
  assert.deepEqual(computeBatchSlice(items, 0, 500), {
    slice: items,
    start: 1,
    end: 5,
  });
  assert.deepEqual(computeBatchSlice([], 1, 10), {
    slice: [],
    start: 0,
    end: 0,
  });
});
