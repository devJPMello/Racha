import type { Activity, Group } from '@racha/shared';
import { Link } from 'react-router';
import { LoadError } from '../../components/ui/alert';
import { cardClasses, EmptyState, LoadMore } from '../../components/ui/card';
import { PageSpinner } from '../../components/ui/spinner';
import { cx } from '../../lib/cx';
import { dayHeading, formatTime } from '../../lib/date';
import { queryKeys } from '../../lib/query-keys';
import { usePagedQuery } from '../../lib/use-paged-query';
import { useGroup } from '../groups/use-group';
import { describeActivity } from './describe-activity';

function Event({ group, activity }: { group: Group; activity: Activity }) {
  const { title, detail } = describeActivity(activity, group);
  const content = (
    <>
      <span className="min-w-0">
        <span className="block break-words">{title}</span>
        {detail && (
          <span className="block text-sm break-words text-slate-600 dark:text-slate-400">
            {detail}
          </span>
        )}
      </span>
      <time
        dateTime={activity.createdAt}
        className="shrink-0 text-sm text-slate-600 dark:text-slate-400"
      >
        {formatTime(activity.createdAt)}
      </time>
    </>
  );
  const classes = cx(cardClasses, 'flex items-start justify-between gap-3 p-4');

  return activity.expenseId ? (
    <Link
      to={`../despesas/${activity.expenseId}`}
      relative="path"
      className={cx(classes, 'hover:border-brand-500')}
    >
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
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
      {activity.items?.length === 0 && <EmptyState>Nada aconteceu por aqui ainda.</EmptyState>}

      {byDay(activity.items ?? []).map((day) => (
        <section key={day.heading} aria-label={day.heading} className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-400">
            {day.heading}
          </h2>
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
