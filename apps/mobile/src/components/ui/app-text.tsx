import { StyleSheet, Text, type TextProps } from 'react-native';

import { typography, useAppTheme } from '@/theme';

type TextVariant =
  | 'heading'
  | 'title'
  | 'subtitle'
  | 'body'
  | 'caption';

type AppTextProps = TextProps & {
  variant?: TextVariant;
  muted?: boolean;
};

export function AppText({
  variant = 'body',
  muted = false,
  style,
  ...props
}: AppTextProps) {
  const { colors } = useAppTheme();

  return (
    <Text
      {...props}
      style={[
        styles[variant],
        { color: muted ? colors.textSecondary : colors.text },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: typography.heading,
    fontWeight: '800',
    letterSpacing: -1,
  },
  title: {
    fontSize: typography.title,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: typography.subtitle,
    fontWeight: '600',
  },
  body: {
    fontSize: typography.body,
    lineHeight: 24,
  },
  caption: {
    fontSize: typography.caption,
    lineHeight: 18,
  },
});
