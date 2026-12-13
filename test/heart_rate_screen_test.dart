import 'dart:math' as math;

import 'package:femora/models/health_store.dart';
import 'package:femora/models/pulse.dart';
import 'package:femora/screens/heart_rate_screen.dart';
import 'package:femora/services/pulse_camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Replays a synthetic fingertip recording when started, as the camera would deliver it.
class FakePulse implements PulseSource {
  final int bpm;
  final bool finger;
  final String? error;
  final bool torchWorks;
  final bool Function(double t)? fingerAt; // finger in place at time t (default: [finger] throughout)
  bool stopped = false;
  bool torch = false;
  bool held = false;
  FakePulse({this.bpm = 68, this.finger = true, this.error, this.torchWorks = true, this.fingerAt});

  @override
  bool get isSupported => true;

  @override
  Future<String?> start(void Function(PulseSample) onSample) async {
    if (error != null) return error;
    stopped = false;
    torch = torchWorks;
    for (var i = 0; i < 25 * 30; i++) {
      final t = i / 30;
      final phase = 2 * math.pi * bpm / 60 * t;
      final on = fingerAt?.call(t) ?? finger;
      onSample(on ? PulseSample(t, 180 - 2.5 * (math.sin(phase) + 0.35 * math.sin(2 * phase + 0.6)), 40) : PulseSample(t, 120, 115));
    }
    return null;
  }

  @override
  Future<void> stop() async {
    stopped = true;
    torch = false;
  }

  @override
  bool get torchOn => torch;

  @override
  Future<bool> setTorch(bool on) async {
    if (!torchWorks && on) return false;
    torch = on;
    return true;
  }

  @override
  Future<void> holdExposure(bool hold) async => held = hold;

  @override
  Widget? preview() => const ColoredBox(key: Key('fake_preview'), color: Colors.red);
}

final _now = DateTime(2026, 9, 20, 7, 30);

Widget _app(HealthStore store, PulseSource source) => ChangeNotifierProvider.value(
      value: store,
      child: MaterialApp(
          home: HeartRateScreen(
              source: source, duration: const Duration(seconds: 2), maxDuration: const Duration(seconds: 4), noFingerTimeout: const Duration(seconds: 2))),
    );

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('a measurement shows the rate, and saving keeps it as a resting reading', (tester) async {
    final store = HealthStore()..now = (() => _now);
    final source = FakePulse(bpm: 68);
    await tester.pumpWidget(_app(store, source));
    expect(find.byKey(const Key('heart_empty')), findsOneWidget);

    await tester.tap(find.byKey(const Key('heart_start')));
    await tester.pump();
    expect(find.byKey(const Key('heart_hint')), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();

    final bpm = int.parse(tester.widget<Text>(find.byKey(const Key('heart_result'))).data!);
    expect((bpm - 68).abs(), lessThanOrEqualTo(3));
    expect(source.stopped, isTrue); // the torch is switched off

    await tester.tap(find.byKey(const Key('heart_save')));
    await tester.pumpAndSettle();
    expect(store.heartReadings.single.bpm, bpm);
    expect(find.text('Saved'), findsOneWidget);
    expect(find.byKey(const Key('heart_usual')), findsOneWidget);
  });

  testWidgets('without a fingertip over the lens it asks her to try again instead of guessing', (tester) async {
    final store = HealthStore()..now = (() => _now);
    await tester.pumpWidget(_app(store, FakePulse(finger: false)));
    await tester.tap(find.byKey(const Key('heart_start')));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('Lens not covered'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('heart_failed')), findsOneWidget);
    expect(find.textContaining('No fingertip was seen'), findsOneWidget);
    expect(find.text('Try again'), findsOneWidget);
    expect(store.heartReadings, isEmpty);
  });

  testWidgets('the camera picture, lens check and flashlight switch are shown while measuring', (tester) async {
    final store = HealthStore()..now = (() => _now);
    final source = FakePulse(bpm: 72, torchWorks: false);
    await tester.pumpWidget(_app(store, source));
    await tester.tap(find.byKey(const Key('heart_start')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.byKey(const Key('fake_preview')), findsOneWidget);
    expect(find.text('Lens covered'), findsOneWidget);
    // the flash did not come on: she is told, and the switch reports that it could not turn it on
    expect(find.text('The flash is off. Switch it on for the best reading.'), findsOneWidget);
    await tester.tap(find.byKey(const Key('heart_torch')));
    await tester.pump();
    expect(find.byKey(const Key('heart_torch_failed')), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('heart_result')), findsOneWidget); // measuring still works without the flash
  });

  testWidgets('the flashlight can be switched off and on by hand', (tester) async {
    final store = HealthStore()..now = (() => _now);
    final source = FakePulse(bpm: 72);
    await tester.pumpWidget(_app(store, source));
    await tester.tap(find.byKey(const Key('heart_start')));
    await tester.pump(const Duration(milliseconds: 200));
    expect(source.torch, isTrue);
    await tester.tap(find.byKey(const Key('heart_torch')));
    await tester.pump();
    expect(source.torch, isFalse);
    await tester.tap(find.byKey(const Key('heart_torch')));
    await tester.pump();
    expect(source.torch, isTrue);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
  });

  testWidgets('a slipped finger pauses the count and keeps what was measured', (tester) async {
    final store = HealthStore()..now = (() => _now);
    // the finger is lifted for 3 seconds in the middle; the samples arrive at once, so the latest ones decide the hint
    final source = FakePulse(bpm: 64, fingerAt: (t) => t < 9 || t > 12);
    await tester.pumpWidget(_app(store, source));
    await tester.tap(find.byKey(const Key('heart_start')));
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    final bpm = int.parse(tester.widget<Text>(find.byKey(const Key('heart_result'))).data!);
    expect((bpm - 64).abs(), lessThanOrEqualTo(3));
  });

  testWidgets('a camera problem is explained', (tester) async {
    final store = HealthStore()..now = (() => _now);
    await tester.pumpWidget(_app(store, FakePulse(error: 'Femora needs the camera to read your pulse.')));
    await tester.tap(find.byKey(const Key('heart_start')));
    await tester.pumpAndSettle();
    expect(find.text('Femora needs the camera to read your pulse.'), findsOneWidget);
  });

  test('readings are saved with the rest of her data and cleared with it', () async {
    final store = HealthStore()..now = (() => _now);
    await store.addHeartReading(HeartReading(date: _now, bpm: 64, resting: true));
    final again = HealthStore();
    await again.load();
    expect(again.heartReadings.single.bpm, 64);
    await again.clearAll();
    expect(again.heartReadings, isEmpty);
  });
}
