export const colors = {
  light: {
    primary: '#5144B6',
    onPrimary: '#FFFFFF',
    brand: '#7869EC',
    background: '#F3F5FA',
    surface: '#FFFFFF',
    surfaceSecondary: '#F6F7FC',
    text: '#1A2435',
    textSecondary: '#53617A',
    border: '#DCE2EF',
    accent: '#E8E6FC',
    accentText: '#4437A0',
    sidebar: '#172038',
    success: '#186140',
    warning: '#754A08',
    error: '#B42318',
  },
  dark: {
    primary: '#A99CFF',
    onPrimary: '#172038',
    brand: '#7869EC',
    background: '#101625',
    surface: '#172038',
    surfaceSecondary: '#202B45',
    text: '#F2F4FF',
    textSecondary: '#B7C4DF',
    border: '#303B5A',
    accent: '#30305B',
    accentText: '#D4CDFF',
    sidebar: '#172038',
    success: '#75D9A4',
    warning: '#F5CB78',
    error: '#FF9494',
  },
} as const;

export type AppTheme = (typeof colors)[keyof typeof colors];
export type ThemeMode = keyof typeof colors;
