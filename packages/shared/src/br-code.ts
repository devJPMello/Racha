/**
 * Gerador do **Pix copia e cola** estático, no padrão BR Code (baseado no EMV QRCPS-MPM),
 * conforme o "Manual do BR Code" e o "Manual de Padrões para Iniciação do Pix" do Banco Central.
 *
 * O texto é uma sequência de campos `ID + tamanho + valor`, com ID e tamanho em dois dígitos.
 * Um campo pode conter outros campos no mesmo formato:
 *
 * ```
 * 00 02 01                          versão do formato
 * 26 58                             dados do arranjo de pagamento
 *       00 14 br.gov.bcb.pix        identifica o Pix
 *       01 36 123e4567-...          chave do recebedor
 * 52 04 0000                        categoria do comércio (não informada)
 * 53 03 986                         moeda: real (ISO 4217)
 * 54 05 10.00                       valor
 * 58 02 BR                          país
 * 59 13 Fulano de Tal               nome do recebedor
 * 60 08 BRASILIA                    cidade
 * 62 07
 *       05 03 ***                   sem identificador de transação
 * 63 04 ABCD                        CRC16 de tudo o que veio antes, incluindo "6304"
 * ```
 *
 * O app só gera o texto: não consulta o banco nem confirma pagamentos. Quem paga vê, no app do
 * banco, o nome registrado para a chave, e não o que vai no campo 59.
 */

const PIX_GUI = 'br.gov.bcb.pix';
/** A chave cabe nos 99 caracteres do campo 26 quando não há descrição. */
const MAX_KEY_LENGTH = 77;
const MAX_NAME_LENGTH = 25;
const MAX_CITY_LENGTH = 15;
/** O campo 54 aceita até 13 caracteres, como `9999999999.99`. */
const MAX_AMOUNT_LENGTH = 13;

export interface PixPayloadInput {
  /** Chave já no formato do Pix (veja `normalizePixKey`). */
  key: string;
  /** Omitido, o pagador digita o valor. */
  amountCents?: number;
  receiverName: string;
  city?: string | null;
}

/**
 * CRC-16/CCITT-FALSE: polinômio `0x1021`, valor inicial `0xFFFF`, sem inversões.
 * Retorna quatro dígitos hexadecimais maiúsculos. Espera apenas texto ASCII.
 */
export function crc16(text: string): string {
  let crc = 0xffff;

  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      // Se o bit mais alto é 1, desloca e aplica o polinômio; mantém só 16 bits.
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Monta um campo `ID + tamanho + valor`. */
function field(id: string, value: string): string {
  if (value.length > 99) {
    throw new Error(`O campo ${id} do BR Code passa de 99 caracteres`);
  }
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

/**
 * Deixa o texto em ASCII (muitos apps de banco rejeitam acentos) e no limite do campo:
 * `"Conceição"` vira `"Conceicao"`.
 */
function toAscii(text: string, maxLength: number, fallback: string): string {
  const ascii = text
    .normalize('NFD') // separa a letra do acento
    .replace(/[^\x20-\x7e]/g, '') // descarta acentos, emojis e outros alfabetos
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();

  return ascii || fallback;
}

/** Centavos para o formato do campo 54, sem passar por float: `1999` vira `19.99`. */
function toAmount(cents: number): string {
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new Error('O valor do Pix precisa ser um inteiro positivo de centavos');
  }
  const digits = String(cents).padStart(3, '0');
  const amount = `${digits.slice(0, -2)}.${digits.slice(-2)}`;

  if (amount.length > MAX_AMOUNT_LENGTH) {
    throw new Error('O valor do Pix é grande demais para o BR Code');
  }
  return amount;
}

export function buildPixPayload({ key, amountCents, receiverName, city }: PixPayloadInput): string {
  if (!/^[\x21-\x7e]+$/.test(key) || key.length > MAX_KEY_LENGTH) {
    throw new Error('Chave Pix inválida para o BR Code');
  }

  const payload = [
    field('00', '01'),
    field('26', field('00', PIX_GUI) + field('01', key)),
    field('52', '0000'),
    field('53', '986'),
    amountCents === undefined ? '' : field('54', toAmount(amountCents)),
    field('58', 'BR'),
    field('59', toAscii(receiverName, MAX_NAME_LENGTH, 'RECEBEDOR')),
    field('60', toAscii(city ?? '', MAX_CITY_LENGTH, 'BRASIL')),
    field('62', field('05', '***')),
    // O CRC cobre também o ID e o tamanho do próprio campo.
    '6304',
  ].join('');

  return payload + crc16(payload);
}
