import {
  createContext,
  lazy,
  type PropsWithChildren,
  Suspense,
  useCallback,
  useContext,
  useState,
} from 'react';
import { useLocation } from 'react-router';
import { canOfferStatistics } from '@/lib/product-analytics';
import type { QuotaFeature } from '../api/get-remaining-counts';

const QuotaSharingDialog = lazy(() => import('./quota-sharing-dialog'));

export type Prompt = { feature: QuotaFeature; manual: boolean; path: string };
const PromptContext = createContext<(request: Prompt) => void>(() => {});

export function useQuotaPrompt() {
  const request = useContext(PromptContext);
  const { pathname } = useLocation();
  return (
    feature: QuotaFeature,
    { manual = false, path = pathname }: { manual?: boolean; path?: string } = {},
  ) => {
    if (canOfferStatistics() && location.pathname === path) request({ feature, manual, path });
  };
}

export function QuotaSharingProvider({ children }: PropsWithChildren) {
  const [request, setRequest] = useState<Prompt>();
  const close = useCallback(() => setRequest(undefined), []);
  return (
    <PromptContext.Provider value={setRequest}>
      {children}
      {request && (
        <Suspense fallback={null}>
          <QuotaSharingDialog key={request.feature} request={request} close={close} />
        </Suspense>
      )}
    </PromptContext.Provider>
  );
}
