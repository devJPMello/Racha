import { useState } from 'react';
import { Button } from './ui/button';
import type { ButtonStyle } from './ui/button-classes';

interface CopyButtonProps extends ButtonStyle {
  text: string;
  label: string;
  className?: string;
}

export function CopyButton({ text, label, ...props }: CopyButtonProps) {
  // Guarda o texto copiado: se ele mudar, o botão volta a oferecer a cópia.
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);
  const current = result?.text === text ? result : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult({ text, ok: true });
    } catch {
      // Sem permissão ou fora de HTTPS.
      setResult({ text, ok: false });
    }
  };

  return (
    <>
      <Button onClick={() => void copy()} {...props}>
        {current?.ok ? 'Copiado!' : label}
      </Button>
      <span role="status" className="sr-only">
        {current?.ok ? 'Copiado para a área de transferência' : ''}
      </span>
      {current && !current.ok && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          Não foi possível copiar. Selecione o texto e copie manualmente.
        </p>
      )}
    </>
  );
}
