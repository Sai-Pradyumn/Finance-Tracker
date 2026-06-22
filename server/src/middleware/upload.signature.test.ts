import { describe, it, expect } from 'vitest';
import { matchesSignature } from './upload.middleware';

describe('matchesSignature (upload magic-byte validation)', () => {
  it('accepts a genuine PNG header', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(matchesSignature(png, 'image/png')).toBe(true);
  });

  it('rejects an HTML payload masquerading as PNG', () => {
    const html = Buffer.from('<html><script>alert(1)</script>', 'utf8');
    expect(matchesSignature(html, 'image/png')).toBe(false);
  });

  it('accepts a genuine JPEG header', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    expect(matchesSignature(jpeg, 'image/jpeg')).toBe(true);
  });

  it('accepts a genuine PDF header', () => {
    const pdf = Buffer.from('%PDF-1.7', 'utf8');
    expect(matchesSignature(pdf, 'application/pdf')).toBe(true);
  });

  it('accepts a ZIP-based docx (PK signature)', () => {
    const docx = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    expect(matchesSignature(docx, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe(true);
  });

  it('passes through types that have no enforced signature (e.g. text/plain)', () => {
    expect(matchesSignature(Buffer.from('hello'), 'text/plain')).toBe(true);
  });
});
