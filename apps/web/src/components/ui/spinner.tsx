interface SpinnerProps {
  /** Quando o texto ao lado já explica o que está acontecendo. */
  decorative?: boolean;
  label?: string;
}

export function Spinner({ decorative = false, label = 'Carregando' }: SpinnerProps) {
  return (
    <span
      {...(decorative ? { 'aria-hidden': true } : { role: 'status', 'aria-label': label })}
      className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

export function PageSpinner() {
  return (
    <div className="flex justify-center py-16 text-primary [&>span]:size-8 [&>span]:border-[3px]">
      <Spinner />
    </div>
  );
}
