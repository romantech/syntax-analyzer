import { useToken } from '@chakra-ui/react';
import type { ISourceOptions } from '@tsparticles/engine';
import { loadLinksPreset } from '@tsparticles/preset-links';
import Particles, { type IParticlesProps, ParticlesProvider } from '@tsparticles/react';

import { useColorModeValue, usePrefersReducedMotion } from '@/base/hooks';

export default function LinkParticles({ options, ...particlesProps }: IParticlesProps) {
  const [light, dark] = useToken('colors', ['gray.600', 'gray.400']);
  const color = useColorModeValue(light, dark);
  const prefersReducedMotion = usePrefersReducedMotion();

  if (prefersReducedMotion) return null;

  const defaultOptions: ISourceOptions = {
    preset: 'links',
    fpsLimit: 30,
    pauseOnBlur: true,
    fullScreen: { enable: true, zIndex: -1 },
    background: { color: 'transparent' },
    particles: {
      paint: { fill: { color: { value: color } } },
      opacity: { value: 0.3 },
      number: { value: 100, density: { enable: true, width: 1280, height: 800 } },
      links: { color, opacity: 0.3 },
    },
  };

  return (
    <ParticlesProvider init={loadLinksPreset}>
      <Particles options={{ ...defaultOptions, ...options }} {...particlesProps} />
    </ParticlesProvider>
  );
}
