import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';
import { Button } from './button';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Janela modal sobre o `<dialog>` do navegador, que já prende o foco, fecha com Esc e devolve o
 * foco ao botão de origem. No celular ela sobe da base da tela. Monte o componente para abrir e
 * desmonte para fechar.
 */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md sm:rounded-3xl"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-lg font-bold break-words">
            {title}
          </h2>
          <Button variant="secondary" size="sm" className="size-9 !px-0" onClick={onClose}>
            <X size={18} aria-hidden />
            <span className="sr-only">Fechar</span>
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
