import { activeMembers, formatCents } from '@racha/shared';
import { StyleSheet, View } from 'react-native';
import { AvatarStack } from '../../ui/avatar';
import { Hero } from '../../ui/hero';
import { AppText } from '../../ui/text';
import { spacing } from '../../ui/theme';
import { useBalances } from './api';
import { useGroup } from './group-context';

/** Quanto quem está usando deve ou tem a receber no grupo, e quem está nele. */
export function GroupHero() {
  const group = useGroup();
  const balances = useBalances(group.id);
  const mine = balances.data?.members.find((member) => member.memberId === group.myMemberId);
  const cents = mine?.balanceCents;
  const label =
    cents === undefined
      ? 'Seu saldo'
      : cents === 0
        ? 'Você está em dia'
        : cents < 0
          ? 'Você deve'
          : 'Você recebe';

  return (
    <Hero>
      <View>
        <AppText variant="label" color="onHeroMuted">
          {label}
        </AppText>
        <AppText variant="display" color="onHero" numberOfLines={1} adjustsFontSizeToFit>
          {cents === undefined ? '—' : formatCents(Math.abs(cents))}
        </AppText>
      </View>
      {group.description && <AppText color="onHeroMuted">{group.description}</AppText>}
      <View style={styles.people}>
        <AvatarStack people={activeMembers(group)} />
      </View>
    </Hero>
  );
}

const styles = StyleSheet.create({
  people: { paddingTop: spacing.xs },
});
