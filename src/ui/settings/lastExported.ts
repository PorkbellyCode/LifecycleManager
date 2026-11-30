/** "마지막 내보내기: 11월 30일 14:05" (기기 시간대, 24시간) 또는 "아직 내보낸 적 없어요" */
export function lastExportedCaption(at: Date | null, timeZone: string): string {
  if (!at) return '아직 내보낸 적 없어요';
  const text = at.toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
  return `마지막 내보내기: ${text}`;
}
