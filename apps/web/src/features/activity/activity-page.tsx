import type { Activity, ActivityType, Group } from '@racha/shared';
import {
  HandCoins,
  History,
  LogOut,
  type LucideIcon,
  Pencil,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { Link } from 'react-router';
import { LoadError } from '../../components/ui/alert';
import { cardClasses, EmptyState, linkCardClasses, LoadMore } from '../../components/ui/card';
import { PageSpinner } from '../../components/ui/spinner';
import { cx } from '../../lib/cx';
import { dayHeading, formatTime } from '../../lib/date';
import { queryKeys } from '../../lib/query-keys';
import { usePagedQuery } from '../../lib/use-paged-query';
import { useGroup } from '../groups/use-group';
import { describeActivity } from './describe-activity';

const ICONS: Record<ActivityType, LucideIcon> = {
  GROUP_CREATED: Sparkles,
  GROUP_UPDATED: Pencil,
  MEMBER_JOINED: UserPlus,
  MEMBER_LEFT: LogOut,
  MEMBER_REMOVED: UserMinus,
  MEMBER_ROLE_CHANGED: ShieldCheck,
  EXPENSE_CREATED: ReceiptText,
  EXPENSE_UPDATED: Pencil,
  EXPENSE_DELETED: Trash2,
  SETTLEMENT_CREATED: HandCoins,
  SETTLEMENT_DELETED: Undo2,
};

/** O que apaga ou desfaz ganha a cor de alerta; o texto do evento já diz o que houve. */
const REMOVALS: ActivityType[] = ['EXPENSE_DELETED', 'SETTLEMENT_DELETED', 'MEMBER_REMOVED'];

function Event({ group, activity }: { group: Group; activity: Activity }) {
  const { title, detail } = describeActivity(activity, group);
  const Icon = ICONS[activity.type];
  const content = (
    <>
      <span
        aria-hidden
        className={cx(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-full',
          REMOVALS.includes(activity.type)
            ? 'bg-negative-soft text-negative'
            : 'bg-primary-soft text-primary-strong',
        )}
      >
        <Icon size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold break-words">{title}</span>
        {detail && <span className="block text-sm break-words text-muted">{detail}</span>}
      </span>
      <time dateTime={activity.createdAt} className="shrink-0 text-xs text-muted">
        {formatTime(activity.createdAt)}
      </time>
    </>
  );
  const layout = 'flex items-start gap-3 p-3.5';

  return activity.expenseId ? (
    <Link
      to={`../despesas/${activity.expenseId}`}
      relative="path"
      className={cx(linkCardClasses, layout)}
    >
      {content}
    </Link>
  ) : (
    <div className={cx(cardClasses, layout)}>{content}</div>
  );
}

/** Junta os eventos seguidos do mesmo dia. */
function byDay(items: Activity[]) {
  const days: { heading: string; items: Activity[] }[] = [];
  for (const item of items) {
    const heading = dayHeading(item.createdAt);
    const last = days.at(-1);
    if (last?.heading === heading) last.items.push(item);
    else days.push({ heading, items: [item] });
  }
  return days;
}

export function ActivityPage() {
  const group = useGroup();
  const activity = usePagedQuery<Activity>(
    queryKeys.activity(group.id),
    `/groups/${group.id}/activity`,
  );

  return (
    <>
      {activity.isPending && <PageSpinner />}
      {activity.isError && (
        <LoadError error={activity.error} onRetry={() => void activity.refetch()} />
      )}
      {activity.items?.length === 0 && (
        <EmptyState icon={History}>Nada aconteceu por aqui ainda.</EmptyState>
      )}

      {byDay(activity.items ?? []).map((day) => (
        <section key={day.heading} aria-label={day.heading} className="space-y-2">
          <h2 className="text-sm font-bold text-muted first-letter:uppercase">{day.heading}</h2>
          <ul className="space-y-2">
            {day.items.map((item) => (
              <li key={item.id}>
                <Event group={group} activity={item} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <LoadMore {...activity} />
    </>
  );
}
