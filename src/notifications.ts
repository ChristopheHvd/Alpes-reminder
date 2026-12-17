import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { Reminder, State, complete, fmtTime, timeOf, upcoming } from './model';
import { loadState, saveState } from './store';

export const CHANNEL = 'rappels';
export const CATEGORY = 'rappel';
export const ACTION_DONE = 'done';
export const ACTION_SNOOZE = 'snooze';
const TASK = 'rappels-notification-action';
const SYNC_TASK = 'rappels-sync';

type Payload = { reminderId: string; at: number };

export async function setupNotifications(): Promise<boolean> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Rappels',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#1D6B62',
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ACTION_SNOOZE, buttonTitle: 'Reporter', options: { opensAppToForeground: true } },
    { identifier: ACTION_DONE, buttonTitle: 'Fait', options: { opensAppToForeground: false } },
  ]);
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Which occurrence to schedule for a reminder, if any. One reminder never has two notifications
 * in the tray: while the one for its current occurrence is still shown (not done, not snoozed),
 * nothing new is scheduled. Done or snoozed, its due time moves past the shown one and the next
 * occurrence is scheduled again.
 */
export function nextToSchedule(r: Reminder, shownAt: number | undefined, now: number): number | undefined {
  if (shownAt !== undefined && shownAt >= r.due) return undefined;
  return upcoming(r, now, 1)[0];
}

/** Reminder id and occurrence of the notifications currently in the tray. */
async function shownInTray(): Promise<Map<string, number>> {
  const shown = new Map<string, number>();
  for (const n of await Notifications.getPresentedNotificationsAsync().catch(() => [])) {
    const data = dataOf(n.request.content);
    if (data) shown.set(data.reminderId, Math.max(data.at, shown.get(data.reminderId) ?? -Infinity));
  }
  return shown;
}

/**
 * Replaces every scheduled notification with the ones the current state needs. Only the next
 * occurrence of each reminder is scheduled, under the reminder's id: Android replaces a shown
 * notification with the same identifier instead of stacking a second one. The app, the "Fait"
 * action and a periodic background task call this, so the following occurrence is scheduled in turn.
 */
export async function syncNotifications(state: State): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = Date.now();
  const shown = await shownInTray();
  const jobs: Promise<string>[] = [];
  for (const r of state.reminders) {
    const t = nextToSchedule(r, shown.get(r.id), now);
    if (t === undefined) continue;
    const data: Payload = { reminderId: r.id, at: t };
    jobs.push(
      Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: fmtTime(timeOf(t)), data, categoryIdentifier: CATEGORY },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: t, channelId: CHANNEL },
      }),
    );
  }
  await Promise.all(jobs);
}

function dataOf(content: Notifications.NotificationContent): Payload | null {
  // In the Android background task the payload is raw: local notification data arrives as a JSON string.
  const c = content as Notifications.NotificationContent & { dataString?: string };
  let data = c.data as Partial<Payload> | undefined;
  if (!data?.reminderId && c.dataString) {
    try {
      data = JSON.parse(c.dataString);
    } catch {
      return null;
    }
  }
  if (!data?.reminderId || typeof data.at !== 'number') return null;
  return { reminderId: data.reminderId, at: data.at };
}

export function payloadOf(response: Notifications.NotificationResponse): (Payload & { notificationId: string }) | null {
  const data = dataOf(response.notification.request.content);
  return data && { ...data, notificationId: response.notification.request.identifier };
}

/** Applies "Fait" to the stored state. Stale taps (an occurrence already handled) are ignored. */
export function applyDone(state: State, reminderId: string, occurrence: number, now: number): State {
  const r = state.reminders.find((x) => x.id === reminderId);
  if (!r || r.doneAt || occurrence < r.due) return state;
  const { reminder, entry } = complete({ ...r, due: Math.max(r.due, occurrence) }, now);
  entry.prevDue = r.due;
  return {
    ...state,
    reminders: state.reminders.map((x) => (x.id === r.id ? reminder : x)),
    log: [entry, ...state.log],
  };
}

export async function handleDoneInBackground(response: Notifications.NotificationResponse): Promise<void> {
  const p = payloadOf(response);
  if (!p) return;
  const state = applyDone(await loadState(), p.reminderId, p.at, Date.now());
  await saveState(state);
  await Notifications.dismissNotificationAsync(p.notificationId);
  await syncNotifications(state);
}

// Android runs this task when "Fait" is tapped while the app is in the background or closed.
TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data }) => {
  if (data && 'actionIdentifier' in data && data.actionIdentifier === ACTION_DONE) {
    await handleDoneInBackground(data);
  }
});

// Schedules the next occurrences while the app stays closed, once a notification was swiped away.
TaskManager.defineTask(SYNC_TASK, async () => {
  try {
    await syncNotifications(await loadState());
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export function registerBackgroundTask() {
  Notifications.registerTaskAsync(TASK).catch(() => {});
  BackgroundTask.registerTaskAsync(SYNC_TASK, { minimumInterval: 30 }).catch(() => {});
}
