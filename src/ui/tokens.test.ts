import { fontSize, palette } from './tokens';

const ROLES = ['bg', 'danger', 'fill', 'ink', 'line', 'muted', 'onPrimary', 'primary', 'success'];

describe('디자인 토큰', () => {
  it('라이트·다크가 같은 9개 역할 이름을 가진다', () => {
    expect(Object.keys(palette.light).sort()).toEqual(ROLES);
    expect(Object.keys(palette.dark).sort()).toEqual(ROLES);
  });

  it('spec 값이 고정되어 있다', () => {
    expect(palette.light.bg).toBe('#FFFFFF');
    expect(palette.dark.bg).toBe('#000000');
    expect(palette.light.ink).toBe('#000000');
    expect(palette.light.primary).toBe('#FF6A00');
    expect(palette.light.success).toBe('#5E5CE6');
    expect(palette.dark.danger).toBe('#FF453A');
  });

  it('글자 크기 체계', () => {
    expect(fontSize).toEqual({ caption: 13, body: 17, title: 22, largeTitle: 34, display: 56 });
  });

  it('옛 이름 cream, pink 는 없다', () => {
    for (const p of [palette.light, palette.dark]) {
      expect(p).not.toHaveProperty('cream');
      expect(p).not.toHaveProperty('pink');
    }
  });
});
