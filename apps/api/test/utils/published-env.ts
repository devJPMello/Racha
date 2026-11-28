import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Ambiente parecido com o publicado: a web servida pela API, atrás de um proxy.
// Importe antes de qualquer coisa que carregue o AppModule, que lê as variáveis ao ser importado.
export const WEB_DIST = mkdtempSync(join(tmpdir(), 'racha-web-'));
mkdirSync(join(WEB_DIST, 'assets'));
writeFileSync(join(WEB_DIST, 'index.html'), '<!doctype html><title>Racha</title>');
writeFileSync(join(WEB_DIST, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
writeFileSync(join(WEB_DIST, 'assets', 'app-abc123.js'), 'console.log(1);');

process.env.WEB_DIST_PATH = WEB_DIST;
process.env.TRUST_PROXY = '1';
