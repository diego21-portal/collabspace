import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';
import { useAuth } from '@/providers/auth-provider';
import { useApiQuery } from '@/hooks/use-api-query';
import { resourcesApi } from '@/services/api/resources-api';
import type { Resource } from './model';
export function ResourcesScreen({workspaceId}: {workspaceId: string}) {
  const {request,user} = useAuth();
  const viewer = user?.id ?? '';
  const loader = useCallback((signal: AbortSignal)=>resourcesApi.list(request,workspaceId,viewer,signal),[request,workspaceId,viewer]);
  const {state,refresh}=useApiQuery(loader);
  const [confirm,setConfirm]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  async function remove(file: Resource) {
    if(lock.current) return;
    lock.current=true; setBusy(true); setError('');
    try { await resourcesApi.remove(request,workspaceId,viewer,file); setConfirm(null); refresh(); }
    catch(e) { setError(e instanceof Error ? e.message : 'Unable to delete file.'); setConfirm(null); refresh(); }
    finally { lock.current=false; setBusy(false); }
  }
  return <Screen title="Resources" description="Shared workspace files and storage quota">
    <AppButton label="Back" variant="secondary" disabled={busy} onPress={()=>router.back()}/>
    <AppButton label="Refresh" disabled={busy} onPress={()=>{setConfirm(null);setError('');refresh();}}/>
    {!!error && <AppText>{error}</AppText>}
    {state.status==='loading' && <ActivityIndicator/>}
    {state.status==='error' && <AppText>{state.message}</AppText>}
    {state.status==='success' && <>
      <AppCard><AppText variant="subtitle">{state.data.workspaceName}</AppText><AppText>{state.data.files.length} / {state.data.maxFiles} files</AppText><AppText>{(state.data.usedBytes/1048576).toFixed(2)} / 20 MiB</AppText></AppCard>
      {state.data.files.length===0 && <AppText>No shared files.</AppText>}
      {state.data.files.map(file=><AppCard key={file.id}>
        <AppText variant="subtitle">{file.name}</AppText><AppText muted>{file.size} bytes · {new Date(file.createdAt).toLocaleDateString()}</AppText>
        {file.canDelete && (confirm===file.id ? <><AppText>Delete this file permanently?</AppText><AppButton label="Confirm deletion" disabled={busy} onPress={()=>void remove(file)}/><AppButton label="Cancel" variant="secondary" disabled={busy} onPress={()=>setConfirm(null)}/></> : <AppButton label="Delete file" variant="secondary" disabled={busy} onPress={()=>setConfirm(file.id)}/>)}
      </AppCard>)}
      <AppText muted>Upload and download remain available in the web application.</AppText>
    </>}
  </Screen>;
}
