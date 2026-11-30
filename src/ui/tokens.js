// 미리알림 스타일: 흑백 + 강조 2색(주황=누를 수 있는 것, 보라=잘 되고 있는 것). 이름은 역할로.
// Tailwind 설정과 TS 코드가 같은 값을 쓰도록 한곳에 둔다.
const palette = {
  light: {
    bg: '#FFFFFF',
    ink: '#000000',
    muted: '#8A8A8E',
    line: '#E3E3E6',
    fill: '#F2F2F4',
    primary: '#FF6A00',
    success: '#5E5CE6',
    danger: '#FF3B30',
    onPrimary: '#FFFFFF',
  },
  dark: {
    bg: '#000000',
    ink: '#FFFFFF',
    muted: '#8D8D93',
    line: '#2C2C2E',
    fill: '#1C1C1E',
    primary: '#FF6A00',
    success: '#5E5CE6',
    danger: '#FF453A',
    onPrimary: '#FFFFFF',
  },
};

const fontSize = {
  caption: 13,
  body: 17,
  title: 22,
  largeTitle: 34,
  display: 56,
};

module.exports = { palette, fontSize };
