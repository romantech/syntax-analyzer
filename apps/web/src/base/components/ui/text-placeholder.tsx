import { Icon, Text, type TextProps } from '@chakra-ui/react';
import type { LucideIcon } from 'lucide-react';

interface TextPlaceholderProps extends TextProps {
  text: string;
  startIcon?: LucideIcon;
  endIcon?: LucideIcon;
}

export default function TextPlaceholder({
  text,
  startIcon,
  endIcon,
  ...textProps
}: TextPlaceholderProps) {
  return (
    <Text display="flex" gap={2} alignItems="center" {...textProps}>
      {startIcon && <Icon as={startIcon} aria-hidden />}
      {text}
      {endIcon && <Icon as={endIcon} aria-hidden />}
    </Text>
  );
}
