import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PlaceholderScreen } from './PlaceholderScreen';

describe('PlaceholderScreen', () => {
  it('제목과 앞으로 들어올 항목을 보여준다', async () => {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <PlaceholderScreen title="Home" subtitle="부제" emoji="🏋️" upcoming={['원탭 기록 버튼']} />
      </SafeAreaProvider>,
    );

    expect(screen.getByText('Home')).toBeOnTheScreen();
    expect(screen.getByText('원탭 기록 버튼')).toBeOnTheScreen();
  });
});
