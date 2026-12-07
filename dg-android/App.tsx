import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Button, StyleSheet, Text, View, TextInput, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { hasVpnConsent, startBlocking, stopBlocking, openVpnSettings, lastConsentError } from './modules/dg-enforcement';

type Phase = 'checking' | 'ready' | 'waiting' | 'running';

export default function App() {
  const [domains, setDomains] = useState('example.com');
  const [phase, setPhase] = useState<Phase>('checking');
  const [message, setMessage] = useState('Starting…');
  const pendingDomains = useRef<string[] | null>(null);
  const retrying = useRef(false);
  const [vpnError, setVpnError] = useState<string | null>(null);

  const attemptStart = useCallback(async (list: string[]) => {
    if (retrying.current) return;
    retrying.current = true;
    try {
      const ok = await startBlocking(list);
      if (ok) {
        setPhase('running');
        setMessage(`Enforcing: ON — blocking ${list.join(', ') || '(no domains)'}`);
        Alert.alert('Enforcement started', list.join(', ') || '(no domains)');
        // The tunnel is established asynchronously; surface any failure so we
        // never show a false "ON" that isn't actually blocking.
        setTimeout(async () => {
          const err = await lastConsentError().catch(() => null);
          if (err) {
            setPhase('ready');
            setMessage(`Enforcement error: ${err}`);
            Alert.alert('Enforcement error', err);
          }
        }, 2000);
      } else {
        setPhase('waiting');
        setMessage('Waiting for VPN permission…');
      }
    } catch (e) {
      // Hard failure (e.g. a domain won't resolve): clear the pending list so
      // the poller doesn't retry every 1.5s forever.
      pendingDomains.current = null;
      setPhase('ready');
      setMessage(`Start failed: ${String(e)}`);
      Alert.alert('Start failed', String(e));
    } finally {
      retrying.current = false;
    }
  }, []);

  const checkAndResume = useCallback(async () => {
    if (phase === 'running') return; // don't downgrade an active enforcement
    const has = await hasVpnConsent().catch(() => false);
    if (has && pendingDomains.current) {
      const list = pendingDomains.current;
      pendingDomains.current = null;
      await attemptStart(list);
    } else if (!has && !pendingDomains.current) {
      setPhase('checking');
      setMessage('VPN: needs permission');
    } else if (!has) {
      // Consent dialog is up; keep the waiting prompt rather than nagging.
      setPhase('waiting');
      setMessage('Waiting for VPN permission…');
    } else {
      setPhase('ready');
      setMessage('VPN: ready');
    }
  }, [attemptStart]);

  useEffect(() => {
    checkAndResume();

    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') checkAndResume();
    });

    // Poll while waiting for consent — the system VPN dialog does not always
    // produce a reliable AppState transition back to the app.
    const poll = setInterval(() => {
      if (phase === 'waiting' && pendingDomains.current) {
        checkAndResume();
      }
    }, 1500);

    return () => {
      sub.remove();
      clearInterval(poll);
    };
  }, [phase, checkAndResume]);

  // While waiting for the system prompt, surface any launch failure so the
  // user is never silently stuck with a bare "Waiting" message.
  useEffect(() => {
    if (phase !== 'waiting') {
      setVpnError(null);
      return;
    }
    let alive = true;
    const iv = setInterval(async () => {
      const err = await lastConsentError().catch(() => null);
      if (alive && err) setVpnError(err);
    }, 1500);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [phase]);

  async function retryConsent() {
    const list = pendingDomains.current ?? domains.split(',').map((d) => d.trim()).filter(Boolean);
    pendingDomains.current = list;
    setVpnError(null);
    setPhase('waiting');
    setMessage('Waiting for the Android VPN permission dialog…');
    await attemptStart(list);
  }

  async function onStart() {
    const list = domains.split(',').map((d) => d.trim()).filter(Boolean);
    pendingDomains.current = list;
    setPhase('waiting');
    setMessage('Waiting for VPN permission…');
    await attemptStart(list);
  }

  async function onStop() {
    try {
      await stopBlocking();
      setPhase('ready');
      setMessage('Enforcement stopped');
      Alert.alert('Enforcement stopped');
    } catch (e) {
      Alert.alert('Stop failed', String(e));
    }
  }

  const statusColor = phase === 'running' ? '#4ade80' : phase === 'waiting' ? '#fbbf24' : '#00bcd4';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Digital Guardian</Text>
      <Text style={[styles.status, { color: statusColor }]}>{message}</Text>
      <Text style={styles.state}>{phase === 'running' ? 'Enforcing: ON' : 'Enforcing: OFF'}</Text>
      <TextInput
        style={styles.input}
        placeholder="Comma-separated blocked domains"
        value={domains}
        onChangeText={setDomains}
        autoCapitalize="none"
      />
      <View style={styles.row}>
        <Button title="Start enforcement" onPress={onStart} disabled={phase === 'running'} />
        <Button title="Stop enforcement" onPress={onStop} disabled={phase !== 'running'} />
      </View>
      {phase === 'waiting' && (
        <View style={styles.row}>
          {vpnError ? (
            <View>
              <Text style={styles.error}>
                The Android VPN permission prompt did not appear.{'\n'}{vpnError}
              </Text>
              <View style={styles.row}>
                <Button title="Try again" onPress={retryConsent} />
                <Button title="Open VPN settings" onPress={async () => { await openVpnSettings(); }} />
              </View>
            </View>
          ) : (
            <Button title="Open VPN settings" onPress={async () => { await openVpnSettings(); }} />
          )}
        </View>
      )}
      <Text style={styles.hint}>
        Blocks the resolved IPs of the listed domains. Other traffic keeps working. No sync yet.{'\n'}
        If the Android permission prompt never shows, use "Try again" or "Open VPN settings".
      </Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a2540', alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: '#fff', fontSize: 24, fontWeight: '700', marginBottom: 8 },
  status: { color: '#00bcd4', fontSize: 16, marginBottom: 4 },
  error: { color: '#f87171', fontSize: 13, textAlign: 'center', marginBottom: 8 },
  state: { color: '#fff', fontSize: 14, marginBottom: 24 },
  input: {
    width: '100%', backgroundColor: '#fff', borderRadius: 8, padding: 12,
    color: '#0a2540', marginBottom: 16,
  },
  row: { width: '100%', gap: 8, marginBottom: 16 },
  hint: { color: '#9fb3c8', fontSize: 12, textAlign: 'center' },
});
