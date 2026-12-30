import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Button, StyleSheet, Text, View, TextInput, Alert, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { hasVpnConsent, startBlocking, stopBlocking, openVpnSettings, openAccessibilitySettings, setBlockedApps, lastConsentError, lastError, checkVpnConflict } from './modules/dg-enforcement';

type Phase = 'onboarding' | 'checking' | 'conflict' | 'ready' | 'waiting' | 'running';

export default function App() {
  const [domains, setDomains] = useState('example.com');
  const [blockedApps, setBlockedAppsText] = useState('');
  const [phase, setPhase] = useState<Phase>('onboarding');
  const [message, setMessage] = useState('');
  const [vpnError, setVpnError] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const pendingDomains = useRef<string[] | null>(null);
  const retrying = useRef(false);
  // Set when the user taps "I've disconnected it" so the conflict gate does not
  // block them again on the very next start attempt.
  const conflictAcknowledged = useRef(false);

  useEffect(() => {
      // Hide the splash once the first screen has rendered.
      SplashScreen.hideAsync().catch(() => {});
    }, []);

    // Push blocked-apps to native on every edit (debounced) so the accessibility
    // guard reflects the latest list even before "Start enforcement" is tapped.
    useEffect(() => {
      const appList = blockedApps.split(',').map((p) => p.trim()).filter(Boolean);
      const t = setTimeout(() => {
        setBlockedApps(appList).catch(() => {});
      }, 400);
      return () => clearTimeout(t);
    }, [blockedApps]);

  const attemptStart = useCallback(async (list: string[]) => {
    if (retrying.current) return;
    retrying.current = true;
    setVpnError(null);
    try {
      const ok = await startBlocking(list);
      if (ok) {
        setPhase('running');
        setMessage('Enforcing: ON — blocking ' + (list.join(', ') || '(no domains)'));
        Alert.alert('Enforcement started', list.join(', ') || '(no domains)');
        setTimeout(async () => {
          const err = (await lastError().catch(() => null)) ?? (await lastConsentError().catch(() => null));
          if (err) {
            setPhase('ready');
            setMessage('Enforcement error: ' + err);
            Alert.alert('Enforcement error', err);
          }
        }, 2000);
      } else {
        setPhase('waiting');
        setMessage('Waiting for the Android VPN permission dialog...');
      }
    } catch (e) {
      pendingDomains.current = null;
      setPhase('ready');
      setMessage('Start failed: ' + String(e));
      Alert.alert('Start failed', String(e));
    } finally {
      retrying.current = false;
    }
  }, []);

  const checkAndResume = useCallback(async () => {
    if (phase === 'running') return;
    const has = await hasVpnConsent().catch(() => false);
    if (has && pendingDomains.current) {
      const list = pendingDomains.current;
      pendingDomains.current = null;
      await attemptStart(list);
    } else if (!has && !pendingDomains.current) {
      setPhase('ready');
      setMessage('VPN: needs permission');
    } else if (!has) {
      setPhase('waiting');
      setMessage('Waiting for the Android VPN permission dialog...');
    } else {
      setPhase('ready');
      setMessage('VPN: ready');
    }
  }, [attemptStart, phase]);

  useEffect(() => {
    checkAndResume();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') checkAndResume();
    });
    const poll = setInterval(() => {
      if (phase === 'waiting' && pendingDomains.current) checkAndResume();
    }, 1500);
    return () => { sub.remove(); clearInterval(poll); };
  }, [phase, checkAndResume]);

  useEffect(() => {
    if (phase !== 'waiting') { setVpnError(null); return; }
    let alive = true;
    const iv = setInterval(async () => {
      const err = await lastConsentError().catch(() => null);
      if (alive && err) setVpnError(err);
    }, 1500);
    return () => { alive = false; clearInterval(iv); };
  }, [phase]);

  async function retryConsent() {
    const list = pendingDomains.current ?? domains.split(',').map((d) => d.trim()).filter(Boolean);
    pendingDomains.current = list;
    setVpnError(null);
    setPhase('waiting');
    setMessage('Waiting for the Android VPN permission dialog...');
    await attemptStart(list);
  }

  async function onStart() {
    setConflictMsg(null);
    if (!conflictAcknowledged.current) {
      const conflict = await checkVpnConflict().catch(() => '');
      if (conflict) {
        setConflictMsg(conflict);
        setPhase('conflict');
        return;
      }
    }
    conflictAcknowledged.current = false;
    // Push the blocked-app list to native storage so the accessibility guard
    // knows which app launches to gate.
    const appList = blockedApps.split(',').map((p) => p.trim()).filter(Boolean);
    await setBlockedApps(appList).catch(() => {});
    const list = domains.split(',').map((d) => d.trim()).filter(Boolean);
    pendingDomains.current = list;
    setPhase('waiting');
    setMessage('Waiting for the Android VPN permission dialog...');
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

  function goToReady() {
    conflictAcknowledged.current = true;
    setPhase('ready');
    setMessage('VPN: ready');
  }

  const statusColor = phase === 'running' ? '#4ade80' : phase === 'waiting' ? '#fbbf24' : phase === 'conflict' ? '#f87171' : '#00bcd4';

  if (phase === 'onboarding') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Digital Guardian</Text>
        <Text style={styles.subtitle}>Phone Enforcement</Text>
        <View style={styles.card}>
          <Text style={styles.onboardTitle}>How it works</Text>
          <Text style={styles.onboardText}>
            To block websites on your phone, Digital Guardian uses Android's built-in VPN feature.
            This lets the app see network traffic and drop connections to the sites you choose,
            while everything else keeps working normally.
          </Text>
          <Text style={styles.onboardTitle}>What you'll see</Text>
          <Text style={styles.onboardText}>
            When you tap "Start enforcement" below, Android will show a system prompt:
            "Digital Guardian would like to set up a VPN connection." Tap Allow.
          </Text>
          <Text style={styles.onboardTitle}>Important</Text>
          <Text style={styles.onboardText}>
            Only one VPN can run at a time. If you have another VPN app active,
            please disconnect it first - otherwise the prompt won't appear.
          </Text>
        </View>
        <View style={styles.primaryButtonWrap}><Button title="Start enforcement" onPress={onStart} /></View>
        <StatusBar style="auto" />
      </View>
    );
  }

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
        editable={phase !== 'running'}
      />

      <TextInput
        style={styles.input}
        placeholder="Blocked app packages (comma-separated)"
        value={blockedApps}
        onChangeText={setBlockedAppsText}
        autoCapitalize="none"
        editable={phase !== 'running'}
      />

      {phase === 'conflict' && (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Another VPN is active</Text>
          <Text style={styles.errorText}>{conflictMsg}</Text>
          <View style={styles.row}>
            <Button title="Open VPN settings" onPress={async () => { await openVpnSettings(); }} />
            <Button title="I've disconnected it" onPress={goToReady} />
          </View>
        </View>
      )}

      <View style={styles.row}>
        <Button title="Start enforcement" onPress={onStart} disabled={phase === 'running' || phase === 'waiting' || phase === 'conflict'} />
        <Button title="Stop enforcement" onPress={onStop} disabled={phase !== 'running'} />
        <Button title="App guard settings" onPress={async () => { await openAccessibilitySettings(); }} />
      </View>

      {phase === 'waiting' && (
        <View style={styles.row}>
          {vpnError ? (
            <View>
              <Text style={styles.error}>
                The Android VPN permission prompt did not appear.
{vpnError}
              </Text>
              <View style={styles.row}>
                <Button title="Try again" onPress={retryConsent} />
                <Button title="Open VPN settings" onPress={async () => { await openVpnSettings(); }} />
              </View>
            </View>
          ) : (
            <View style={styles.waitingHint}>
              <ActivityIndicator size="small" color="#00bcd4" style={{marginRight: 8}} />
              <Text style={styles.hint}>Waiting for the Android VPN permission dialog...</Text>
            </View>
          )}
        </View>
      )}

      <Text style={styles.hint}>
        Blocks the resolved IPs of the listed domains. Other traffic keeps working. No sync yet.

        If the Android permission prompt never shows, use "Try again" or "Open VPN settings".
      </Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0a2540', alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: '#fff', fontSize: 24, fontWeight: '700', marginBottom: 4 },
  subtitle: { color: '#00bcd4', fontSize: 14, marginBottom: 24 },
  status: { color: '#00bcd4', fontSize: 16, marginBottom: 4 },
  state: { color: '#fff', fontSize: 14, marginBottom: 24 },
  input: { width: '100%', backgroundColor: '#fff', borderRadius: 8, padding: 12, color: '#0a2540', marginBottom: 16 },
  row: { width: '100%', gap: 8, marginBottom: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  hint: { color: '#9fb3c8', fontSize: 12, textAlign: 'center', marginTop: 8 },
  error: { color: '#f87171', fontSize: 13, textAlign: 'center', marginBottom: 8 },
  primaryButtonWrap: { width: '100%', marginBottom: 16 },
  primaryButton: { width: '100%' },
  card: { width: '100%', backgroundColor: '#11304d', borderRadius: 12, padding: 16, marginBottom: 16 },
  onboardTitle: { color: '#00bcd4', fontSize: 14, fontWeight: '600', marginBottom: 6, marginTop: 12 },
  onboardText: { color: '#d0e8f2', fontSize: 13, lineHeight: 20, marginBottom: 4 },
  errorCard: { width: '100%', backgroundColor: '#3d1a1a', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#f87171' },
  errorTitle: { color: '#fca5a5', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  errorText: { color: '#fecaca', fontSize: 13, lineHeight: 20, marginBottom: 12 },
  waitingHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});