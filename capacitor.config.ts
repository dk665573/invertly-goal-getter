
import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.invertly.goaltracker',
  appName: 'Inverso',
  webDir: 'dist',
  // Remove server.url to use bundled build instead of remote server
  plugins: {
    Purchases: {
      // RevenueCat configuration - update with your actual API keys
      ios: "YOUR_IOS_API_KEY_HERE",
      android: "YOUR_ANDROID_API_KEY_HERE",
    },
    GoogleAuth: {
      scopes: ['profile', 'email'],
      serverClientId: 'YOUR_GOOGLE_CLIENT_ID_HERE',
      forceCodeForRefreshToken: true,
    },
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#ffffff',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#ffffff'
    },
    Keyboard: {
      resize: 'body',
      style: 'dark',
      resizeOnFullScreen: true
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert']
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#3B82F6',
      sound: 'default',
      requestPermissions: true,
      scheduleOn: 'trigger',
      androidChannel: 'habit-reminders'
    }
  },
  ios: {
    minVersion: '13.0',
    contentInset: 'automatic'
  },
  android: {
    minSdkVersion: 24,
    compileSdkVersion: 34,
    targetSdkVersion: 34,
    buildOptions: {
      keystorePath: undefined,
      keystorePassword: undefined,
      keystoreAlias: undefined,
      keystoreAliasPassword: undefined,
      releaseType: 'APK'
    },
    allowMixedContent: true,
    permissions: [
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.SCHEDULE_EXACT_ALARM',
      'android.permission.USE_EXACT_ALARM',
      'android.permission.VIBRATE',
      'android.permission.WAKE_LOCK',
      'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
      'android.permission.DISABLE_KEYGUARD',
      'android.permission.RECEIVE_BOOT_COMPLETED'
    ]
  }
};

export default config;
