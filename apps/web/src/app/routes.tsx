import { Navigate, type RouteObject } from 'react-router';
import { GuestOnly, RequireAuth } from '../features/auth/guards';
import { LoginPage } from '../features/auth/login-page';
import { RegisterPage } from '../features/auth/register-page';
import { GroupsPage } from '../features/groups/groups-page';
import { AppLayout } from './app-layout';

export const routes: RouteObject[] = [
  {
    element: <GuestOnly />,
    children: [
      { path: '/entrar', element: <LoginPage /> },
      { path: '/criar-conta', element: <RegisterPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [{ element: <AppLayout />, children: [{ index: true, element: <GroupsPage /> }] }],
  },
  { path: '*', element: <Navigate to="/" replace /> },
];
