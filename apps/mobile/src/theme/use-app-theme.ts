import { useColorScheme } from 'react-native';

import { colors } from './colors';

export function useAppTheme() {
  const scheme = useColorScheme();
  const mode = scheme === 'dark' ? 'dark' : 'light';

  return {
    mode,
    colors: colors[mode],
    isDark: mode === 'dark',
  };
}
