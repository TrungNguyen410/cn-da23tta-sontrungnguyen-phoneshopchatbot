import { describe, expect, it } from 'vitest';
import { textLength } from './textLength';

describe('textLength', () => {
  it('counts an emoji as one character like the server', () => {
    expect('Rất tốt 👍'.length).toBe(10);
    expect(textLength('Rất tốt 👍')).toBe(9);
    expect(textLength('Ok ❤️❤️')).toBe(5);
    expect(textLength('Máy dùng rất ổn')).toBe(15);
    expect(textLength('')).toBe(0);
  });
});
