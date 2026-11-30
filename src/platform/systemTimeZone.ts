/** 기기의 현재 시간대 (IANA 이름). 알 수 없거나 Intl이 받아들이지 못하면 'UTC'. */
export function systemTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone) return 'UTC';
    // 이후 계산이 같은 이름으로 포매터를 만들 수 있는지 미리 확인한다
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone;
  } catch {
    return 'UTC';
  }
}
