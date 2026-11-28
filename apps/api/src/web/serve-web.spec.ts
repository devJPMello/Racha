import type { NestExpressApplication } from '@nestjs/platform-express';
import { serveWeb } from './serve-web';

describe('serveWeb', () => {
  it('não deixa a API subir apontando para uma pasta sem a web', () => {
    expect(() => serveWeb({} as NestExpressApplication, 'pasta-que-nao-existe')).toThrow(
      /WEB_DIST_PATH/,
    );
  });
});
