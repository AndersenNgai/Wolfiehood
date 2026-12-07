// The router: every screen has its own URL, so Back, Forward, reload and bookmarks work (2.6).
// Portfolio and Edit Account are wrapped in RequireAuth: a guest who types them is sent to Log In (2.5).
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { AuthProvider } from '@/context/AuthContext';
import Layout from '@/components/Layout';
import RequireAuth from '@/components/RequireAuth';
import WelcomeScreen from '@/screens/WelcomeScreen';
import LoginScreen from '@/screens/LoginScreen';
import RegisterScreen from '@/screens/RegisterScreen';
import EditAccountScreen from '@/screens/EditAccountScreen';
import NotFoundScreen from '@/screens/NotFoundScreen';
import MarketsScreen from '@/screens/MarketsScreen';
import StockScreen from '@/screens/StockScreen';
import TrendingScreen from '@/screens/TrendingScreen';
import ListsScreen from '@/screens/ListsScreen';
import ListScreen from '@/screens/ListScreen';
import PortfolioScreen from '@/screens/PortfolioScreen';
import InvestorsScreen from '@/screens/InvestorsScreen';
import InvestorScreen from '@/screens/InvestorScreen';

export const appRoutes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <WelcomeScreen /> },
      { path: '/register', element: <RegisterScreen /> },
      { path: '/login', element: <LoginScreen /> },
      { path: '/account', element: <RequireAuth><EditAccountScreen /></RequireAuth> },

      { path: '/markets', element: <MarketsScreen /> },
      { path: '/stocks/:symbol', element: <StockScreen /> },
      { path: '/trending', element: <TrendingScreen /> },
      { path: '/lists', element: <ListsScreen /> },
      { path: '/lists/:id', element: <ListScreen /> },
      { path: '/portfolio', element: <RequireAuth><PortfolioScreen /></RequireAuth> },
      { path: '/investors', element: <InvestorsScreen /> },
      { path: '/investors/:id', element: <InvestorScreen /> },

      { path: '*', element: <NotFoundScreen /> },
    ],
  },
];

const router = createBrowserRouter(appRoutes);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}