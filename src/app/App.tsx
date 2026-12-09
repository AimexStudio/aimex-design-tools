import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ToastProvider } from '@/components/Toast';
import { Shell } from '@/platform/Shell';
import { HomePage } from '@/platform/HomePage';
import { NotFound } from '@/platform/NotFound';
import { SignInPage } from '@/platform/SignInPage';
import { SuggestionsPage } from '@/platform/suggestions/SuggestionsPage';
import { TeamPage } from '@/platform/team/TeamPage';
import { tools } from '@/platform/registry';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <HomePage /> },
      ...tools.map((t) => ({ path: t.path.replace(/^\//, ''), children: t.routes })),
      { path: 'suggestions', element: <SuggestionsPage /> },
      { path: 'team', element: <TeamPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

function Gate() {
  const { state } = useAuth();
  if (state.status === 'loading') return <div className="boot" aria-busy="true" aria-label="Loading" />;
  if (state.status === 'signed-out') return <SignInPage />;
  return <RouterProvider router={router} />;
}

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Gate />
      </ToastProvider>
    </AuthProvider>
  );
}
