import { MAX_MEMO_LENGTH, MAX_QUANTITY, normalizeMemo, validateLogInput } from './logInput';

const now = new Date('2026-11-30T05:00:00Z');
const ok = { occurredAt: new Date('2026-11-30T04:00:00Z'), quantity: 1, memo: '' };

describe('validateLogInput', () => {
  it('정상 입력은 오류 없음', () => {
    expect(validateLogInput(ok, now)).toEqual([]);
  });
  it('시각이 null이면 timeFormat', () => {
    expect(validateLogInput({ ...ok, occurredAt: null }, now)).toEqual(['timeFormat']);
  });
  it('미래는 future, 지금과 같으면 통과', () => {
    expect(validateLogInput({ ...ok, occurredAt: new Date(now.getTime() + 1) }, now)).toEqual([
      'future',
    ]);
    expect(validateLogInput({ ...ok, occurredAt: now }, now)).toEqual([]);
  });
  it('수량은 1~MAX_QUANTITY 정수', () => {
    expect(MAX_QUANTITY).toBe(20);
    for (const q of [0, 21, 1.5]) {
      expect(validateLogInput({ ...ok, quantity: q }, now)).toEqual(['quantity']);
    }
    expect(validateLogInput({ ...ok, quantity: 20 }, now)).toEqual([]);
  });
  it('메모는 공백 제거 후 200자까지', () => {
    expect(MAX_MEMO_LENGTH).toBe(200);
    expect(validateLogInput({ ...ok, memo: 'a'.repeat(200) }, now)).toEqual([]);
    expect(validateLogInput({ ...ok, memo: ` ${'a'.repeat(200)} ` }, now)).toEqual([]);
    expect(validateLogInput({ ...ok, memo: 'a'.repeat(201) }, now)).toEqual(['memoTooLong']);
  });
});

describe('normalizeMemo', () => {
  it('공백뿐이면 null, 아니면 trim', () => {
    expect(normalizeMemo('  ')).toBeNull();
    expect(normalizeMemo(' 커피 ')).toBe('커피');
  });
});
