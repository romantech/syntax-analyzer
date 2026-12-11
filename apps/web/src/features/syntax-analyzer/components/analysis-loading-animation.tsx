import { DotLottieReact } from '@lottiefiles/dotlottie-react';

import { loadingAnimation } from '@/assets/lottie';

export default function AnalysisLoadingAnimation() {
  return (
    <DotLottieReact
      autoplay
      loop
      data={loadingAnimation}
      style={{ width: '100%', height: '100%' }}
    />
  );
}
