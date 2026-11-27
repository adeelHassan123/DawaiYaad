// Alarm support for Android builds:
// - copies the voice clips in assets/audio into res/raw so notifications and the alarm screen can
//   play them (missing files are skipped, so builds work before the recordings exist);
// - lets the main activity show over the lock screen and wake the screen for full-screen alarms.
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const CLIPS = ['alarm_morning', 'alarm_afternoon', 'alarm_evening', 'alarm_night', 'alarm_generic'];

function findClips(projectRoot) {
  const dir = path.join(projectRoot, 'assets', 'audio');
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir);
  return CLIPS.flatMap((clip) => {
    const file = files.find((f) => f.toLowerCase() === `${clip}.mp3`);
    return file ? [{ clip, source: path.join(dir, file) }] : [];
  });
}

function withAlarmSounds(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const clips = findClips(cfg.modRequest.projectRoot);
      if (clips.length === 0) return cfg;
      const rawDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'raw');
      fs.mkdirSync(rawDir, { recursive: true });
      for (const { clip, source } of clips) {
        fs.copyFileSync(source, path.join(rawDir, `${clip}.mp3`));
      }
      return cfg;
    },
  ]);
}

function withLockScreenActivity(config) {
  return withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity.$['android:showWhenLocked'] = 'true';
    activity.$['android:turnScreenOn'] = 'true';
    return cfg;
  });
}

function withAlarmSupport(config) {
  return withLockScreenActivity(withAlarmSounds(config));
}

withAlarmSupport.CLIPS = CLIPS;
withAlarmSupport.findClips = findClips;

module.exports = withAlarmSupport;
