import { render } from '@testing-library/react';
import { RouterProvider } from 'react-router';
import { AuthProvider } from '../../src/context/AuthContext';
import type { UserDTO } from '../../src/types';
import { createFakeServer, type FakeServer } from './fakeServer';
import { createTestRouter } from './layout';

interface HarnessOptions {
  path?: string;
  user?: UserDTO;
  server?: FakeServer;
}

export function renderApp({ path = '/', user, server = createFakeServer() }: HarnessOptions = {}) {
  if (user) server.authenticate(user);
  const router = createTestRouter(path);
  const view = render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
  return { ...view, router, server };
}
