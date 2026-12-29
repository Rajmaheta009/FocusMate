import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const BATTERY_ALERT_CHANNEL_ID = 'focusmate_battery_alerts';
export const APP_LIMIT_CHANNEL_ID = 'focusmate_app_limits';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(BATTERY_ALERT_CHANNEL_ID, {
      name: 'Smart Battery Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 150, 300, 150, 450],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      sound: 'default',
    });
    await Notifications.setNotificationChannelAsync(APP_LIMIT_CHANNEL_ID, {
      name: 'App Limit Warnings',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 220, 120, 220],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      sound: 'default',
    });
  } catch {
    // Channels may already exist or not be supported on current environment
  }
}

export async function requestAppNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function sendLocalNotification(
  title: string,
  body: string,
  channelId: string = BATTERY_ALERT_CHANNEL_ID
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId }
          : null,
    });
    return true;
  } catch {
    return false;
  }
}
