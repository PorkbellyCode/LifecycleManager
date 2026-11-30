import type { SmokingRecord } from '@/data/records/SmokingRecordRepository';

import { formatClock, formatDayLabel, recordSummary } from './format';

const base: SmokingRecord = {
  id: 'r1',
  occurredAt: new Date('2026-11-30T05:05:00Z'),
  recordedAt: new Date('2026-11-30T05:05:00Z'),
  timeZone: 'Asia/Seoul',
  quantity: 1,
  type: 'cigarette',
  trigger: null,
  memo: null,
};

describe('formatDayLabel', () => {
  it('월 일 요일', () => {
    expect(formatDayLabel({ year: 2026, month: 11, day: 30 })).toBe('11월 30일 월요일');
  });
});

describe('formatClock', () => {
  it('기록 시간대의 시각', () => {
    expect(formatClock(base.occurredAt, 'Asia/Seoul')).toBe('오후 2:05');
  });
});

describe('recordSummary', () => {
  it('궐련이 아니면 유형만 보인다', () => {
    expect(recordSummary({ ...base, type: 'heated' })).toBe('가열식');
  });
  it('트리거와 메모 첫 줄', () => {
    expect(recordSummary({ ...base, trigger: 'coffee', memo: '첫줄\n둘째줄' })).toBe('커피 · 첫줄');
  });
  it('아무것도 없으면 빈 문자열', () => {
    expect(recordSummary(base)).toBe('');
  });
});
