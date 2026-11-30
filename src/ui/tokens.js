// 색·폰트 토큰 초안 (W01). Tailwind 설정과 TS 코드가 같은 값을 쓰도록 한곳에 둔다.
// 키치한 톤: 크림색 바탕 + 형광 핑크 포인트 + 굵은 검정 테두리.
const colors = {
  cream: '#FFF4D6',
  ink: '#1E1B2E',
  muted: '#6B6680',
  pink: '#FF4F9A',
  lime: '#B8F24A',
  sky: '#5CC8FF',
  card: '#FFFFFF',
};

const fontSize = {
  caption: 12,
  body: 15,
  title: 22,
  display: 32,
};

module.exports = { colors, fontSize };
