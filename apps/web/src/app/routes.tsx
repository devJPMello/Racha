import { Navigate, type RouteObject } from 'react-router';
import { GuestOnly, RequireAuth } from '../features/auth/guards';
import { LoginPage } from '../features/auth/login-page';
import { RegisterPage } from '../features/auth/register-page';
import { GroupLayout } from '../features/groups/group-layout';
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
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <GroupsPage /> },
          { path: '/grupos/:groupId', element: <GroupLayout /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
];
