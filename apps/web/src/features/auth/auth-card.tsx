import { HandCoins, type LucideIcon, QrCode, Split } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Logo } from '../../components/ui/logo';
import { RETURN_PARAM, safeReturnPath, withReturnPath } from './redirect';

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Split, title: 'Divida do seu jeito', text: 'Igual, por valor, porcentagem ou partes.' },
  {
    icon: HandCoins,
    title: 'Menos transferências',
    text: 'O menor número de pagamentos para zerar tudo.',
  },
  { icon: QrCode, title: 'Pix na hora', text: 'QR Code e copia e cola para quitar.' },
];

/** Moldura das telas de quem ainda não entrou: a marca de um lado, o formulário do outro. */
export function GuestFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-2">
      <aside className="bg-hero flex flex-col justify-center gap-10 px-6 pt-10 pb-16 text-on-hero lg:px-16 lg:py-16">
        <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
          <div className="flex items-center gap-3">
            <Logo className="size-12 rounded-2xl ring-2 ring-white/30" />
            <p className="text-3xl font-extrabold tracking-tight">Racha</p>
          </div>
          <p className="text-on-hero-muted lg:text-4xl lg:leading-tight lg:font-bold lg:text-on-hero">
            Contas divididas, sem planilha.
          </p>
        </div>
        <ul className="hidden space-y-5 lg:block">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-4">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <Icon size={22} aria-hidden />
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-on-hero-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
      <main className="mx-auto -mt-8 flex w-full max-w-md flex-col justify-center gap-6 px-4 pb-10 lg:mt-0 lg:py-10">
        {children}
      </main>
    </div>
  );
}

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
    <GuestFrame>
      <section className="space-y-5 rounded-3xl border border-line bg-surface p-6 shadow-card">
        <h1 className="text-2xl font-bold">{title}</h1>
        {children}
      </section>
      <p className="text-center text-sm text-muted">
        {alternative.question}{' '}
        <Link
          to={withReturnPath(alternative.path, returnTo)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {alternative.label}
        </Link>
      </p>
    </GuestFrame>
  );
}
