import { Box, type BoxProps, HStack, Text, VisuallyHidden, VStack } from '@chakra-ui/react';
import { motion, type Transition, type Variants } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePrefersReducedMotion } from '@/base/hooks';

const DotGroup = motion.create(HStack);
const Dot = motion.create(Box);

const dotVariants: Variants = {
  initial: { y: '0%' },
  animate: { y: '100%' },
};

const dotTransition: Transition = {
  duration: 0.5,
  repeat: Infinity,
  repeatType: 'reverse',
  ease: 'easeInOut',
};

const containerVariants = {
  initial: { transition: { staggerChildren: 0.2 } },
  animate: { transition: { staggerChildren: 0.2 } },
};

const DOT_IDS = [0, 1, 2] as const;
const REDUCED_OPACITIES = [0.45, 0.72, 1] as const;

interface ThreeDotsLoadingProps {
  size?: number;
  color?: BoxProps['color'];
  gap?: number;
  delay?: number;
  label?: string;
}

/**
 * {@link https://codesandbox.io/s/loading-animation-with-framer-motion-cfk8n Implement Reference}
 * */
export const ThreeDotsWave = ({
  size = 4,
  color = 'teal.fg',
  delay,
  gap,
  label,
}: ThreeDotsLoadingProps) => {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!delay) return undefined;

    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  if (!visible && delay) return null;

  const dotGap = gap ?? Math.max(size / 2, 3);
  const accessibleLabel = label ?? t('common.loading');

  if (reducedMotion) {
    return (
      <VStack role="status" aria-live="polite" w="fit-content" gap={2}>
        <HStack gap={dotGap} aria-hidden>
          {DOT_IDS.map((dotId) => (
            <Box
              key={dotId}
              w={size}
              h={size}
              bg={color}
              borderRadius="full"
              opacity={REDUCED_OPACITIES[dotId]}
            />
          ))}
        </HStack>
        <Text fontSize="sm" color="fg.muted">
          {accessibleLabel}
        </Text>
      </VStack>
    );
  }

  return (
    <DotGroup
      role="status"
      aria-live="polite"
      variants={containerVariants}
      initial="initial"
      animate="animate"
      w="fit-content"
      gap={dotGap}
    >
      <VisuallyHidden>{accessibleLabel}</VisuallyHidden>
      {DOT_IDS.map((dotId) => (
        <Dot
          key={dotId}
          aria-hidden
          w={size}
          h={size}
          bg={color}
          borderRadius="full"
          variants={dotVariants}
          transition={dotTransition}
        />
      ))}
    </DotGroup>
  );
};

export default ThreeDotsWave;
