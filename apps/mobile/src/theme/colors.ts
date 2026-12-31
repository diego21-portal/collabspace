export const colors = {
  light: {
    primary: '#4338CA',
    onPrimary: '#FFFFFF',
    brand: '#4F46E5',
    background: '#F5F6FC',
    surface: '#FFFFFF',
    surfaceSecondary: '#F6F7FC',
    text: '#172033',
    textSecondary: '#475569',
    border: '#D9DFEB',
    accent: '#E8E6FC',
    accentText: '#4437A0',
    sidebar: '#151C2E',
    success: '#186140',
    warning: '#754A08',
    error: '#B42318',
  },
  dark: {
    primary: '#B4B5FF',
    onPrimary: '#151C2E',
    brand: '#4F46E5',
    background: '#0B1020',
    surface: '#151C2E',
    surfaceSecondary: '#202A40',
    text: '#F1F5F9',
    textSecondary: '#B9C5D9',
    border: '#35415B',
    accent: '#30305B',
    accentText: '#D4CDFF',
    sidebar: '#151C2E',
    success: '#75D9A4',
    warning: '#F5CB78',
    error: '#FF9494',
  },
} as const;

export type AppTheme = (typeof colors)[keyof typeof colors];
export type ThemeMode = keyof typeof colors;
