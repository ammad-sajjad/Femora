import 'package:femora/models/app_lock.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('turning the lock on needs her fingerprint or PIN once, and is remembered', () async {
    final asked = <String>[];
    final lock = AppLock(authenticate: (r) async {
      asked.add(r);
      return true;
    }, supported: () async => true);
    await lock.load();
    expect(lock.enabled, isFalse);
    expect(await lock.setEnabled(true), isNull);
    expect(asked, hasLength(1));
    expect(lock.enabled, isTrue);
    expect(lock.locked, isFalse); // she is using it right now

    final next = AppLock(authenticate: (_) async => true, supported: () async => true);
    await next.load();
    expect(next.enabled, isTrue);
    expect(next.locked, isTrue); // locked from the moment the app opens
    expect(await next.unlock(), isNull);
    expect(next.locked, isFalse);
  });

  test('a phone with no screen lock is told how to set one, and the lock stays off', () async {
    final lock = AppLock(authenticate: (_) async => true, supported: () async => false);
    await lock.load();
    expect(await lock.setEnabled(true), AppLock.noScreenLock);
    expect(lock.enabled, isFalse);
  });

  test('a wrong finger or a cancel keeps it locked', () async {
    SharedPreferences.setMockInitialValues({'app_lock_v1': true});
    final lock = AppLock(authenticate: (_) async => false, supported: () async => true);
    await lock.load();
    expect(await lock.unlock(), '');
    expect(lock.locked, isTrue);
  });

  test('it locks again only after 30 seconds away', () async {
    var t = DateTime(2026, 12, 12, 10);
    final lock = AppLock(authenticate: (_) async => true, supported: () async => true, now: () => t);
    await lock.load();
    await lock.setEnabled(true);
    lock.paused();
    t = t.add(const Duration(seconds: 10));
    lock.resumed();
    expect(lock.locked, isFalse); // a quick look at a message
    lock.paused();
    t = t.add(const Duration(seconds: 31));
    lock.resumed();
    expect(lock.locked, isTrue);
  });

  test('if the phone screen lock was removed later, she is not shut out of her records', () async {
    SharedPreferences.setMockInitialValues({'app_lock_v1': true});
    final lock = AppLock(authenticate: (_) async => true, supported: () async => false);
    await lock.load();
    expect(lock.locked, isTrue);
    expect(await lock.unlock(), isNull);
    expect(lock.locked, isFalse);
    expect(lock.enabled, isFalse);
  });
}
