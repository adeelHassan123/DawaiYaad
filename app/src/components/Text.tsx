import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { shared, textVariants, urduText, type TextVariant } from '@/theme';

interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

export function Text({ variant = 'body', color = shared.text, align, style, ...rest }: TextProps) {
  return <RNText style={[textVariants[variant], { color, textAlign: align }, style]} {...rest} />;
}

interface UrduTextProps extends RNTextProps {
  size?: number;
  bold?: boolean;
  color?: string;
}

export function UrduText({ size = 18, bold, color = shared.text, style, ...rest }: UrduTextProps) {
  return <RNText style={[urduText(size, bold), { color }, style]} {...rest} />;
}
