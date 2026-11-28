import * as Clipboard from 'expo-clipboard';
import { Check, Copy } from 'lucide-react-native';
import { useState } from 'react';
import { Button } from './button';

interface CopyButtonProps {
  text: string;
  title: string;
  variant?: 'primary' | 'secondary';
}

export function CopyButton({ text, title, variant = 'secondary' }: CopyButtonProps) {
  // Guarda o texto copiado: se ele mudar, o botão volta a oferecer a cópia.
  const [copied, setCopied] = useState<string | null>(null);
  const done = copied === text;

  return (
    <Button
      title={done ? 'Copiado!' : title}
      icon={done ? Check : Copy}
      variant={variant}
      onPress={() => void Clipboard.setStringAsync(text).then(() => setCopied(text))}
    />
  );
}
