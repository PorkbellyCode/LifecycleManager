import { systemClock } from './systemClock';

describe('systemClock', () => {
  it('지금 시각을 Date로 준다', () => {
    const before = new Date().getTime();
    const now = systemClock.now().getTime();
    const after = new Date().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(after);
  });
});
