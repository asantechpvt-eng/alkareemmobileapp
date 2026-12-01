import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.alkareem.cashcarry',
  appName: 'Al-Kareem Cash & Carry',
  webDir: 'www',
  server: {
    // Remote-URL shell: the app loads the live store. Website update = app update.
    // Orders placed in the app land in the same website admin.
    url: 'https://alkareemcashandcarry.vercel.app',
    allowNavigation: ['alkareemcashandcarry.vercel.app'],
  },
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
  },
};

export default config;
