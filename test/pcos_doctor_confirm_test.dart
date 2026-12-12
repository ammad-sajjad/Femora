import 'package:femora/screens/pcos_assessment_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Future<List<String?>> pump(WidgetTester tester, String? value, {String language = 'en'}) async {
    final picked = <String?>[];
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: PcosDoctorConfirmCard(value: value, language: language, onChanged: picked.add)),
    ));
    return picked;
  }

  testWidgets('she can say whether a doctor confirmed PCOS, and tap again to clear it', (tester) async {
    var picked = await pump(tester, null);
    expect(find.text('Has a doctor confirmed PCOS?'), findsOneWidget);
    await tester.tap(find.byKey(const Key('pcos_doctor_yes')));
    expect(picked, ['yes']);

    picked = await pump(tester, 'yes');
    expect(tester.widget<ChoiceChip>(find.byKey(const Key('pcos_doctor_yes'))).selected, isTrue);
    await tester.tap(find.byKey(const Key('pcos_doctor_yes')));
    await tester.tap(find.byKey(const Key('pcos_doctor_notChecked')));
    expect(picked, [null, 'notChecked']);
  });

  testWidgets('the question is in Urdu for Urdu users', (tester) async {
    await pump(tester, null, language: 'ur');
    expect(find.text('کیا کسی ڈاکٹر نے PCOS کی تصدیق کی ہے؟'), findsOneWidget);
  });
}
