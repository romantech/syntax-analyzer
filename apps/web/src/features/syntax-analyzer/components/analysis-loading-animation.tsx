import { Box } from '@chakra-ui/react';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';

import { loadingAnimation } from '@/assets/lottie';

export default function AnalysisLoadingAnimation() {
  return (
    <Box boxSize="full" _light={{ filter: 'grayscale(1) invert(1)' }}>
      <DotLottieReact
        autoplay
        loop
        data={loadingAnimation}
        style={{ width: '100%', height: '100%' }}
      />
    </Box>
  );
}
