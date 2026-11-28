import {
  type Activity,
  type ActivityType,
  describeActivity,
  formatTime,
  groupByDay,
  queryKeys,
} from '@racha/shared';
import { useRouter } from 'expo-router';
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
} from 'lucide-react-native';
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { usePagedQuery } from '../../lib/use-paged-query';
import { Card, PressableCard } from '../../ui/card';
import { EmptyState, LoadError, Loading } from '../../ui/feedback';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';
import { useGroup } from '../groups/group-context';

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

function Event({ activity }: { activity: Activity }) {
  const group = useGroup();
  const router = useRouter();
  const theme = useTheme();
  const { title, detail } = describeActivity(activity, group);
  const Icon = ICONS[activity.type];
  const removal = REMOVALS.includes(activity.type);
  const content = (
    <>
      <View
        style={[
          styles.badge,
          { backgroundColor: removal ? theme.negativeSoft : theme.primarySoft },
        ]}
      >
        <Icon size={19} color={removal ? theme.negative : theme.primaryStrong} />
      </View>
      <View style={styles.info}>
        <AppText weight="semibold">{title}</AppText>
        {detail && <AppText variant="caption">{detail}</AppText>}
      </View>
      <AppText variant="caption">{formatTime(activity.createdAt)}</AppText>
    </>
  );
  const { expenseId } = activity;

  return expenseId ? (
    <PressableCard
      style={styles.event}
      onPress={() =>
        router.push({
          pathname: '/groups/[groupId]/expenses/[expenseId]',
          params: { groupId: group.id, expenseId },
        })
      }
    >
      {content}
    </PressableCard>
  ) : (
    <Card style={styles.event}>{content}</Card>
  );
}

export function ActivityScreen() {
  const group = useGroup();
  const theme = useTheme();
  const activity = usePagedQuery<Activity>(
    queryKeys.activity(group.id),
    `/groups/${group.id}/activity`,
  );

  if (activity.isPending) return <Loading />;
  if (!activity.items) {
    return <LoadError error={activity.error} onRetry={() => void activity.refetch()} />;
  }

  return (
    <SectionList
      sections={groupByDay(activity.items).map((day) => ({
        title: day.heading,
        data: day.items,
      }))}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.content}
      stickySectionHeadersEnabled={false}
      onEndReached={activity.loadMore}
      refreshControl={
        <RefreshControl
          refreshing={activity.isRefetching && !activity.isFetchingNextPage}
          onRefresh={() => void activity.refetch()}
          tintColor={theme.primary}
          colors={[theme.primary]}
        />
      }
      ListEmptyComponent={<EmptyState icon={History} message="Nada aconteceu por aqui ainda." />}
      renderSectionHeader={({ section }) => (
        <AppText variant="label" color="muted" style={styles.day}>
          {section.title}
        </AppText>
      )}
      renderItem={({ item }) => <Event activity={item} />}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm },
  day: { paddingTop: spacing.sm },
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.md },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, gap: 2 },
});
