import 'package:femora/models/guest_carry.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('a guest who keeps her data finds it in the account she signs in with', () async {
    SharedPreferences.setMockInitialValues({
      'health_store_v1_anon1': 'records',
      'health_scan_heatmap_v1_anon1': 'heat',
      'companion_chat_v1_anon1': 'chat',
    });
    await GuestCarry.remember('anon1');
    expect(await GuestCarry.moveTo('u1'), isTrue);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('health_store_v1_u1'), 'records');
    expect(prefs.getString('health_scan_heatmap_v1_u1'), 'heat');
    expect(prefs.getString('companion_chat_v1_u1'), 'chat');
    expect(prefs.getString('health_store_v1_anon1'), isNull);
    expect(await GuestCarry.moveTo('u2'), isFalse); // only once
  });

  test('an account that already has records is never overwritten by a guest', () async {
    SharedPreferences.setMockInitialValues({'health_store_v1_anon1': 'guest', 'health_store_v1_u1': 'hers'});
    await GuestCarry.remember('anon1');
    expect(await GuestCarry.moveTo('u1'), isFalse);
    expect((await SharedPreferences.getInstance()).getString('health_store_v1_u1'), 'hers');
  });

  test('nothing moves unless the guest chose to keep her data', () async {
    SharedPreferences.setMockInitialValues({'health_store_v1_anon1': 'guest'});
    expect(await GuestCarry.moveTo('u1'), isFalse);
    expect((await SharedPreferences.getInstance()).getString('health_store_v1_u1'), isNull);
  });
}
