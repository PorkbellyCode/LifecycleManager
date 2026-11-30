export type HabitLoggedEvent = {
  habitId: string;
  logId: string;
  occurredAt: Date;
};

/**
 * 습관이 한 번 기록될 때마다 불리는 자리.
 * 지금은 아무것도 하지 않는다. 알림 재예약(W07)과 보상 계산(W11)이 여기에 붙는다.
 */
export function onHabitLogged(event: HabitLoggedEvent): void {
  void event;
}
