import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

type Variant = 'heading' | 'subheading' | 'body' | 'caption';

const variantClass: Record<Variant, string> = {
  heading: 'text-2xl font-bold text-ink',
  subheading: 'text-lg font-semibold text-ink',
  body: 'text-base text-ink',
  caption: 'text-sm text-muted',
};

export type TextProps = RNTextProps & { variant?: Variant; className?: string };

export function Text({ variant = 'body', className = '', ...props }: TextProps) {
  return <RNText className={`${variantClass[variant]} ${className}`} {...props} />;
}
