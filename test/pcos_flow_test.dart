import 'dart:convert';

import 'package:femora/models/health_store.dart';
import 'package:femora/models/pcos.dart';
import 'package:femora/screens/pcos_assessment_screen.dart';
import 'package:femora/services/api_service.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _fakeResponse = {
  'probability': 0.8123,
  'risk_level': 'high',
  'bmi': 29.1,
  'factors': [
    {'key': 'bmi', 'label': 'BMI 29.1'},
    {'key': 'irregular_cycle', 'label': 'Irregular Cycles'},
  ],
  'guidance': [
    {'key': 'specialist', 'title': 'See a Specialist', 'description': 'Consult a gynecologist.'},
  ],
  'disclaimer': 'Not a medical diagnosis.',
};

Widget _app(PcosState state) => MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: state),
        ChangeNotifierProvider.value(value: HealthStore()),
      ],
      child: const MaterialApp(home: PCOSAssessmentScreen()),
    );

Future<void> _fillQuestionnaire(WidgetTester tester) async {
  await tester.enterText(find.widgetWithText(TextFormField, 'Age'), '27');
  await tester.enterText(find.widgetWithText(TextFormField, 'Height'), '155');
  await tester.enterText(find.widgetWithText(TextFormField, 'Weight'), '70');
  final choices = [
    find.text('Irregular'),
    find.text('Acne / Pimples'),
    find.text('No').at(0), // regular exercise: no (fast food is no longer asked)
  ];
  for (final target in choices) {
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pump();
  }
  final submit = find.text('Calculate My Risk');
  await tester.ensureVisible(submit);
  await tester.tap(submit);
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('questionnaire sends answers and shows the model result', (tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 2; // wider logical width: the test font renders much wider than Inter
    addTearDown(tester.view.reset);

    Map<String, dynamic>? sentBody;
    final client = MockClient((request) async {
      if (request.url.path == '/predict/pcos/whatif') {
        // the what-if card asks for its quick wins once the result is showing
        return http.Response(jsonEncode({'baseline_probability': 0.81, 'baseline_risk_level': 'high', 'outcomes': [], 'note': 'n'}), 200);
      }
      sentBody = jsonDecode(request.body) as Map<String, dynamic>;
      return http.Response(jsonEncode(_fakeResponse), 200);
    });

    await tester.pumpWidget(_app(PcosState(api: ApiService(client: client))));
    expect(find.text('Check Your PCOS Risk'), findsOneWidget);

    await tester.tap(find.text('Start Assessment'));
    await tester.pumpAndSettle();
    await _fillQuestionnaire(tester);

    expect(sentBody, isNotNull);
    expect(sentBody!['age'], 27);
    expect(sentBody!['irregular_cycle'], true);
    expect(sentBody!['pimples'], true);
    expect(sentBody!.containsKey('fast_food'), isFalse); // no longer asked
    expect(sentBody!['regular_exercise'], false);
    expect(sentBody!['waist_in'], isNull);

    expect(find.text('High Risk'), findsOneWidget); // the level leads, not the percentage
    expect(find.textContaining('3 in 4 women with this result'), findsOneWidget);
    expect(find.textContaining('Model score 81%'), findsOneWidget);
    expect(find.byKey(const Key('pcos_rule_note')), findsNothing);
    expect(find.text('Irregular Cycles'), findsOneWidget);
    expect(find.text('See a Specialist'), findsOneWidget);
    expect(find.text('Retake Assessment'), findsOneWidget);
  });

  testWidgets('shows an error and stays on the form when the server is unreachable', (tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 2; // wider logical width: the test font renders much wider than Inter
    addTearDown(tester.view.reset);

    final client = MockClient((_) async => throw Exception('offline'));
    await tester.pumpWidget(_app(PcosState(api: ApiService(client: client))));

    await tester.tap(find.text('Start Assessment'));
    await tester.pumpAndSettle();
    await _fillQuestionnaire(tester);

    expect(find.textContaining('Could not reach the Femora server'), findsOneWidget);
    expect(find.text('Calculate My Risk'), findsOneWidget);
  });

  testWidgets('the PCOS tab describes the model truthfully (no ultrasound, hormone or version claims)', (tester) async {
    final client = MockClient((request) async => http.Response(jsonEncode(_fakeResponse), 200));
    await tester.pumpWidget(_app(PcosState(api: ApiService(client: client))));
    await tester.pumpAndSettle();
    for (final claim in ['COHORT DATASET • v2.4', 'CLINICAL AI INTELLIGENCE',
        'Cycle regularity, hyperandrogenism & ultrasound indicators', 'ENDOCRINE DIAGNOSTIC INTELLIGENCE']) {
      expect(find.text(claim), findsNothing, reason: claim);
    }
    expect(find.text('Rotterdam Diagnostics Alignment'), findsOneWidget);
    expect(find.text('Cycle regularity and androgen signs such as excess hair and acne (no ultrasound needed)'), findsOneWidget);
    expect(find.text('PCOS RISK SCREENING'), findsOneWidget);
    expect(find.byKey(const Key('pcos_pill_note')), findsOneWidget);
  });

  testWidgets('a Low score raised by the two-signs rule is shown as Moderate with the reason', (tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final raised = {..._fakeResponse, 'probability': 0.21, 'risk_level': 'medium', 'raised_by_rule': true};
    final client = MockClient((request) async => http.Response(jsonEncode(raised), 200));
    await tester.pumpWidget(_app(PcosState(api: ApiService(client: client))));
    await tester.tap(find.text('Start Assessment'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('pcos_age_hint')), findsOneWidget); // age is asked but not scored, and it says so
    await _fillQuestionnaire(tester);
    expect(find.text('Moderate Risk'), findsOneWidget);
    expect(find.byKey(const Key('pcos_rule_note')), findsOneWidget);
    expect(find.textContaining('Model score 21%'), findsOneWidget);
  });

  testWidgets('waist without hip is not silently ignored', (tester) async {
    tester.view.physicalSize = const Size(1170, 2532);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    var calls = 0;
    final client = MockClient((request) async {
      calls++;
      return http.Response(jsonEncode(_fakeResponse), 200);
    });
    await tester.pumpWidget(_app(PcosState(api: ApiService(client: client))));
    await tester.tap(find.text('Start Assessment'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextFormField, 'Waist'), '30');
    await _fillQuestionnaire(tester);
    expect(calls, 0);
    expect(find.text('Enter both waist and hip, or leave both empty.'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextFormField, 'Hip'), '60'); // ratio 0.5: not a real body
    final submit = find.text('Calculate My Risk');
    await tester.ensureVisible(submit);
    await tester.pumpAndSettle();
    await tester.tap(submit);
    await tester.pumpAndSettle();
    expect(calls, 0);
    expect(find.textContaining('do not look right'), findsOneWidget);
  });
}
