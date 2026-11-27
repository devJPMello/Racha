import { describe, expect, it } from 'vitest';
import { buildPixPayload, crc16 } from './br-code.js';

/** Lê os campos `ID + tamanho + valor`, conferindo que os tamanhos batem. */
function parse(payload: string): Record<string, string> {
  const fields: Record<string, string> = {};

  for (let position = 0; position < payload.length;) {
    const id = payload.slice(position, position + 2);
    const length = Number(payload.slice(position + 2, position + 4));
    const value = payload.slice(position + 4, position + 4 + length);
    expect(value).toHaveLength(length);
    fields[id] = value;
    position += 4 + length;
  }

  return fields;
}

const input = {
  key: 'ana@example.com',
  amountCents: 1_999,
  receiverName: 'Ana Souza',
  city: 'Palmas',
};

describe('crc16', () => {
  it('confere com o valor de verificação do CRC-16/CCITT-FALSE', () => {
    expect(crc16('123456789')).toBe('29B1');
  });

  it('preenche com zeros à esquerda', () => {
    expect(crc16('11')).toBe('0DD9');
  });

  it('confere com o exemplo do Manual do BR Code', () => {
    const example =
      '00020104141234567890123426660014BR.GOV.BCB.PIX014466756C616E6F32303139406578616' +
      'D706C652E636F6D27300012BR.COM.OUTRO011001234567895204000053039865406123.45580' +
      '2BR5915NOMEDORECEBEDOR6008BRASILIA61087007490062530515RP12345678-' +
      '201950300017BR.GOV.BCB.BRCODE01051.0.080450014BR.GOV.BCB.PIX0123PADRAO.URL.PIX/0' +
      '123ABCD81390012BR.COM.OUTRO01190123.ABCD.3456.WXYZ6304';

    expect(crc16(example)).toBe('EB76');
  });
});

describe('buildPixPayload', () => {
  it('reproduz o QR Code estático do Manual de Padrões para Iniciação do Pix', () => {
    const payload = buildPixPayload({
      key: '123e4567-e12b-12d1-a456-426655440000',
      receiverName: 'Fulano de Tal',
      city: 'BRASILIA',
    });

    expect(payload).toBe(
      '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-' +
        '4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D',
    );
  });

  it('monta todos os campos', () => {
    const fields = parse(buildPixPayload(input));

    expect(fields).toMatchObject({
      '00': '01',
      '52': '0000',
      '53': '986',
      '54': '19.99',
      '58': 'BR',
      '59': 'Ana Souza',
      '60': 'Palmas',
    });
    expect(parse(fields['26']!)).toEqual({ '00': 'br.gov.bcb.pix', '01': 'ana@example.com' });
    expect(parse(fields['62']!)).toEqual({ '05': '***' });
  });

  it('termina com o CRC de tudo o que veio antes', () => {
    const payload = buildPixPayload(input);

    expect(payload.slice(-8, -4)).toBe('6304');
    expect(payload.slice(-4)).toBe(crc16(payload.slice(0, -4)));
  });

  it.each([
    [1, '0.01'],
    [10, '0.10'],
    [100, '1.00'],
    [123_456, '1234.56'],
    [100_000_000, '1000000.00'],
  ])('escreve %i centavos como %s', (amountCents, expected) => {
    expect(parse(buildPixPayload({ ...input, amountCents }))['54']).toBe(expected);
  });

  it.each([0, -1, 1.5, Number.NaN, 1_000_000_000_000])('recusa o valor %d', (amountCents) => {
    expect(() => buildPixPayload({ ...input, amountCents })).toThrow();
  });

  it('remove acentos e corta nome e cidade nos limites', () => {
    const fields = parse(
      buildPixPayload({
        ...input,
        receiverName: 'João Gonçalves da Conceição Júnior',
        city: 'São José dos Campos',
      }),
    );

    expect(fields['59']).toBe('Joao Goncalves da Conceic');
    expect(fields['60']).toBe('Sao Jose dos Ca');
  });

  it('usa valores padrão quando não sobra texto', () => {
    const fields = parse(buildPixPayload({ ...input, receiverName: '🎉', city: null }));

    expect(fields).toMatchObject({ '59': 'RECEBEDOR', '60': 'BRASIL' });
  });

  it('comporta a maior chave possível', () => {
    const key = `${'a'.repeat(65)}@example.com`;

    expect(parse(buildPixPayload({ ...input, key }))['26']).toHaveLength(99);
  });

  it.each([
    ['vazia', ''],
    ['longa demais', 'a'.repeat(78)],
    ['com acento', 'joão@example.com'],
    ['com espaço', 'ana @example.com'],
  ])('recusa chave %s', (_case, key) => {
    expect(() => buildPixPayload({ ...input, key })).toThrow(/Chave Pix/);
  });
});
