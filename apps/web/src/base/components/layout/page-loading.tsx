import { ThreeDotsWave } from '../ui';
import { Layout } from './layout';

export function PageLoading() {
  return (
    <Layout minH={0} flexGrow={1} centerContent justifyContent="center">
      <ThreeDotsWave />
    </Layout>
  );
}
