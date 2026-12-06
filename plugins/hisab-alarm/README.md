# hisab-alarm

Local Capacitor plugin for HisabDoot's day-end reminders (Sprint 6, HIS-50..HIS-60).
It lives in this repo because CI generates the `android/` project on every build; `npx cap
sync` adds this module from `node_modules/hisab-alarm` (installed from `file:plugins/hisab-alarm`).

- `Schedule.java`: the rules, pure Java, tested by `ScheduleTest` (`./gradlew :hisab-alarm:testDebugUnitTest`).
- `Scheduler`: arms the next reminder with `AlarmManager.setAlarmClock`; re-armed after restart and time changes.
- `Alarms` / `AlarmActivity`: the ringing notification (alarm stream, chosen tone, 1 minute) and the full-screen page.
- `HisabAlarmPlugin`: JS bridge; typed in `src/lib/alarm.ts`.
