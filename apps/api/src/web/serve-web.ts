import { existsSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/** Caminhos que não são páginas: neles, o que não existe continua respondendo 404. */
const NOT_PAGES = /^\/(api|health|docs|docs-json|docs-yaml|assets)(\/|$)/i;

/**
 * Serve o build da web no mesmo endereço da API: sem CORS, e o cookie de sessão `SameSite=Lax`
 * funciona sem ajustes.
 */
export function serveWeb(app: NestExpressApplication, directory: string): void {
  const root = resolve(directory);
  if (!existsSync(join(root, 'index.html'))) {
    throw new Error(`WEB_DIST_PATH: não há index.html em ${root}`);
  }
  const assets = join(root, 'assets') + sep;

  app.useStaticAssets(root, {
    index: false,
    setHeaders: (response: Response, path: string) => {
      // O nome dos arquivos em `assets` muda a cada versão, então não precisam ser revalidados.
      if (path.startsWith(assets)) {
        response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  });

  // As rotas da web (`/grupos/…`, `/invite/…`) são resolvidas no navegador: todas recebem o index.
  app.use((request: Request, response: Response, next: NextFunction) => {
    const isPage =
      (request.method === 'GET' || request.method === 'HEAD') &&
      !NOT_PAGES.test(request.path) &&
      request.accepts('html') !== false;
    if (!isPage) {
      next();
      return;
    }
    // O index aponta para os arquivos da versão atual: precisa ser conferido a cada acesso.
    response.setHeader('Cache-Control', 'no-cache');
    response.sendFile('index.html', { root });
  });
}
