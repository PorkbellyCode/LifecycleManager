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

  it('Intl이 받아들이지 못하는 시간대면 UTC', () => {
    const real = Intl.DateTimeFormat;
    const spy = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(((
      locale?: string,
      options?: Intl.DateTimeFormatOptions,
    ) => {
      if (options?.timeZone) throw new RangeError('Invalid time zone');
      return new real(locale, options);
    }) as never);
    // 기본 호출은 진짜 포매터를 쓰되 시간대를 'Bogus/Zone'으로 돌려준다
    const resolved = jest.spyOn(real.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Bogus/Zone',
    } as never);
    expect(systemTimeZone()).toBe('UTC');
    resolved.mockRestore();
    spy.mockRestore();
  });
});
