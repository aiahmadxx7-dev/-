import type { CapacitorConfig } from '@capacitor/cli';

const PRODUCTION_APP_URL =
  'https://ais-pre-grevaiqqtcpuqpcfgzppeh-556947663162.europe-west2.run.app';

const config: CapacitorConfig = {
  appId: 'kw.injaz.alasima',
  appName: 'إنجـــاز',
  webDir: 'dist',
  server: {
    url: PRODUCTION_APP_URL,
    cleartext: false,
    allowNavigation: [
      'ais-pre-grevaiqqtcpuqpcfgzppeh-556947663162.europe-west2.run.app',
      'accounts.google.com',
      'appleid.apple.com',
      '*.firebaseapp.com',
      '*.googleapis.com',
    ],
  },
  ios: {
    scheme: 'Injaz',
    contentInset: 'automatic',
    allowsLinkPreview: false,
    scrollEnabled: true,
    backgroundColor: '#0f172a',
    preferredContentMode: 'mobile',
  },
};

export default config;
