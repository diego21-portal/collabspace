import { useCallback } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Layers, Search, Activity, ShieldCheck } from 'lucide-react-native';
import { Screen } from '@/components/layout/screen';
import { AppText } from '@/components/ui/app-text';
import { AppCard } from '@/components/ui/app-card';
import { AppButton } from '@/components/ui/app-button';
import { MotionPanel } from '@/components/ui/motion-panel';
import { useAppTheme } from '@/theme';
import { useAuth } from '@/providers/auth-provider';
import { useApiQuery } from '@/hooks/use-api-query';
import { workspaceApi } from '@/services/api/workspace-api';
import { summarizeWorkspaces } from './dashboard-model';
import { APP_CONFIG } from '@/config/app';

export function HomeScreen() {
  const { user } = useAuth();
  return <Dashboard key={user?.id} />;
}
function Dashboard() {
  const { colors } = useAppTheme();
  const { user, request } = useAuth();
  const loader = useCallback((signal: AbortSignal) => workspaceApi.list(request, signal), [request]);
  const { state, refresh } = useApiQuery(loader);
  const summary = state.status === 'success' ? summarizeWorkspaces(state.data) : null;
  return <Screen title="Overview" description="Focus on what matters. Work together.">
    <MotionPanel><AppCard style={{ backgroundColor: colors.accent }}>
      <Layers size={32} color={colors.accentText} />
      <AppText variant="caption" style={{ color: colors.accentText }}>COLLABSPACE / {APP_CONFIG.version}</AppText>
      <AppText variant="heading">Welcome, {user?.displayName || 'there'}</AppText>
      <AppText muted>One place for your team, documents and projects.</AppText>
      <AppButton label="Explore workspaces" onPress={() => router.push('/workspaces')} />
    </AppCard></MotionPanel>
    <MotionPanel index={1}><AppCard>
      <Search color={colors.primary} size={24} />
      <AppText variant="title">Find anything</AppText>
      <AppText muted>Search documents, tasks, diagrams and files you can access.</AppText>
      <AppButton label="Global search" onPress={() => router.push('/workspaces/search')} />
    </AppCard></MotionPanel>
    <AppText variant="title" accessibilityRole="header">Your workspaces</AppText>
    {state.status === 'loading' && <ActivityIndicator accessibilityLabel="Loading workspaces" color={colors.primary} />}
    {state.status === 'error' && <AppCard><AppText>{state.message}</AppText><AppButton label="Try again" onPress={refresh} /></AppCard>}
    {summary && <>
      <MotionPanel index={2}><AppCard><View style={styles.metrics}>
        <View style={styles.metric}><AppText variant="heading">{summary.total}</AppText><AppText muted>Accessible</AppText></View>
        <View style={styles.metric}><AppText variant="heading">{summary.owned}</AppText><AppText muted>Owned</AppText></View>
      </View><AppText variant="caption" muted>Counts reflect the API list (up to 100).</AppText></AppCard></MotionPanel>
      <AppText variant="subtitle">Newest workspaces</AppText>
      {summary.newest.length === 0 && <AppCard><AppText>No workspaces yet.</AppText><AppButton label="Create workspace" onPress={() => router.push('/workspaces/create')} /></AppCard>}
      {summary.newest.map((item, index) => <MotionPanel key={item.id} index={index + 3}><AppCard>
        <AppText variant="subtitle">{item.name}</AppText><AppText muted>{item.role === 'OWNER' ? 'Owner' : 'Member'}</AppText>
        <AppButton label="Open workspace" variant="secondary" onPress={() => router.push({ pathname: '/workspaces/[workspaceId]', params: { workspaceId: item.id } })} />
      </AppCard></MotionPanel>)}
      <AppButton label="Refresh workspaces" variant="secondary" onPress={refresh} />
    </>}
    <AppCard><Activity color={colors.primary} size={24} /><AppText variant="subtitle">Activity</AppText><AppButton label="View activity" variant="secondary" onPress={() => router.push('/activity')} /></AppCard>
    <AppCard><ShieldCheck color={colors.success} size={24} /><AppText variant="subtitle">Account & privacy</AppText><AppText muted>Workspace permissions are enforced by the server.</AppText><AppButton label="Open profile" variant="secondary" onPress={() => router.push('/profile')} /></AppCard>
  </Screen>;
}
const styles = StyleSheet.create({ metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 }, metric: { flexGrow: 1, minWidth: 100 } });
