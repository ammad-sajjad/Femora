import 'dart:convert';

import 'package:femora/models/health_store.dart';
import 'package:femora/services/api_service.dart';
import 'package:femora/services/cloud_sync.dart';
import 'package:femora/widgets/privacy_notice.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// A fake Femora server: remembers what was PUT, answers GET with [remote].
class FakeServer {
  Map<String, dynamic>? remote;
  final puts = <Map<String, dynamic>>[];
  final auth = <String?>[];
  bool offline = false;

  late final client = MockClient((r) async {
    if (offline) throw http.ClientException('no connection');
    auth.add(r.headers['Authorization']);
    if (r.method == 'GET') return http.Response(jsonEncode(remote ?? {'record': null, 'settings': {'backup': true, 'improveAi': true}, 'exists': false}), 200);
    puts.add(jsonDecode(r.body) as Map<String, dynamic>);
    return http.Response('{"saved":true}', 200);
  });
}

Future<HealthStore> storeFor(String id) async {
  final store = HealthStore();
  await store.useAccount(id);
  return store;
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    ApiService.tokenProvider = () async => 'token-u1';
  });
  tearDown(() => ApiService.tokenProvider = null);

  test('a new phone gets her backup back, then keeps backing up', () async {
    final server = FakeServer()
      ..remote = {
        'record': {
          'profile': {'name': 'Ayesha', 'age': 27, 'onboarded': true, 'cloudBackup': true, 'improveAi': false, 'privacyNoticeSeen': true},
          'periods': [{'start': '2026-11-09T00:00:00.000', 'end': null}],
          'logs': [],
        },
        'settings': {'backup': true, 'improveAi': false},
        'exists': true,
      };
    final store = await storeFor('u1');
    final sync = CloudSync(client: server.client, debounce: Duration.zero)..begin();
    expect(sync.checking, isTrue); // the welcome questions wait

    await sync.attach(store, guest: false);
    expect(sync.checking, isFalse);
    expect(store.profile.name, 'Ayesha');
    expect(store.profile.onboarded, isTrue);
    expect(store.periods.single.start, DateTime(2026, 11, 9));
    expect(server.auth.first, 'Bearer token-u1'); // every request proves who is asking

    await Future<void>.delayed(const Duration(milliseconds: 10));
    expect(server.puts, isNotEmpty);
    expect(server.puts.last['backup'], isTrue);
    expect(server.puts.last['improveAi'], isFalse);
  });

  test('a phone that already has data is backed up, not overwritten', () async {
    final server = FakeServer()
      ..remote = {'record': {'profile': {'name': 'Old copy', 'onboarded': true}}, 'settings': {'backup': true, 'improveAi': true}, 'exists': true};
    final store = await storeFor('u1');
    await store.saveProfile(HealthProfile(name: 'Ayesha', onboarded: true));
    final sync = CloudSync(client: server.client, debounce: Duration.zero);

    await sync.attach(store, guest: false);
    await Future<void>.delayed(const Duration(milliseconds: 10));
    expect(store.profile.name, 'Ayesha');
    expect((server.puts.last['record'] as Map)['profile']['name'], 'Ayesha');
  });

  test('every save is backed up, and both choices off send no health data', () async {
    final server = FakeServer();
    final store = await storeFor('u1');
    await store.saveProfile(HealthProfile(name: 'Ayesha', onboarded: true));
    final sync = CloudSync(client: server.client, debounce: Duration.zero);
    await sync.attach(store, guest: false);
    await Future<void>.delayed(const Duration(milliseconds: 10));

    store.now = () => DateTime(2026, 12, 3);
    await store.logPeriodStart(DateTime(2026, 12, 1));
    await Future<void>.delayed(const Duration(milliseconds: 10));
    expect((server.puts.last['record'] as Map)['periods'], hasLength(1));

    await store.saveProfile(store.profile
      ..cloudBackup = false
      ..improveAi = false);
    await Future<void>.delayed(const Duration(milliseconds: 10));
    expect(server.puts.last, {'backup': false, 'improveAi': false, 'record': null});
  });

  test('a guest is never backed up', () async {
    final server = FakeServer();
    final store = await storeFor('guest-uid');
    final sync = CloudSync(client: server.client, debounce: Duration.zero)..begin();
    await sync.attach(store, guest: true);
    await store.saveProfile(HealthProfile(name: 'Guest', onboarded: true));
    await Future<void>.delayed(const Duration(milliseconds: 10));
    expect(server.auth, isEmpty);
    expect(sync.checking, isFalse);
  });

  test('a new phone keeps the choices she made before', () async {
    final server = FakeServer()..remote = {'record': null, 'settings': {'backup': false, 'improveAi': false}, 'exists': true};
    final store = await storeFor('u1');
    await CloudSync(client: server.client, debounce: Duration.zero).attach(store, guest: false);
    expect(store.profile.cloudBackup, isFalse);
    expect(store.profile.improveAi, isFalse);
  });

  test('offline, the phone carries on and says why the backup waits', () async {
    final server = FakeServer()..offline = true;
    final store = await storeFor('u1');
    await store.saveProfile(HealthProfile(name: 'Ayesha', onboarded: true));
    final sync = CloudSync(client: server.client, debounce: Duration.zero)..begin();
    await sync.attach(store, guest: false);
    expect(sync.checking, isFalse);
    expect(await sync.upload(), isFalse);
    expect(sync.lastProblem, contains('No connection'));
    expect(store.profile.name, 'Ayesha');
  });

  test('after sign-out nothing more is sent', () async {
    final server = FakeServer();
    final store = await storeFor('u1');
    final sync = CloudSync(client: server.client, debounce: Duration.zero);
    await sync.attach(store, guest: false);
    await Future<void>.delayed(const Duration(milliseconds: 10));
    final sent = server.puts.length;
    sync.detach();
    await store.saveProfile(HealthProfile(name: 'Someone else', onboarded: true));
    await Future<void>.delayed(const Duration(milliseconds: 10));
    expect(server.puts.length, sent);
  });

  testWidgets('the privacy notice shows both choices on, and she can switch one off', (tester) async {
    final store = HealthStore();
    await tester.runAsync(() => store.useAccount('u1'));
    await tester.pumpWidget(ChangeNotifierProvider<HealthStore>.value(
      value: store,
      child: MaterialApp(
        home: Builder(builder: (context) => TextButton(onPressed: () => showPrivacyNotice(context), child: const Text('open'))),
      ),
    ));
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('privacy_notice')), findsOneWidget);
    expect(tester.widget<SwitchListTile>(find.byKey(const Key('privacy_notice_backup'))).value, isTrue);
    expect(tester.widget<SwitchListTile>(find.byKey(const Key('privacy_notice_improve'))).value, isTrue);
    expect(find.textContaining('Settings → Privacy'), findsOneWidget);
    expect(find.textContaining('Google Gemini'), findsOneWidget);

    await tester.tap(find.byKey(const Key('privacy_notice_improve')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('privacy_notice_continue')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('privacy_notice')), findsNothing);
    expect(store.profile.cloudBackup, isTrue);
    expect(store.profile.improveAi, isFalse);
    expect(store.profile.privacyNoticeSeen, isTrue);
  });
}
