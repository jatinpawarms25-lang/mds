import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.apextmds.app',
  appName: 'ApexMDS',
  webDir: 'dist',
  backgroundColor: '#090d16',
  android: {
    allowMixedContent: true,
  },
  ios: {
    contentInset: 'always',
  },
  server: {
    // Served from the bundled dist/ folder. No remote URL, so the app
    // works fully offline; Supabase sync still needs internet when available.
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      launchAutoHide: true,
      backgroundColor: '#090d16',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#090d16',
    },
    Keyboard: {
      resizeOnFullScreen: true,
    },
  },
};

export default config;
