import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PlaceholderScreen } from './PlaceholderScreen';

function renderScreen() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <PlaceholderScreen title="Home" subtitle="부제" upcoming={['원탭 기록 버튼']} />
    </SafeAreaProvider>,
  );
}

describe('PlaceholderScreen', () => {
  it('제목과 앞으로 들어올 항목을 보여준다', async () => {
    await renderScreen();

    expect(screen.getByText('Home')).toBeOnTheScreen();
    expect(screen.getByText('원탭 기록 버튼')).toBeOnTheScreen();
  });

  it('이모지 카드(빈 화면 안내)는 없다', async () => {
    await renderScreen();

    expect(screen.queryByText('아직 빈 화면이에요')).toBeNull();
  });

  it('키보드가 떠 있어도 버튼 탭이 먹고, 키보드만큼 내용을 올려 준다', async () => {
    await renderScreen();

    let node = screen.getByText('Home').parent;
    while (node && node.type !== 'RCTScrollView') node = node.parent;

    expect(node).not.toBeNull();
    expect(node?.props.keyboardShouldPersistTaps).toBe('handled');
    expect(node?.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });
});
