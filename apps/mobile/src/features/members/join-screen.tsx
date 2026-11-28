import { inviteTokenFrom } from '@racha/shared';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { ClipboardPaste } from 'lucide-react-native';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { TextField } from '../../ui/text-field';

/** Para quem recebeu o link em uma conversa: cola aqui e vê o convite. */
export function JoinScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);

  const open = (value: string) => {
    const token = inviteTokenFrom(value);
    setInvalid(!token);
    if (token) router.push({ pathname: '/invite/[token]', params: { token } });
  };

  const paste = async () => {
    const value = await Clipboard.getStringAsync();
    setText(value);
    open(value);
  };

  return (
    <FormScreen>
      <AppText color="muted">
        Cole o link de convite que você recebeu. Quem já está no grupo pode gerar um na aba Membros.
      </AppText>
      <TextField
        label="Link ou código do convite"
        value={text}
        onChangeText={(value) => {
          setText(value);
          setInvalid(false);
        }}
        error={invalid ? 'Não encontrei um convite nesse texto' : undefined}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={() => open(text)}
      />
      <Button title="Ver convite" disabled={!text.trim()} onPress={() => open(text)} />
      <Button
        title="Colar da área de transferência"
        variant="secondary"
        icon={ClipboardPaste}
        onPress={() => void paste()}
      />
    </FormScreen>
  );
}
