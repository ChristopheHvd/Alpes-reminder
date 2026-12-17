import { NotificationResponse } from 'expo-notifications';
import { nextToSchedule, payloadOf } from '../notifications';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const response = (content: object) =>
  ({ actionIdentifier: 'done', notification: { request: { identifier: 'r1.5', content } } }) as unknown as NotificationResponse;

describe('payloadOf', () => {
  it('reads data from the foreground listener', () => {
    expect(payloadOf(response({ data: { reminderId: 'r1', at: 5 } }))).toEqual({ reminderId: 'r1', at: 5, notificationId: 'r1.5' });
  });
  it('reads the JSON string sent to the Android background task', () => {
    expect(payloadOf(response({ dataString: '{"reminderId":"r1","at":5}' }))).toEqual({ reminderId: 'r1', at: 5, notificationId: 'r1.5' });
  });
});

describe('nextToSchedule', () => {
  const day = 86400000;
  const base = new Date(2026, 11, 17, 9, 0).getTime();
  const daily = { id: 'r1', title: 'Vitamines', time: '09:00', repeat: { kind: 'daily' as const }, due: base, createdAt: 0 };

  it('schedules nothing while the current occurrence is still in the tray', () => {
    expect(nextToSchedule(daily, base, base + 2 * day)).toBeUndefined();
  });
  it('schedules the next occurrence once the shown one is gone', () => {
    expect(nextToSchedule(daily, undefined, base + 3600000)).toBe(base + day);
  });
  it('schedules again once done or snoozed past the shown occurrence', () => {
    expect(nextToSchedule({ ...daily, due: base + day }, base, base + 3600000)).toBe(base + day);
  });
  it('a past one-off reminder schedules nothing', () => {
    expect(nextToSchedule({ ...daily, repeat: { kind: 'once' } }, undefined, base + 1)).toBeUndefined();
  });
});
