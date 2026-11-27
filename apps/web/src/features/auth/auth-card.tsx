import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { RETURN_PARAM, safeReturnPath, withReturnPath } from './redirect';

interface AuthCardProps {
  title: string;
  children: ReactNode;
  /** Convite para a outra tela: entrar ou criar conta. */
  alternative: { question: string; label: string; path: string };
}

export function AuthCard({ title, children, alternative }: AuthCardProps) {
  const [params] = useSearchParams();
  const returnTo = safeReturnPath(params.get(RETURN_PARAM));

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <div className="text-center">
        <p className="text-3xl font-bold text-brand-700 dark:text-brand-400">Racha</p>
        <p className="text-slate-600 dark:text-slate-400">Contas divididas, sem planilha.</p>
      </div>
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-semibold">{title}</h1>
        {children}
      </section>
      <p className="text-center text-sm">
        {alternative.question}{' '}
        <Link
          to={withReturnPath(alternative.path, returnTo)}
          className="font-medium text-brand-700 underline dark:text-brand-400"
        >
          {alternative.label}
        </Link>
      </p>
    </main>
  );
}
