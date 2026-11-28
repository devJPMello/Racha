import { Activity, ChartColumn, HandCoins, type LucideIcon, Receipt, Users } from 'lucide-react';

/** As telas de um grupo, na ordem do menu. `to` é relativo ao endereço do grupo. */
export const GROUP_SECTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '', label: 'Despesas', icon: Receipt },
  { to: 'saldos', label: 'Saldos', icon: HandCoins },
  { to: 'resumo', label: 'Resumo', icon: ChartColumn },
  { to: 'atividade', label: 'Atividade', icon: Activity },
  { to: 'membros', label: 'Membros', icon: Users },
];
