import { Provider } from 'jotai';
import { matchPath, Outlet, useLocation, useOutletContext } from 'react-router';

import { JotaiDevTools, Layout } from '@/base';
import { analysisStore } from '@/features/syntax-editor';
import { stripLanguagePrefix } from '@/i18n/languages';
import { SITE_URLS } from '@/routes/paths';

export default function SyntaxEditorRoot() {
  const isTapMode = useOutletContext<boolean>();
  const { pathname } = useLocation();
  const editRoute = matchPath(SITE_URLS.EDITOR.EDIT, stripLanguagePrefix(pathname));
  const fitViewport = isTapMode && !!editRoute;

  return (
    <Layout
      display="flex"
      flexDirection="column"
      minH={fitViewport ? 0 : undefined}
      overflowY={fitViewport ? 'auto' : undefined}
      isolation={fitViewport ? 'isolate' : undefined}
    >
      <Provider store={analysisStore}>
        <JotaiDevTools />
        <Outlet context={isTapMode} />
      </Provider>
    </Layout>
  );
}

/**
 * Provider를 지정하지 않으면 Jotai 기본 저장소를 사용해서 전역 상태처럼 작동.
 * 때문에 어떤 컴포넌트든지 atom을 참조하면 항상 동일한 값을 갖게됨.
 * 반면, Provider를 사용하면 Provider 범위 내에서만 상태를 공유함.
 * 즉, 동일한 atom 이라도 서로 다른 Provider 내에선 다른 값을 가질 수 있음
 * 또한 마운트시 초기값을 갖을 수 있고, 언마운트시 모든 atom 값이 삭제됨.
 * @see https://jotai.org/docs/core/provider
 * */
