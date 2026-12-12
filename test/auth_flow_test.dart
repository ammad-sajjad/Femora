import 'package:femora/models/auth_state.dart';
import 'package:femora/models/health_store.dart';
import 'package:femora/screens/auth_screen.dart';
import 'package:femora/services/auth_service.dart';
import 'package:femora/widgets/companion_effects.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fake_auth.dart';

Widget _screen(FakeAuth auth) => ChangeNotifierProvider(
      create: (_) => AuthState(service: auth),
      child: const MaterialApp(home: AuthScreen()),
    );

void _tallScreen(WidgetTester tester) {
  tester.view.physicalSize = const Size(1170, 2532);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    companionAnimations = false; // the glow ring on the logo repeats for ever
  });
  tearDown(() => companionAnimations = true);

  testWidgets('the privacy policy and terms can be read before signing in', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth();
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));
    await tester.ensureVisible(find.byKey(const Key('auth_privacy')));
    await tester.tap(find.byKey(const Key('auth_privacy')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('privacy_policy')), findsOneWidget);
    expect(find.text('Privacy policy and terms'), findsOneWidget);
  });

  testWidgets('signing in sends the email and password she typed', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth();
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.enterText(find.byKey(const Key('auth_email')), 'ayesha@gmail.com');
    await tester.enterText(find.byKey(const Key('auth_password')), 'secret123');
    await tester.tap(find.byKey(const Key('auth_submit')));
    await tester.pumpAndSettle();

    expect(auth.calls, contains('signInWithEmail:ayesha@gmail.com'));
    expect(auth.current?.email, 'ayesha@gmail.com');
  });

  testWidgets('a short password is refused before anything is sent', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth();
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.enterText(find.byKey(const Key('auth_email')), 'ayesha@gmail.com');
    await tester.enterText(find.byKey(const Key('auth_password')), '123');
    await tester.tap(find.byKey(const Key('auth_submit')));
    await tester.pumpAndSettle();

    expect(find.text('Use at least six characters.'), findsOneWidget);
    expect(auth.calls, isEmpty); // nothing left the phone
  });

  testWidgets('registering asks for her name as well', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth();
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.tap(find.byKey(const Key('auth_toggle')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('auth_name')), findsOneWidget);

    await tester.enterText(find.byKey(const Key('auth_name')), 'Ayesha');
    await tester.enterText(find.byKey(const Key('auth_email')), 'newuser@gmail.com');
    await tester.enterText(find.byKey(const Key('auth_password')), 'secret123');
    await tester.tap(find.byKey(const Key('auth_submit')));
    await tester.pumpAndSettle();

    // No account yet: a code goes to the address first, and the code boxes open.
    expect(auth.calls, contains('sendEmailCode:newuser@gmail.com:register'));
    expect(auth.current, isNull);
    expect(find.text('Confirm your email'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('auth_email_code_input')), '123456');
    await tester.pumpAndSettle();

    // The code made the account, then her name and password were saved on it.
    expect(auth.calls, containsAllInOrder(['confirmEmailCode:123456', 'finishRegistration:Ayesha']));
    expect(auth.current?.name, 'Ayesha');
  });

  testWidgets('a made-up address cannot become an account', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth()..bouncing.add('asdaxaa@gmail.com');
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.tap(find.byKey(const Key('auth_toggle')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('auth_name')), 'Ayesha');
    await tester.enterText(find.byKey(const Key('auth_email')), 'asdaxaa@gmail.com');
    await tester.enterText(find.byKey(const Key('auth_password')), 'secret123');
    await tester.tap(find.byKey(const Key('auth_submit')));
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 5)); // the background delivery check runs
    await tester.pumpAndSettle();

    expect(find.text('This email address does not exist. Please check it and try again.'), findsOneWidget);
    expect(auth.current, isNull);
    expect(auth.calls.where((c) => c.startsWith('finishRegistration')), isEmpty);
    // "Use a different email" goes back to the form to fix the address.
    await tester.tap(find.byKey(const Key('auth_email_code_change')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('auth_name')), findsOneWidget);
    expect(find.byKey(const Key('auth_code_box_0')), findsNothing);
  });

  testWidgets('a refused sign-in is explained in plain words and she can try again', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth()..failWith = 'That email or password is not correct.';
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.enterText(find.byKey(const Key('auth_email')), 'ayesha@gmail.com');
    await tester.enterText(find.byKey(const Key('auth_password')), 'wrongpass');
    await tester.tap(find.byKey(const Key('auth_submit')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('auth_error')), findsOneWidget);
    expect(find.text('That email or password is not correct.'), findsOneWidget);
    expect(auth.current, isNull);

    auth.failWith = null;
    await tester.tap(find.byKey(const Key('auth_submit')));
    await tester.pumpAndSettle();
    expect(auth.current?.email, 'ayesha@gmail.com');
  });

  testWidgets('she can look around without giving any details', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth();
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.tap(find.byKey(const Key('auth_guest')));
    await tester.pumpAndSettle();

    expect(auth.calls, contains('continueAsGuest'));
    expect(auth.current?.isGuest, isTrue);
  });

  testWidgets('email-code sign-in sends a code, then confirms it', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth();
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.tap(find.byKey(const Key('auth_email_code')));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('auth_email_code_address')), 'ayesha@gmail.com');
    await tester.tap(find.byKey(const Key('auth_email_code_submit')));
    await tester.pumpAndSettle();
    expect(auth.calls, contains('sendEmailCode:ayesha@gmail.com'));

    expect(find.byKey(const Key('auth_code_box_5')), findsOneWidget); // six boxes, not one field
    // Typing all six digits confirms by itself, no button press needed.
    await tester.enterText(find.byKey(const Key('auth_email_code_input')), '123456');
    await tester.pumpAndSettle();
    expect(auth.calls, contains('confirmEmailCode:123456'));
    expect(auth.current?.email, 'ayesha@gmail.com');
  });

  testWidgets('a made-up address is told it does not exist while she waits for the code', (tester) async {
    _tallScreen(tester);
    final auth = FakeAuth()..bouncing.add('qzvxkwmtr123@gmail.com');
    addTearDown(auth.dispose);
    await tester.pumpWidget(_screen(auth));

    await tester.tap(find.byKey(const Key('auth_email_code')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('auth_email_code_address')), 'qzvxkwmtr123@gmail.com');
    await tester.tap(find.byKey(const Key('auth_email_code_submit')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('auth_code_box_0')), findsOneWidget);

    await tester.pump(const Duration(seconds: 5)); // the background delivery check runs
    await tester.pumpAndSettle();
    // Shown in place, once; the screen does not jump back by itself.
    expect(find.text('This email address does not exist. Please check it and try again.'), findsOneWidget);
    expect(find.byKey(const Key('auth_email_code_bounced')), findsOneWidget);
    expect(find.byKey(const Key('auth_code_box_0')), findsOneWidget);
    await tester.tap(find.byKey(const Key('auth_email_code_change')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('auth_email_code_address')), findsOneWidget);
    expect(find.byKey(const Key('auth_email_code_bounced')), findsNothing);
  });

  testWidgets('two accounts on one phone never see each other\'s results', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final first = HealthStore();
    await first.useAccount('uid-one');
    first.profile = HealthProfile(name: 'Ayesha', age: 27, onboarded: true);
    await first.saveProfile(first.profile);

    final second = HealthStore();
    await second.useAccount('uid-two');
    expect(second.profile.name, isEmpty);
    expect(second.profile.onboarded, isFalse);

    // Going back to the first account brings her own profile back.
    final again = HealthStore();
    await again.useAccount('uid-one');
    expect(again.profile.name, 'Ayesha');
  });

  testWidgets('a deactivated account is signed out and told why; an active one stays in', (tester) async {
    final auth = FakeAuth(signedInAs: const AppUser(id: 'uid-1', email: 'ayesha@gmail.com'));
    addTearDown(auth.dispose);
    final state = AuthState(service: auth);
    addTearDown(state.dispose);
    await tester.pump();

    await state.checkAccount();
    expect(state.signedIn, isTrue);
    expect(auth.calls, isNot(contains('signOut')));

    auth.active = false;
    await state.checkAccount();
    await tester.pump();
    expect(state.signedIn, isFalse);
    expect(auth.calls, contains('signOut'));
    expect(state.error, AuthState.deactivatedMessage);
  });
}
