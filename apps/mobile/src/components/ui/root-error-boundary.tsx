import { Component, type ReactNode } from 'react';
import { View, Text, Pressable } from 'react-native';

type Props = { children: ReactNode };
type State = { failed: boolean };

export class RootErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 32, gap: 16, backgroundColor: '#ffffff' }}>
        <Text accessibilityRole="header" style={{ fontSize: 24, color: '#111827' }}>Something went wrong</Text>
        <Text style={{ color: '#374151' }}>Restart the app view. Unsaved changes may be lost.</Text>
        <Pressable accessibilityRole="button" onPress={() => this.setState({ failed: false })} style={{ padding: 16, backgroundColor: '#1d4ed8', borderRadius: 8 }}>
          <Text style={{ color: '#ffffff' }}>Restart view</Text>
        </Pressable>
      </View>
    );
  }
}
