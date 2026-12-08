import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectColumns,
  extractFacultyFields,
  extractFirstName,
  formatFacultySalutation,
  isFacultyHeaderSet,
  isValidEmail,
  parseCsvText,
  processSheetRows,
} from './contacts';
import { MAX_CONTACTS } from '../types/campaign';

test('isValidEmail validates normal and rejects malformed addresses', () => {
  assert.equal(isValidEmail('alex@gmail.com'), true);
  assert.equal(isValidEmail('  alex.smith+tag@company.co.uk  '), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('missing@domain'), false);
  assert.equal(isValidEmail(''), false);
});

test('detectColumns prioritizes Gmail/Email, Name, and Company/Brand columns automatically', () => {
  const mapping = detectColumns(['Company', 'Full Name', 'Gmail', 'Role']);
  assert.equal(mapping.emailCol, 'Gmail');
  assert.equal(mapping.nameCol, 'Full Name');
  assert.equal(mapping.companyCol, 'Company');
  assert.deepEqual(mapping.customCols, ['Role']);
});

test('detectColumns maps Faculty Name, Email, Rank, and Department sheets cleanly', () => {
  const headers = ['Faculty Name', 'Email', 'Rank', 'Department'];
  const mapping = detectColumns(headers);
  assert.equal(mapping.nameCol, 'Faculty Name');
  assert.equal(mapping.emailCol, 'Email');
  assert.equal(mapping.companyCol, 'Department');
  assert.deepEqual(mapping.customCols, ['Rank']);
  assert.equal(isFacultyHeaderSet(headers), true);

  const { contacts } = processSheetRows(
    [
      {
        'Faculty Name': 'Dr. Ananya Sen',
        Email: 'ananya.sen@iitkgp.ac.in',
        Rank: 'Associate Professor',
        Department: 'Computer Science and Engineering',
      },
    ],
    mapping
  );
  const faculty = extractFacultyFields(contacts[0]);
  assert.equal(faculty.rank, 'Associate Professor');
  assert.equal(faculty.department, 'Computer Science and Engineering');
  assert.equal(faculty.salutation, 'Dr. Ananya Sen');
  assert.equal(formatFacultySalutation('Subhajit Chatterjee'), 'Professor Subhajit Chatterjee');
  assert.equal(formatFacultySalutation('Prof. Rajesh Kulkarni'), 'Prof. Rajesh Kulkarni');
});

test('extractFirstName derives first name or falls back cleanly to email prefix', () => {
  assert.equal(extractFirstName('Priya Sharma', 'priya@gmail.com'), 'Priya');
  assert.equal(extractFirstName('', 'marcus.vance@gmail.com'), 'Marcus');
  assert.equal(extractFirstName('', 'a@gmail.com'), 'there');
});

test('processSheetRows deduplicates emails, flags invalid rows, and preserves company & custom fields', () => {
  const raw = [
    { Name: 'Alice Reed', Gmail: 'alice@gmail.com', Company: 'Acme' },
    { Name: 'Alice Dup', Gmail: 'ALICE@gmail.com', Company: 'Acme' },
    { Name: 'Bad Row', Gmail: 'invalid@@', Company: 'Oops' },
    { Name: 'Bob Lee', Gmail: 'bob@gmail.com', Company: 'Beacon' },
  ];
  const mapping = detectColumns(['Name', 'Gmail', 'Company']);
  const { contacts, summary } = processSheetRows(raw, mapping);

  assert.equal(summary.validCount, 2);
  assert.equal(summary.duplicateCount, 1);
  assert.equal(summary.invalidCount, 1);
  assert.equal(summary.truncatedCount, 0);
  assert.equal(contacts[0].company, 'Acme');
  assert.equal(contacts[0].customFields.Company, 'Acme');
  assert.equal(contacts[1].status, 'duplicate');
  assert.equal(contacts[2].status, 'invalid');
});

test('processSheetRows enforces max contacts limit (50,000 cap)', () => {
  assert.equal(MAX_CONTACTS, 50_000);
  const raw = Array.from({ length: 15 }, (_, i) => ({
    Name: `User ${i + 1}`,
    Email: `user${i + 1}@gmail.com`,
  }));
  const mapping = { emailCol: 'Email', nameCol: 'Name', companyCol: '', customCols: [] };
  const { summary } = processSheetRows(raw, mapping, 10);

  assert.equal(summary.validCount, 10);
  assert.equal(summary.truncatedCount, 5);
});

test('parseCsvText handles quoted commas and headerless contact pastes', () => {
  const withHeader = 'Name,Gmail,Company\n"Doe, Jane",jane@gmail.com,"North, Inc."\n';
  const parsed = parseCsvText(withHeader);
  assert.deepEqual(parsed.headers, ['Name', 'Gmail', 'Company']);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].Name, 'Doe, Jane');
  assert.equal(parsed.rows[0].Company, 'North, Inc.');

  const headerless = 'Sam Carter, sam@gmail.com\nMaya Lin, maya@gmail.com';
  const parsedHeaderless = parseCsvText(headerless);
  assert.equal(parsedHeaderless.rows.length, 2);
  assert.equal(parsedHeaderless.rows[0].Email, 'sam@gmail.com');
  assert.equal(parsedHeaderless.rows[0].Name, 'Sam Carter');
});
