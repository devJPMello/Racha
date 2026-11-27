import { lazy, Suspense } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import { PageSpinner } from '../components/ui/spinner';
import { ActivityPage } from '../features/activity/activity-page';
import { GuestOnly, RequireAuth } from '../features/auth/guards';
import { LoginPage } from '../features/auth/login-page';
import { RegisterPage } from '../features/auth/register-page';
import { BalancesPage } from '../features/balances/balances-page';
import { ExpensePage } from '../features/expenses/expense-page';
import { ExpensesPage } from '../features/expenses/expenses-page';
import { GroupLayout } from '../features/groups/group-layout';
import { GroupsPage } from '../features/groups/groups-page';
import { InvitePage } from '../features/members/invite-page';
import { MembersPage } from '../features/members/members-page';
import { ProfilePage } from '../features/profile/profile-page';
import { AppLayout } from './app-layout';

// A biblioteca de gráficos é grande: só é baixada por quem abre o resumo.
const SpendingPage = lazy(() =>
  import('../features/spending/spending-page').then((module) => ({
    default: module.SpendingPage,
  })),
);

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
          { path: '/perfil', element: <ProfilePage /> },
          {
            path: '/grupos/:groupId',
            element: <GroupLayout />,
            children: [
              { index: true, element: <ExpensesPage /> },
              { path: 'saldos', element: <BalancesPage /> },
              {
                path: 'resumo',
                element: (
                  <Suspense fallback={<PageSpinner />}>
                    <SpendingPage />
                  </Suspense>
                ),
              },
              { path: 'atividade', element: <ActivityPage /> },
              { path: 'membros', element: <MembersPage /> },
              { path: 'despesas/nova', element: <ExpensePage /> },
              { path: 'despesas/:expenseId', element: <ExpensePage /> },
            ],
          },
        ],
      },
    ],
  },
  // Fora dos guards: o convite é visto com ou sem login.
  { path: '/invite/:token', element: <InvitePage /> },
  { path: '*', element: <Navigate to="/" replace /> },
];
