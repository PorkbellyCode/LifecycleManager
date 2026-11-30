import { useColorScheme } from 'react-native';

import { palette, type ThemeColors } from './tokens';

/** JS에서 색 값이 필요할 때(탭 바 등) 쓴다. 그 밖에는 className(`bg-bg text-ink`)을 쓴다. */
export function useThemeColors(): ThemeColors {
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}
