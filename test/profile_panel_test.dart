import 'package:femora/models/app_lock.dart';
import 'package:femora/models/auth_state.dart';
import 'package:femora/models/chat_state.dart';
import 'package:femora/models/health_store.dart';
import 'package:femora/models/models.dart';
import 'package:femora/models/reminders.dart';
import 'package:femora/models/self_exam.dart';
import 'package:femora/screens/home_dashboard_screen.dart';
import 'package:femora/services/auth_service.dart';
import 'package:femora/widgets/profile_panel.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fake_auth.dart';
import 'fake_reminders.dart';

final _now = DateTime(2026, 9, 20, 9, 30);

Future<(HealthStore, FakeAuth)> _open(WidgetTester tester, {AppUser? user, AppLock? lock}) async {
  tester.view.physicalSize = const Size(1170, 2532);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  final store = HealthStore()
    ..now = (() => _now)
    ..profile = HealthProfile(name: 'Ayesha Khan', age: 27, heightCm: 162, weightKg: 68, onboarded: true);
  final fake = FakeAuth(signedInAs: user);
  await tester.pumpWidget(MultiProvider(
    providers: [
      ChangeNotifierProvider.value(value: AppState()..now = (() => _now)),
      ChangeNotifierProvider.value(value: store),
      ChangeNotifierProvider.value(value: SelfExamState(reminders: Recorder())),
      ChangeNotifierProvider.value(value: ChatState()),
      ChangeNotifierProvider.value(value: AuthState(service: fake)),
      ChangeNotifierProvider.value(value: RemindersState(service: Recorder())),
      if (lock != null) ChangeNotifierProvider.value(value: lock),
    ],
    child: const MaterialApp(home: HomeDashboardScreen()),
  ));
  await tester.pumpAndSettle();
  return (store, fake);
}

/// Scrolls the profile panel (by dragging it, as she would) until [key] is on screen.
Future<void> _scrollPanelTo(WidgetTester tester, String key) async {
  final list = find.descendant(of: find.byKey(const Key('profile_panel')), matching: find.byType(Scrollable)).first;
  await tester.dragUntilVisible(find.byKey(Key(key)), list, const Offset(0, -150));
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('initials, never a stock photo', () {
    expect(ProfileAvatar.initials('Ayesha Khan'), 'AK');
    expect(ProfileAvatar.initials('  ayesha  '), 'A');
    expect(ProfileAvatar.initials(''), '');
    expect(ProfileAvatar.initials('عائشہ خان'), 'عخ');
  });

  testWidgets('tapping the avatar opens the panel with her name, account and details', (tester) async {
    await _open(tester, user: const AppUser(id: 'u1', email: 'ayesha@gmail.com'));
    expect(find.text('AK'), findsOneWidget);
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('profile_panel')), findsOneWidget);
    expect(find.byKey(const Key('profile_name')), findsOneWidget);
    expect(find.text('ayesha@gmail.com'), findsOneWidget);
    expect(find.text('27 years  ·  BMI 25.9'), findsOneWidget);
    for (final k in ['profile_edit', 'profile_dashboard', 'profile_doctor', 'profile_report', 'profile_heart', 'profile_reminders', 'profile_delete', 'profile_sign_out']) {
      expect(find.byKey(Key(k)), findsOneWidget, reason: k);
    }
  });

  testWidgets('the language can be switched from the panel', (tester) async {
    final (store, _) = await _open(tester);
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('اردو'));
    await tester.pumpAndSettle();
    expect(store.profile.language, 'ur');
    expect(find.text('پروفائل میں ترمیم'), findsOneWidget);
  });

  testWidgets('a link opens its screen and closes the panel', (tester) async {
    await _open(tester);
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('profile_doctor')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('profile_panel')), findsNothing);
    expect(find.text('Show my doctor'), findsOneWidget);
  });

  testWidgets('sign out signs out', (tester) async {
    final (_, fake) = await _open(tester, user: const AppUser(id: 'u1', email: 'a@gmail.com'));
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    await _scrollPanelTo(tester, 'profile_sign_out');
    await tester.tap(find.byKey(const Key('profile_sign_out')));
    await tester.pumpAndSettle();
    expect(fake.current, isNull);
  });

  testWidgets('delete all my data asks first, then clears everything', (tester) async {
    final (store, _) = await _open(tester);
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    await _scrollPanelTo(tester, 'profile_delete');
    await tester.tap(find.byKey(const Key('profile_delete')));
    await tester.pumpAndSettle();
    expect(find.text('Delete everything?'), findsOneWidget);
    await tester.tap(find.byKey(const Key('profile_delete_confirm')));
    await tester.pumpAndSettle();
    expect(store.profile.name, isEmpty);
  });

  Future<void> openPanelAt(WidgetTester tester, String key) async {
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    await _scrollPanelTo(tester, key);
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  testWidgets('delete my account asks first, deletes the account, then erases her data', (tester) async {
    final (store, fake) = await _open(tester, user: const AppUser(id: 'u1', email: 'a@gmail.com'));
    await openPanelAt(tester, 'profile_delete_account');
    expect(find.text('Delete your account?'), findsOneWidget);
    await tester.tap(find.byKey(const Key('profile_delete_account_confirm')));
    await tester.pumpAndSettle();
    expect(fake.calls, contains('deleteAccount'));
    expect(fake.current, isNull);
    expect(store.profile.name, isEmpty);
  });

  testWidgets('if the account cannot be deleted (offline), her data is kept and she is told', (tester) async {
    final (store, fake) = await _open(tester, user: const AppUser(id: 'u1', email: 'a@gmail.com'));
    fake.failDelete = 'No connection. Please check your internet and try again.';
    await openPanelAt(tester, 'profile_delete_account');
    await tester.tap(find.byKey(const Key('profile_delete_account_confirm')));
    await tester.pumpAndSettle();
    expect(find.text('No connection. Please check your internet and try again.'), findsOneWidget);
    expect(fake.current, isNotNull);
    expect(store.profile.name, 'Ayesha Khan');
  });

  testWidgets('a guest has no account to delete', (tester) async {
    await _open(tester, user: const AppUser(id: 'anon1', isGuest: true));
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('profile_delete_account')), findsNothing);
  });

  testWidgets('a guest signing out chooses to keep her data for her next account', (tester) async {
    final (store, fake) = await _open(tester, user: const AppUser(id: 'anon1', isGuest: true));
    await openPanelAt(tester, 'profile_sign_out');
    expect(find.text('Keep what you saved?'), findsOneWidget);
    await tester.tap(find.byKey(const Key('guest_sign_out_keep')));
    await tester.pumpAndSettle();
    expect(fake.current, isNull);
    expect(store.profile.name, 'Ayesha Khan'); // kept, to move to her account
    expect((await SharedPreferences.getInstance()).getString('guest_carry_v1'), 'anon1');
  });

  testWidgets('a guest can instead erase her data as she signs out', (tester) async {
    final (store, fake) = await _open(tester, user: const AppUser(id: 'anon1', isGuest: true));
    await openPanelAt(tester, 'profile_sign_out');
    await tester.tap(find.byKey(const Key('guest_sign_out_erase')));
    await tester.pumpAndSettle();
    expect(fake.current, isNull);
    expect(store.profile.name, isEmpty);
    expect((await SharedPreferences.getInstance()).getString('guest_carry_v1'), isNull);
  });

  testWidgets('the privacy policy opens from the panel', (tester) async {
    await _open(tester, user: const AppUser(id: 'u1', email: 'a@gmail.com'));
    await openPanelAt(tester, 'profile_privacy');
    expect(find.byKey(const Key('privacy_policy')), findsOneWidget);
    expect(find.text('In short'), findsOneWidget);
  });

  testWidgets('the app lock is turned on from the panel after her fingerprint', (tester) async {
    final lock = AppLock(authenticate: (_) async => true, supported: () async => true);
    await _open(tester, user: const AppUser(id: 'u1', email: 'a@gmail.com'), lock: lock);
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    await _scrollPanelTo(tester, 'profile_app_lock');
    await tester.tap(find.byKey(const Key('profile_app_lock')));
    await tester.pumpAndSettle();
    expect(lock.enabled, isTrue);
  });

  testWidgets('a phone without a screen lock is told to set one', (tester) async {
    final lock = AppLock(authenticate: (_) async => true, supported: () async => false);
    await _open(tester, user: const AppUser(id: 'u1', email: 'a@gmail.com'), lock: lock);
    await tester.tap(find.byKey(const Key('header_avatar')));
    await tester.pumpAndSettle();
    await _scrollPanelTo(tester, 'profile_app_lock');
    await tester.tap(find.byKey(const Key('profile_app_lock')));
    await tester.pumpAndSettle();
    expect(lock.enabled, isFalse);
    expect(find.text(AppLock.noScreenLock), findsOneWidget);
  });

  testWidgets('the bell opens the reminders', (tester) async {
    await _open(tester);
    await tester.tap(find.byKey(const Key('header_reminders')));
    await tester.pumpAndSettle();
    expect(find.text('Reminders'), findsWidgets);
  });
}
