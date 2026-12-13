import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:timezone/data/latest_all.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;

/// Schedules Femora's local notifications (Android / iOS only): the monthly self-exam reminder, and the period,
/// fertile-window, daily-log and medication reminders. Nothing is sent to any server.
class ReminderService {
  static const _selfExamId = 3001;
  static const _testId = 3999;
  static const _hour = 10;

  /// Small status-bar icon: Android draws only its silhouette, so it must be a one-colour drawable, not the
  /// full-colour launcher icon (which shows as a blank square on many phones).
  static const _icon = 'ic_stat_femora';

  /// Android fixes a channel's importance the first time it is created, and the first channels were made at
  /// default importance (no pop-up, easy to miss). New ids give every phone the high-importance version.
  static const _channelVersion = '_v2';
  static const _oldChannels = ['self_exam', 'period', 'fertility', 'daily_log', 'medication'];

  final _plugin = FlutterLocalNotificationsPlugin();
  bool _ready = false;

  bool get isSupported =>
      !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);

  Future<void> _init() async {
    if (_ready) return;
    tz_data.initializeTimeZones();
    try {
      tz.setLocalLocation(tz.getLocation((await FlutterTimezone.getLocalTimezone()).identifier));
    } catch (_) {
      // Unknown zone id: stays on UTC, so the reminder may arrive a few hours off
    }
    await _plugin.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings(_icon),
        iOS: DarwinInitializationSettings(
          requestAlertPermission: false,
          requestBadgePermission: false,
          requestSoundPermission: false,
        ),
      ),
    );
    final android = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    for (final id in _oldChannels) {
      try {
        await android?.deleteNotificationChannel(channelId: id);
      } catch (_) {}
    }
    _ready = true;
  }

  static AndroidNotificationDetails _android(String channel, String channelName, {String? description}) =>
      AndroidNotificationDetails(
        '$channel$_channelVersion',
        channelName,
        channelDescription: description,
        icon: _icon,
        importance: Importance.high,
        priority: Priority.high,
        // Private: on a locked screen Android shows only "Femora" and hides the text ("Period coming up" is
        // nobody else's business on a shared or borrowed phone).
        visibility: NotificationVisibility.private,
      );

  /// Exact timing when the phone allows it (Android 12+ may not); otherwise Android may deliver a little late.
  Future<AndroidScheduleMode> _mode() async {
    final android = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    try {
      if (android != null && (await android.canScheduleExactNotifications() ?? false)) {
        return AndroidScheduleMode.exactAllowWhileIdle;
      }
    } catch (_) {}
    return AndroidScheduleMode.inexactAllowWhileIdle;
  }

  /// Shows a notification straight away so she can see that reminders reach her phone.
  /// Returns false when notifications aren't supported or were not allowed.
  Future<bool> showTest({required String title, required String body}) async {
    if (!isSupported) return false;
    try {
      await _init();
      if (!await _requestPermission()) return false;
      await _plugin.show(
        id: _testId,
        title: title,
        body: body,
        notificationDetails: NotificationDetails(
          android: _android('test', 'Test notifications'),
          iOS: const DarwinNotificationDetails(),
        ),
      );
      return true;
    } catch (e) {
      debugPrint('Could not show test notification: $e');
      return false;
    }
  }

  /// Asks for permission, then repeats a reminder every month on [day] at 10:00.
  /// Returns false when notifications aren't supported or were not allowed.
  Future<bool> scheduleMonthly({required int day}) async {
    if (!isSupported) return false;
    try {
      await _init();
      if (!await _requestPermission()) return false;
      final now = tz.TZDateTime.now(tz.local);
      var first = tz.TZDateTime(tz.local, now.year, now.month, day, _hour);
      if (!first.isAfter(now)) first = tz.TZDateTime(tz.local, now.year, now.month + 1, day, _hour);
      await _plugin.zonedSchedule(
        id: _selfExamId,
        scheduledDate: first,
        title: 'Time for your monthly self-exam',
        body: 'It takes about 3 minutes. Open Femora for the step-by-step guide.',
        notificationDetails: NotificationDetails(
          android: _android('self_exam', 'Self-exam reminders', description: 'Monthly breast self-examination reminder'),
          iOS: const DarwinNotificationDetails(),
        ),
        androidScheduleMode: await _mode(),
        matchDateTimeComponents: DateTimeComponents.dayOfMonthAndTime,
      );
      return true;
    } catch (e) {
      debugPrint('Could not schedule self-exam reminder: $e');
      return false;
    }
  }

  Future<void> cancel() async {
    if (!isSupported) return;
    try {
      await _init();
      await _plugin.cancel(id: _selfExamId);
    } catch (e) {
      debugPrint('Could not cancel self-exam reminder: $e');
    }
  }


  /// Asks for permission to show notifications. Returns false when unsupported or refused.
  Future<bool> ensurePermission() async {
    if (!isSupported) return false;
    try {
      await _init();
      return await _requestPermission();
    } catch (e) {
      debugPrint('Could not ask for notification permission: $e');
      return false;
    }
  }

  /// Schedules one notification for the local wall-clock time [when]; repeats every day at that time when [repeatDaily].
  Future<bool> scheduleAt({
    required int id,
    required String channel,
    required String channelName,
    required String title,
    required String body,
    required DateTime when,
    bool repeatDaily = false,
  }) async {
    if (!isSupported) return false;
    try {
      await _init();
      await _plugin.zonedSchedule(
        id: id,
        scheduledDate: tz.TZDateTime(tz.local, when.year, when.month, when.day, when.hour, when.minute),
        title: title,
        body: body,
        notificationDetails: NotificationDetails(
          android: _android(channel, channelName),
          iOS: const DarwinNotificationDetails(),
        ),
        androidScheduleMode: await _mode(),
        matchDateTimeComponents: repeatDaily ? DateTimeComponents.time : null,
      );
      return true;
    } catch (e) {
      debugPrint('Could not schedule reminder $id: $e');
      return false;
    }
  }

  /// Cancels the reminders with these ids.
  Future<void> cancelIds(Iterable<int> ids) async {
    if (!isSupported) return;
    try {
      await _init();
      for (final id in ids) {
        await _plugin.cancel(id: id);
      }
    } catch (e) {
      debugPrint('Could not cancel reminders: $e');
    }
  }

  Future<bool> _requestPermission() async {
    final android = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    if (android != null) return await android.requestNotificationsPermission() ?? false;
    final ios = _plugin.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>();
    return await ios?.requestPermissions(alert: true, sound: true) ?? false;
  }
}
