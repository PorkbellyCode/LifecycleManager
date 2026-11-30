import { onHabitLogged } from './onHabitLogged';

describe('onHabitLogged', () => {
  it('지금은 아무것도 하지 않고 예외도 던지지 않는다', () => {
    expect(
      onHabitLogged({ habitId: 'h', logId: 'l', occurredAt: new Date('2026-11-30T00:00:00Z') }),
    ).toBeUndefined();
  });
});
