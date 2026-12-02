import { Text, View } from 'react-native';

export function PlaceholderScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text accessibilityRole="header">Loomisy</Text>
    </View>
  );
}
