import { requireNativeModule } from 'expo-modules-core';

const Native = requireNativeModule('DgEnforcement');

export function hasVpnConsent(): Promise<boolean> {
  return Native.hasVpnConsent();
}

export function startBlocking(domains: string[]): Promise<boolean> {
  return Native.startBlocking(domains);
}

export function stopBlocking(): Promise<boolean> {
  return Native.stopBlocking();
}

export function setBlockedApps(apps: string[]): Promise<boolean> {
  return Native.setBlockedApps(apps);
}
