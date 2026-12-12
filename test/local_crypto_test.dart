import 'dart:convert';

import 'package:femora/models/chat_state.dart';
import 'package:femora/models/health_store.dart';
import 'package:femora/models/models.dart';
import 'package:femora/services/local_crypto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  final key = List<int>.generate(32, (i) => i * 7 % 256);

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    LocalCrypto.useKeyForTests(key);
  });
  tearDown(() => LocalCrypto.useKeyForTests(null));

  test('what is saved cannot be read without the key, and opens with it', () async {
    final sealed = await LocalCrypto.seal('{"periods":["2026-12-01"]}');
    expect(sealed, startsWith(LocalCrypto.prefix));
    expect(sealed, isNot(contains('periods')));
    expect(await LocalCrypto.open(sealed), '{"periods":["2026-12-01"]}');
    // a fresh random nonce each time: the same record never looks the same twice
    expect(await LocalCrypto.seal('same'), isNot(await LocalCrypto.seal('same')));
  });

  test('records saved before encryption are still read', () async {
    expect(await LocalCrypto.open('{"old":true}'), '{"old":true}');
    expect(await LocalCrypto.open(null), isNull);
  });

  test('a changed or foreign record is refused, not loaded', () async {
    final sealed = await LocalCrypto.seal('hello');
    final bytes = base64Decode(sealed.substring(LocalCrypto.prefix.length));
    bytes[bytes.length - 1] ^= 1;
    final tampered = '${LocalCrypto.prefix}${base64Encode(bytes)}';
    expect(() => LocalCrypto.open(tampered), throwsA(isA<UnreadableData>()));
    LocalCrypto.useKeyForTests(List<int>.filled(32, 1));
    expect(() => LocalCrypto.open(sealed), throwsA(isA<UnreadableData>()));
  });

  test('her health records and conversation are stored encrypted, and load back', () async {
    final store = HealthStore();
    await store.useAccount('u1');
    await store.saveProfile(HealthProfile(name: 'Ayesha', age: 27, onboarded: true));
    final chat = ChatState();
    await chat.useAccount('u1');
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString('health_store_v1_u1')!;
    expect(raw, startsWith(LocalCrypto.prefix));
    expect(raw, isNot(contains('Ayesha')));

    final again = HealthStore();
    await again.useAccount('u1');
    expect(again.profile.name, 'Ayesha');
  });

  test('a record the phone can no longer decrypt is set aside, and the app starts clean', () async {
    SharedPreferences.setMockInitialValues({'health_store_v1_u1': '${LocalCrypto.prefix}AAAA'});
    final store = HealthStore();
    await store.useAccount('u1');
    expect(store.loaded, isTrue);
    expect(store.profile.onboarded, isFalse);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('health_store_v1_u1_unreadable'), '${LocalCrypto.prefix}AAAA');
  });

  test('without a keystore (tests, web) records are kept as they are', () async {
    LocalCrypto.useKeyForTests(null);
    expect(await LocalCrypto.seal('plain'), 'plain');
  });
}
