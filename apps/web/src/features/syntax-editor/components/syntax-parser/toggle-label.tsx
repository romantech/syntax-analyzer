import { Box } from '@chakra-ui/react';

// Both labels size the same grid cell so toggling never moves adjacent controls.
export default function ToggleLabel({
  active,
  label,
  activeLabel,
}: {
  active: boolean;
  label: string;
  activeLabel: string;
}) {
  return (
    <Box
      as="span"
      display="inline-grid"
      justifyItems="center"
      data-alternate={active ? label : activeLabel}
      _before={{ content: 'attr(data-alternate)', gridArea: '1 / 1', visibility: 'hidden' }}
    >
      <Box as="span" gridArea="1 / 1">
        {active ? activeLabel : label}
      </Box>
    </Box>
  );
}
