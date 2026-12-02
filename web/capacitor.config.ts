import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bonagri.app',
  appName: 'BonAgri',
  webDir: 'public',
  server: {
    url: 'https://bonagri-web.onrender.com',
    cleartext: true,
    androidScheme: 'https',
    errorPath: 'offline.html'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 3000,
      launchAutoHide: true,
      backgroundColor: '#0f3d23',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER',
      showSpinner: false
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0f3d23'
    }
  },
  android: {
    allowMixedContent: true,
    captureInput: false
  }
};

export default config;
