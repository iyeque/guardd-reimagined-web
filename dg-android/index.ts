import { registerRootComponent } from 'expo';
import * as SplashScreen from 'expo-splash-screen';

// Keep the branded splash up until the first frame renders, so the crafted
// splash is actually visible (Android 12+ otherwise swaps it instantly).
SplashScreen.preventAutoHideAsync().catch(() => {});

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// Hide the splash once the root view has laid out at least once.
SplashScreen.hideAsync().catch(() => {});
