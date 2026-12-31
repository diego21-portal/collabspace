import { useLocalSearchParams } from 'expo-router';
import { ResourcesScreen } from '@/features/resources/resources-screen';
export default function Route(){const {workspaceId}=useLocalSearchParams<{workspaceId:string}>();return <ResourcesScreen key={workspaceId} workspaceId={workspaceId??''}/>;}
