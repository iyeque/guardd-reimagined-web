import { useEffect, useRef, useState } from 'react';
import { Button, StyleSheet, Text, View, TextInput, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { hasVpnConsent, startBlocking, stopBlocking } from './modules/dg-enforcement';
import { AppState, AppStateStatus } from 'react-native';

export default function App() {
  const [domains, setDomains] = useState('example.com');
  const [consented, setConsented] = useState<boolean | null>(null);
  const [running, setRunning] = useState(false);
  // Domains the user asked to block; if the consent dialog was showing,
  // auto-retry startBlocking once consent is granted and the app resumes.
  const pendingDomains = useRef<string[] | null>(null);

  useEffect(() => {
    const checkConsent = async () => {
      const has = await hasVpnConsent().catch(() => false);
      setConsented(has);
      // Auto-retry: consent just granted (or app foregrounded after the
      // system VPN dialog) and we have a pending start -> retry once.
      if (has && pendingDomains.current) {
        const list = pendingDomains.current;
        pendingDomains.current = null;
        const ok = await startBlocking(list);
        if (ok) setRunning(true);
      }
    };
    checkConsent();

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') checkConsent();
    };
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, []);

  async function onStart() {
    try {
      const list = domains.split(',').map((d) => d.trim()).filter(Boolean);
      pendingDomains.current = list;
      const ok = await startBlocking(list);
      if (ok) {
        setRunning(true);
        Alert.alert('Enforcement started', list.join(', ') || '(no domains)');
      } else {
        // startBlocking returns false when it launched the system consent
        // dialog (or when no activity is available to show it). If the app
        // already has consent but still returned false, surface a clear error.
        const has = await hasVpnConsent();
        if (has) {
          Alert.alert('Start failed', 'VPN is granted but enforcement did not start. Try again.');
        } else {
          Alert.alert('VPN permission needed', 'Allow the VPN prompt to start enforcement.');
        }
      }
    } catch (e) {
      Alert.alert('Start failed', String(e));
    }
  }

  async function onStop() {
    try {
      await stopBlocking();
      setRunning(false);
      Alert.alert('Enforcement stopped');
    } catch (e) {
      Alert.alert('Stop failed', String(e));
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Digital Guardian</Text>
      <Text style={styles.status}>
        {consented === null ? 'Checking VPN access…' : consented ? 'VPN: ready' : 'VPN: needs permission'}
      </Text>
      <Text style={styles.state}>{running ? 'Enforcing: ON' : 'Enforcing: OFF'}</Text>
      <TextInput
        style={styles.input}
        placeholder="Comma-separated blocked domains"
        value={domains}
        onChangeText={setDomains}
        autoCapitalize="none"
      />
      <View style={styles.row}>
        <Button title="Start enforcement" onPress={onStart} disabled={running} />
        <Button title="Stop enforcement" onPress={onStop} disabled={!running} />
      </View>
      <Text style={styles.hint}>
        Spike: blocks listed domains only. No sync yet.
      </Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a2540', alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: '#fff', fontSize: 24, fontWeight: '700', marginBottom: 8 },
  status: { color: '#00bcd4', fontSize: 16, marginBottom: 4 },
  state: { color: '#fff', fontSize: 14, marginBottom: 24 },
  input: {
    width: '100%', backgroundColor: '#fff', borderRadius: 8, padding: 12,
    color: '#0a2540', marginBottom: 16,
  },
  row: { width: '100%', gap: 8, marginBottom: 16 },
  hint: { color: '#9fb3c8', fontSize: 12, textAlign: 'center' },
});
