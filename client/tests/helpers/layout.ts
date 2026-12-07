import { createMemoryRouter } from 'react-router';
import { appRoutes } from '../../src/App';

export function createTestRouter(initialPath = '/') {
  return createMemoryRouter(appRoutes, { initialEntries: [initialPath] });
}
