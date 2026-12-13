import 'package:femora/models/health_store.dart';
import 'package:femora/models/self_exam.dart';
import 'package:femora/screens/self_exam_guide_screen.dart';
import 'package:femora/widgets/guidance_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

import 'fake_reminders.dart';

Widget _wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('a guidance card with an action shows a chevron and runs the action when tapped', (tester) async {
    var taps = 0;
    await tester.pumpWidget(_wrap(GuidanceCard(
      icon: Icons.restaurant_rounded,
      title: 'Nutrition Adjustments',
      description: 'Choose high-fiber foods.',
      onTap: () => taps++,
    )));
    expect(find.byIcon(Icons.chevron_right_rounded), findsOneWidget);
    await tester.tap(find.text('Nutrition Adjustments'));
    expect(taps, 1);
  });

  testWidgets('a guidance card without an action does not pretend to be a button', (tester) async {
    await tester.pumpWidget(_wrap(const GuidanceCard(
      icon: Icons.info_outline_rounded,
      title: 'About this result',
      description: 'Some text.',
    )));
    expect(find.byIcon(Icons.chevron_right_rounded), findsNothing);
  });

  testWidgets('the self-exam guide can open straight at one step', (tester) async {
    await tester.pumpWidget(MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: HealthStore()),
        ChangeNotifierProvider.value(value: SelfExamState(reminders: Recorder())),
      ],
      child: MaterialApp(home: SelfExamGuideScreen(initialPage: SelfExamGuideScreen.stepPage(0))),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Look in the Mirror'), findsOneWidget);
    expect(find.text('2 / 7'), findsOneWidget);
  });
}
