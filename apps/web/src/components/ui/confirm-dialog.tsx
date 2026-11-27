import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { errorMessage } from '../../lib/api/errors';
import { Alert } from './alert';
import { Button } from './button';
import { Dialog } from './dialog';

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

/** Pede confirmação para uma ação que apaga ou remove, e mostra a recusa se houver. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const action = useMutation({ mutationFn: onConfirm, onSuccess: onClose });

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="text-slate-600 dark:text-slate-400">{children}</div>
      {action.isError && <Alert>{errorMessage(action.error)}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button loading={action.isPending} onClick={() => action.mutate()}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
