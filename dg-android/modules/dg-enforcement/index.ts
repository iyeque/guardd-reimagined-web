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

export function openVpnSettings(): Promise<boolean> {
  return Native.openVpnSettings();
}

export function openAccessibilitySettings(): Promise<boolean> {
  return Native.openAccessibilitySettings();
}

export function lastConsentError(): Promise<string | null> {
  return Native.lastConsentError();
}

export function lastError(): Promise<string | null> {
  return Native.lastError();
}

export function checkVpnConflict(): Promise<string> {
  return Native.checkVpnConflict();
}
