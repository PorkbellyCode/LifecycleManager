import { clampUsualQuantity, validateScheduleInput } from './profileInput';

describe('validateScheduleInput', () => {
  it('올바른 입력은 오류가 없다', () => {
    expect(validateScheduleInput('07:00', '23:00')).toEqual([]);
    expect(validateScheduleInput('7:00', '02:00')).toEqual([]);
  });

  it('형식이 틀린 칸을 알려 준다', () => {
    expect(validateScheduleInput('25:00', '23:00')).toEqual(['wakeFormat']);
    expect(validateScheduleInput('07:00', '')).toEqual(['sleepFormat']);
    expect(validateScheduleInput('ab', 'cd')).toEqual(['wakeFormat', 'sleepFormat']);
  });

  it('기상과 취침이 같으면 거절한다 (값으로 비교)', () => {
    expect(validateScheduleInput('07:00', '07:00')).toEqual(['same']);
    expect(validateScheduleInput('7:00', '07:00')).toEqual(['same']);
  });
});

describe('clampUsualQuantity', () => {
  it('반올림한 뒤 1~60으로 맞춘다', () => {
    expect(clampUsualQuantity(0)).toBe(1);
    expect(clampUsualQuantity(61)).toBe(60);
    expect(clampUsualQuantity(12.6)).toBe(13);
  });
});
