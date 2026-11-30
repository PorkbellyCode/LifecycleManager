import {
  backupFileName,
  parseBackup,
  serializeBackup,
  summarizeBackup,
  type BackupFile,
} from './backupFormat';

const T = '2026-11-30T05:05:00.000Z';
const SMOKING = '00000000-0000-7000-8000-000000000001';

function validBackup(): BackupFile {
  return {
    format: 'lifecycle-manager-backup',
    schemaVersion: 1,
    exportedAt: T,
    tables: {
      appSettings: [
        { id: 's1', createdAt: T, updatedAt: T, key: 'devMemo', value: '"hi"' },
        {
          id: 's2',
          createdAt: T,
          updatedAt: T,
          key: 'daySchedule',
          value: '{"wake":"07:00","sleep":"23:00"}',
        },
      ],
      habit: [
        {
          id: SMOKING,
          createdAt: T,
          updatedAt: T,
          key: 'smoking',
          unit: 'count',
          direction: 'decrease',
        },
      ],
      habitLog: [
        {
          id: 'l1',
          createdAt: T,
          updatedAt: T,
          habitId: SMOKING,
          occurredAt: T,
          recordedAt: T,
          tz: 'Asia/Seoul',
          quantity: 1,
          trigger: null,
          memo: null,
          deletedAt: null,
        },
        {
          id: 'l2',
          createdAt: T,
          updatedAt: T,
          habitId: SMOKING,
          occurredAt: T,
          recordedAt: T,
          tz: 'Asia/Seoul',
          quantity: 2,
          trigger: '커피',
          memo: '메모',
          deletedAt: T,
        },
      ],
      smokingLogDetail: [
        { logId: 'l1', type: 'cigarette' },
        { logId: 'l2', type: 'heated' },
      ],
      habitLogRevision: [
        {
          id: 'r1',
          createdAt: T,
          updatedAt: T,
          logId: 'l1',
          snapshot: JSON.stringify({
            occurredAt: T,
            tz: 'Asia/Seoul',
            quantity: 1,
            trigger: null,
            memo: null,
            detail: { type: 'cigarette' },
          }),
        },
      ],
    },
  };
}

/** 고친 사본을 텍스트로 */
function mutated(fn: (b: any) => void): string {
  const b = JSON.parse(serializeBackup(validBackup()));
  fn(b);
  return JSON.stringify(b);
}

describe('parseBackup', () => {
  it('올바른 파일을 읽는다', () => {
    const b = validBackup();
    const result = parseBackup(serializeBackup(b));
    expect(result).toEqual({ ok: true, backup: b });
  });

  it('JSON이 아니면 notJson', () => {
    for (const text of ['{', ''])
      expect(parseBackup(text)).toEqual({ ok: false, reason: 'notJson' });
  });

  it('이 앱의 파일이 아니면 notBackup', () => {
    for (const text of ['[]', 'null', '{"format":"other"}', '42'])
      expect(parseBackup(text)).toEqual({ ok: false, reason: 'notBackup' });
  });

  it('더 새 버전이면 newerVersion', () => {
    expect(parseBackup(mutated((b) => (b.schemaVersion = 2)))).toEqual({
      ok: false,
      reason: 'newerVersion',
    });
  });

  it('버전이 이상하면 invalid', () => {
    expect(parseBackup(mutated((b) => (b.schemaVersion = 0)))).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(parseBackup(mutated((b) => (b.schemaVersion = '1')))).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });

  const invalidCases: [string, (b: any) => void][] = [
    ['밀리초 없는 시각', (b) => (b.tables.habitLog[0].occurredAt = '2026-11-30T10:00:00Z')],
    ['수량 0', (b) => (b.tables.habitLog[0].quantity = 0)],
    ['수량 소수', (b) => (b.tables.habitLog[0].quantity = 1.5)],
    ['상세 빠짐', (b) => b.tables.smokingLogDetail.pop()],
    ['없는 log를 가리키는 상세', (b) => (b.tables.smokingLogDetail[0].logId = 'nope')],
    ['없는 log를 가리키는 이력', (b) => (b.tables.habitLogRevision[0].logId = 'nope')],
    ['기록 id 중복', (b) => (b.tables.habitLog[1].id = 'l1')],
    ['설정 값이 JSON 아님', (b) => (b.tables.appSettings[0].value = '{')],
    ['이력 snapshot이 JSON 아님', (b) => (b.tables.habitLogRevision[0].snapshot = '{')],
    ['이력 snapshot이 null', (b) => (b.tables.habitLogRevision[0].snapshot = 'null')],
    ['이력 snapshot이 빈 객체', (b) => (b.tables.habitLogRevision[0].snapshot = '{}')],
    [
      '이력 snapshot에 detail 없음',
      (b) => {
        const s = JSON.parse(b.tables.habitLogRevision[0].snapshot);
        delete s.detail;
        b.tables.habitLogRevision[0].snapshot = JSON.stringify(s);
      },
    ],
    ['불가능한 날짜', (b) => (b.tables.habitLog[0].occurredAt = '2026-13-45T99:99:99.000Z')],
    ['설정 키 중복', (b) => (b.tables.appSettings[1].key = 'devMemo')],
    ['smoking 습관 행 없음', (b) => (b.tables.habit = [])],
    ['상세 type이 모름', (b) => (b.tables.smokingLogDetail[0].type = 'pipe')],
    ['표 빠짐', (b) => delete b.tables.habitLog],
    ['모르는 시간대', (b) => (b.tables.habitLog[0].tz = 'Not/AZone')],
    [
      '이력 snapshot의 모르는 시간대',
      (b) => {
        const s = JSON.parse(b.tables.habitLogRevision[0].snapshot);
        s.tz = 'Not/AZone';
        b.tables.habitLogRevision[0].snapshot = JSON.stringify(s);
      },
    ],
    ['없는 habit을 가리키는 기록', (b) => (b.tables.habitLog[0].habitId = 'nope')],
  ];
  it.each(invalidCases)('invalid: %s', (_name, fn) => {
    expect(parseBackup(mutated(fn))).toEqual({ ok: false, reason: 'invalid' });
  });

  it('모르는 필드는 버린다', () => {
    const r = parseBackup(mutated((b) => (b.tables.habitLog[0].extra = 1)));
    expect(r.ok).toBe(true);
    if (r.ok) expect('extra' in r.backup.tables.habitLog[0]!).toBe(false);
  });
});

describe('summarizeBackup', () => {
  it('지우지 않은 기록 수와 내보낸 시각', () => {
    const s = summarizeBackup(validBackup());
    expect(s.recordCount).toBe(1);
    expect(s.exportedAt).toEqual(new Date(T));
  });
});

describe('backupFileName', () => {
  it('기기 현지 시각으로 이름을 만든다', () => {
    expect(backupFileName(new Date(T), 'Asia/Seoul')).toBe('lifecycle-backup-20261130-1405.json');
  });
});
