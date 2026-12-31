import { Stack } from 'expo-router';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

export default function WorkspacesLayout() {
  const reduced = useReducedMotion();
  return (
    <Stack screenOptions={{ headerShown: false, animation: reduced ? "none" : "slide_from_right" }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="create" />
      <Stack.Screen name="[workspaceId]" />
      <Stack.Screen name="documents" />
      <Stack.Screen name="document" />
      <Stack.Screen name="editor" />
      <Stack.Screen name="kanban" />
      <Stack.Screen name="collaboration" />
      <Stack.Screen name="resources" />
      <Stack.Screen name="search" />
    </Stack>
  );
}
