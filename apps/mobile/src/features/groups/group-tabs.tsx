import { Stack, useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Activity, ChartColumn, HandCoins, Pencil, Receipt, Users } from 'lucide-react-native';
import { IconButton } from '../../ui/icon-button';
import { fonts, useTheme } from '../../ui/theme';
import { useGroup, WithGroup } from './group-context';

const TABS = [
  { name: 'index', title: 'Despesas', icon: Receipt },
  { name: 'balances', title: 'Saldos', icon: HandCoins },
  { name: 'summary', title: 'Resumo', icon: ChartColumn },
  { name: 'activity', title: 'Atividade', icon: Activity },
  { name: 'members', title: 'Membros', icon: Users },
] as const;

function Sections() {
  const group = useGroup();
  const router = useRouter();
  const theme = useTheme();

  return (
    <>
      <Stack.Screen
        options={{
          title: group.name,
          headerRight:
            group.role === 'ADMIN'
              ? () => (
                  <IconButton
                    icon={Pencil}
                    label="Editar grupo"
                    onPress={() =>
                      router.push({
                        pathname: '/groups/[groupId]/edit',
                        params: { groupId: group.id },
                      })
                    }
                  />
                )
              : undefined,
        }}
      />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: theme.background },
          tabBarActiveTintColor: theme.primary,
          tabBarInactiveTintColor: theme.muted,
          tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },
          tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        }}
      >
        {TABS.map(({ name, title, icon: Icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ color }) => <Icon size={22} color={String(color)} />,
            }}
          />
        ))}
      </Tabs>
    </>
  );
}

export function GroupTabs() {
  return (
    <WithGroup>
      <Sections />
    </WithGroup>
  );
}
