import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.alkareem.cashcarry',
  appName: 'Al-Kareem Cash & Carry',
  webDir: 'www',
  android: {
    // HTTPS only — cleartext traffic stays OFF.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#6d0f0f',
      showSpinner: false,
    },
    // Native HTTP layer: the store APIs send no CORS headers, so the app
    // must not rely on browser CORS. CapacitorHttp routes fetch/XHR
    // through the native stack, bypassing CORS entirely.
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
