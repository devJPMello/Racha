import { z } from 'zod';
import { pt } from 'zod/locales';

// Mensagens padrão do Zod em português. A configuração é global, então vale para a API e a web.
z.config(pt());
