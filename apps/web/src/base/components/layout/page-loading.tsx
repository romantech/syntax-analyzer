import { ThreeDotsWave } from '../ui';
import { Layout } from './layout';

export function PageLoading() {
  return (
    <Layout h="calc(100vh - 72px)" centerContent justifyContent="center">
      <ThreeDotsWave />
    </Layout>
  );
}
