import { SMOKING_TRIGGERS, SMOKING_TYPES, triggerLabel, typeLabel } from './smoking';

describe('SMOKING_TRIGGERS', () => {
  it('키가 정해진 순서대로 8개다', () => {
    expect(SMOKING_TRIGGERS.map((t) => t.key)).toEqual([
      'habit',
      'stress',
      'after_meal',
      'coffee',
      'work',
      'social',
      'craving',
      'other',
    ]);
  });

  it('키가 중복되지 않는다', () => {
    expect(new Set(SMOKING_TRIGGERS.map((t) => t.key)).size).toBe(SMOKING_TRIGGERS.length);
  });
});

describe('triggerLabel', () => {
  it('키를 이름으로 바꾼다', () => {
    expect(triggerLabel('coffee')).toBe('커피');
  });
  it('null은 null', () => {
    expect(triggerLabel(null)).toBeNull();
  });
  it('모르는 키는 키 그대로', () => {
    expect(triggerLabel('mystery')).toBe('mystery');
  });
});

describe('typeLabel', () => {
  it('유형 이름', () => {
    expect(SMOKING_TYPES.map((t) => t.key)).toEqual(['cigarette', 'heated', 'other']);
    expect(typeLabel('cigarette')).toBe('궐련');
    expect(typeLabel('heated')).toBe('가열식');
    expect(typeLabel('other')).toBe('기타');
  });
});
