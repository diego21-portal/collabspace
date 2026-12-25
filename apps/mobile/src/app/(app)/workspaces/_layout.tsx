import { Stack } from 'expo-router';

export default function WorkspacesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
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
