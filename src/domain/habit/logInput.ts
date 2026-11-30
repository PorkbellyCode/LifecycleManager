/**
 * 기록 입력 검증. 순수 TS. 현재 시각은 인자로 받는다.
 */

export type LogInputError = 'timeFormat' | 'future' | 'quantity' | 'memoTooLong';

export const MAX_QUANTITY = 20;
export const MAX_MEMO_LENGTH = 200;

export function validateLogInput(
  input: { occurredAt: Date | null; quantity: number; memo: string },
  now: Date,
): LogInputError[] {
  const errors: LogInputError[] = [];
  if (input.occurredAt === null || Number.isNaN(input.occurredAt.getTime())) {
    errors.push('timeFormat');
  } else if (input.occurredAt.getTime() > now.getTime()) {
    errors.push('future');
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > MAX_QUANTITY) {
    errors.push('quantity');
  }
  if (input.memo.trim().length > MAX_MEMO_LENGTH) errors.push('memoTooLong');
  return errors;
}

/** 앞뒤 공백을 지우고, 비면 null. */
export function normalizeMemo(memo: string): string | null {
  const trimmed = memo.trim();
  return trimmed === '' ? null : trimmed;
}
