import { systemTimeZone } from './systemTimeZone';

describe('systemTimeZone', () => {
  it('비어 있지 않은 IANA 시간대 이름을 준다', () => {
    expect(systemTimeZone()).toMatch(/^[A-Za-z_]+(\/[A-Za-z_+\-0-9]+)*$/);
  });

  it('시간대를 알 수 없으면 UTC', () => {
    const spy = jest
      .spyOn(Intl, 'DateTimeFormat')
      .mockReturnValue({ resolvedOptions: () => ({ timeZone: undefined }) } as never);
    expect(systemTimeZone()).toBe('UTC');
    spy.mockRestore();
  });
});
