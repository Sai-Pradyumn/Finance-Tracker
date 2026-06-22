import { describe, it, expect } from 'vitest';
import { escapeRegex } from './regex.utils';

describe('escapeRegex', () => {
  it('escapes all regex metacharacters', () => {
    expect(escapeRegex('a.b*c+d?')).toBe('a\\.b\\*c\\+d\\?');
    expect(escapeRegex('(x)[y]{z}')).toBe('\\(x\\)\\[y\\]\\{z\\}');
    expect(escapeRegex('^start$end|or')).toBe('\\^start\\$end\\|or');
    expect(escapeRegex('back\\slash')).toBe('back\\\\slash');
  });

  it('leaves plain text untouched', () => {
    expect(escapeRegex('coffee shop 42')).toBe('coffee shop 42');
  });

  it('neutralises a catastrophic-backtracking ReDoS payload', () => {
    const payload = '(a+)+$';
    const escaped = escapeRegex(payload);
    // The escaped string, used literally, must only match the literal text.
    const re = new RegExp(escaped, 'i');
    expect(re.test('(a+)+$')).toBe(true);
    expect(re.test('aaaaaaaaaaaaaaaaaaaa')).toBe(false);
  });
});
