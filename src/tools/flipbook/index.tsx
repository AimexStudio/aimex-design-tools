import { lazy, Suspense, type ReactNode } from 'react';
import type { ToolDefinition } from '@/platform/registry';
import { PageSkeleton } from './PageSkeleton';

const List = lazy(() => import('./FlipbookListPage'));
const Create = lazy(() => import('./NewFlipbookPage'));
const Editor = lazy(() => import('./FlipbookEditorPage'));
const wrap = (el: ReactNode) => <Suspense fallback={<PageSkeleton />}>{el}</Suspense>;

export const flipbookTool: ToolDefinition = {
  id: 'flipbook',
  name: 'PDF Flipbooks',
  summary: 'Turn a PDF into a page-turning flipbook and embed it on any client website.',
  icon: 'book',
  path: '/flipbooks',
  routes: [
    { index: true, element: wrap(<List />) },
    { path: 'new', element: wrap(<Create />) },
    { path: ':id', element: wrap(<Editor />) },
  ],
};
