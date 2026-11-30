/** 기기의 현재 시간대 (IANA 이름). 알 수 없으면 'UTC'. */
export function systemTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
