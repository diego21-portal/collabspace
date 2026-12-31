import { useEffect, useRef, useState } from 'react';
import { TextInput, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/layout/screen';
import { AppCard } from '@/components/ui/app-card';
import { AppText } from '@/components/ui/app-text';
import { AppButton } from '@/components/ui/app-button';
import { useAuth } from '@/providers/auth-provider';
import { useAppTheme } from '@/theme';
import { resourcesApi } from '@/services/api/resources-api';
import { queryValid, type Hit } from './model';
export function SearchScreen() {
  const {request,user}=useAuth(); const {colors}=useAppTheme();
  const [q,setQ]=useState(''); const [hits,setHits]=useState<Hit[]>([]); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [searched,setSearched]=useState(false);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function search() {
    if(!queryValid(q)) {setError('Enter 2–80 valid characters.');return;}
    active.current?.abort(); const c=new AbortController(); active.current=c; setBusy(true);setError('');setHits([]);setSearched(false);
    try {const result=await resourcesApi.search(request,user?.id??'',q,c.signal);if(!c.signal.aborted){setHits(result);setSearched(true);}}
    catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Search failed.');}
    finally{if(!c.signal.aborted)setBusy(false);}
  }
  function open(h: Hit) {
    if(h.kind==='PAGE') router.push({pathname:'/workspaces/document',params:{workspaceId:h.workspaceId,pageId:h.id}});
    else if(h.kind==='TASK') router.push({pathname:'/workspaces/kanban',params:{workspaceId:h.workspaceId}});
    else if(h.kind==='FILE') router.push({pathname:'/workspaces/resources',params:{workspaceId:h.workspaceId}});
    else router.push({pathname:'/workspaces/[workspaceId]',params:{workspaceId:h.workspaceId}});
  }
  return <Screen title="Global search" description="Search across your authorized workspaces">
    <AppButton label="Back" variant="secondary" onPress={()=>router.back()}/>
    <TextInput accessibilityLabel="Search query" value={q} onChangeText={setQ} maxLength={80} editable={!busy} style={{color:colors.text,borderColor:colors.border,borderWidth:1,padding:12,borderRadius:8}}/>
    <AppButton label="Search" disabled={busy} onPress={()=>void search()}/>
    {busy && <ActivityIndicator/>}{!!error && <AppText>{error}</AppText>}{searched && <AppText>{hits.length} results (maximum 50)</AppText>}
    {hits.map(h=><AppCard key={`${h.kind}:${h.workspaceId}:${h.id}`}><AppText variant="subtitle">{h.title}</AppText><AppText muted>{h.kind} · {h.workspaceName}</AppText><AppButton label={h.kind==='PAGE'?'Open document':'Open related workspace module'} onPress={()=>open(h)}/></AppCard>)}
  </Screen>;
}
