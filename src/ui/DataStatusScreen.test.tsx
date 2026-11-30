import { render, screen } from '@testing-library/react-native';

import { DataStatusScreen } from './DataStatusScreen';

describe('DataStatusScreen', () => {
  it('준비 중에는 로딩 표시만 한다', async () => {
    await render(<DataStatusScreen />);
    expect(screen.queryByText('데이터를 열지 못했어요')).toBeNull();
  });

  it('실패하면 쉬운 말로 알려 주고, 원래 오류는 숨긴다', async () => {
    await render(<DataStatusScreen error={new Error('SQLITE_CANTOPEN')} showDetails={false} />);
    expect(screen.getByText('데이터를 열지 못했어요')).toBeOnTheScreen();
    expect(screen.getByText('앱을 완전히 껐다가 다시 열어 보세요.')).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE_CANTOPEN/)).toBeNull();
  });

  it('개발 중에는 원래 오류 메시지도 보여 준다', async () => {
    await render(<DataStatusScreen error={new Error('SQLITE_CANTOPEN')} showDetails />);
    expect(screen.getByText(/SQLITE_CANTOPEN/)).toBeOnTheScreen();
  });

  it('기본값은 __DEV__를 따른다 (테스트는 __DEV__ = true)', async () => {
    await render(<DataStatusScreen error={new Error('SQLITE_CANTOPEN')} />);
    expect(screen.getByText(/SQLITE_CANTOPEN/)).toBeOnTheScreen();
  });
});
