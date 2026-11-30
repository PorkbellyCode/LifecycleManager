import { renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { palette } from './tokens';
import { useThemeColors } from './useThemeColors';

describe('useThemeColors', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['dark', palette.dark],
    ['light', palette.light],
    [null, palette.light],
    [undefined, palette.light],
  ] as const)('%s 이면 알맞은 팔레트', async (scheme, expected) => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme as never);
    const { result } = await renderHook(() => useThemeColors());
    expect(result.current).toEqual(expected);
  });
});
