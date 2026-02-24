import { Text, View } from 'react-native';

export default function LoginScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <Text style={{ fontSize: 24, fontWeight: '600' }}>Login</Text>
      <Text style={{ marginTop: 8, color: '#666' }}>Owner sign-in screen placeholder</Text>
    </View>
  );
}
