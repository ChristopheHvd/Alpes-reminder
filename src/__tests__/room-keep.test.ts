import app from '../../app.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { addRule } = require('../../plugins/with-room-keep');

test('the release build keeps the Room database constructor WorkManager needs at launch', () => {
  const once = addRule('# rules\n');
  expect(once).toContain('-keep class * extends androidx.room.RoomDatabase { <init>(); }');
  expect(addRule(once)).toBe(once);
  expect(app.expo.plugins).toContain('./plugins/with-room-keep');
});
