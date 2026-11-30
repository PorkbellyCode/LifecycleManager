import { render, screen } from '@testing-library/react-native';
import * as React from 'react';
import type { ReactElement } from 'react';
import * as ReactNative from 'react-native';
import { Text } from 'react-native';

const mockOpenDatabaseSync = jest.fn();
const mockUseMigrations = jest.fn();

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: (...args: unknown[]) => mockOpenDatabaseSync(...args),
}));
jest.mock('drizzle-orm/expo-sqlite', () => ({
  drizzle: (client: unknown) => ({ client }),
}));
jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({
  useMigrations: (...args: unknown[]) => mockUseMigrations(...args),
}));

/** DataProvider는 열린 DB를 모듈에 기억하므로 테스트마다 새로 불러온다 */
function loadDataProvider(): (props: { children: ReactElement }) => ReactElement {
  let DataProvider: (props: { children: ReactElement }) => ReactElement;
  jest.isolateModules(() => {
    // 화면을 그리는 React·React Native는 테스트와 같은 것을 써야 한다
    jest.doMock('react', () => React);
    jest.doMock('react-native', () => ReactNative);
    // isolateModules 안에서 새로 불러오려면 require를 써야 한다
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    DataProvider = require('./DataProvider').DataProvider;
  });
  return DataProvider!;
}

describe('DataProvider', () => {
  beforeEach(() => {
    mockOpenDatabaseSync.mockReset().mockReturnValue({ execSync: jest.fn() });
    mockUseMigrations.mockReset().mockReturnValue({ success: true, error: undefined });
  });

  it('DB를 열고 마이그레이션이 끝나면 화면을 그린다', async () => {
    const DataProvider = loadDataProvider();
    await render(
      <DataProvider>
        <Text>앱 화면</Text>
      </DataProvider>,
    );
    expect(screen.getByText('앱 화면')).toBeOnTheScreen();
  });

  it('마이그레이션이 끝나기 전에는 화면을 그리지 않는다', async () => {
    mockUseMigrations.mockReturnValue({ success: false, error: undefined });
    const DataProvider = loadDataProvider();
    await render(
      <DataProvider>
        <Text>앱 화면</Text>
      </DataProvider>,
    );
    expect(screen.queryByText('앱 화면')).toBeNull();
  });

  it('마이그레이션이 실패하면 안내 화면을 보여 준다', async () => {
    mockUseMigrations.mockReturnValue({ success: false, error: new Error('bad migration') });
    const DataProvider = loadDataProvider();
    await render(
      <DataProvider>
        <Text>앱 화면</Text>
      </DataProvider>,
    );
    expect(screen.getByText('데이터를 열지 못했어요')).toBeOnTheScreen();
    expect(screen.queryByText('앱 화면')).toBeNull();
  });

  it('DB 파일을 열다 실패해도 앱이 죽지 않고 안내 화면을 보여 준다', async () => {
    mockOpenDatabaseSync.mockImplementation(() => {
      throw new Error('SQLITE_CANTOPEN');
    });
    const DataProvider = loadDataProvider();
    await render(
      <DataProvider>
        <Text>앱 화면</Text>
      </DataProvider>,
    );
    expect(screen.getByText('데이터를 열지 못했어요')).toBeOnTheScreen();
    expect(screen.getByText('앱을 완전히 껐다가 다시 열어 보세요.')).toBeOnTheScreen();
    expect(mockUseMigrations).not.toHaveBeenCalled();
  });
});
