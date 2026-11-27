import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Publica a documentação em `/docs` (interface) e `/docs-json` (documento OpenAPI). */
export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Racha API')
    .setDescription(
      'Divisão de contas em grupo. Valores monetários são sempre inteiros em centavos.',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  // Os schemas do corpo e da query saem dos próprios schemas Zod usados na validação.
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config));
}
