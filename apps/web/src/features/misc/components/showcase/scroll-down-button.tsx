import { IconButton } from '@chakra-ui/react';
import { ChevronsDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { usePrefersReducedMotion } from '@/base';

export default function ScrollDownButton({ nextId }: { nextId?: string }) {
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  if (!nextId) return null;
  const headingId = `${nextId}-heading`;

  return (
    <IconButton
      borderRadius="full"
      position="absolute"
      left="50%"
      bottom="calc(1.5rem + env(safe-area-inset-bottom, 0px))"
      boxSize="44px"
      minW="44px"
      aria-label={t('home.scrollDown')}
      variant="subtle"
      css={{ translate: '-50% 0' }}
      _motionReduce={{ transition: 'none' }}
      aria-describedby={headingId}
      onClick={() => {
        document.getElementById(headingId)?.focus({ preventScroll: true });
        document
          .getElementById(nextId)
          ?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth' });
      }}
    >
      <ChevronsDown aria-hidden />
    </IconButton>
  );
}
