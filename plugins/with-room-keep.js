const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

// WorkManager (expo-background-task) creates its Room database by reflection. The keep rule
// shipped with Room 2.6 names the class only, so R8 drops the constructor and the release
// build crashes at launch.
const RULE = '-keep class * extends androidx.room.RoomDatabase { <init>(); }';

const addRule = (src) => (src.includes(RULE) ? src : `${src.trimEnd()}\n\n${RULE}\n`);

module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      fs.writeFileSync(file, addRule(fs.readFileSync(file, 'utf8')));
      return cfg;
    },
  ]);
module.exports.addRule = addRule;
