import 'package:shared_preferences/shared_preferences.dart';

/// Keeps what she saved while looking around as a guest when she then signs in or creates an account.
///
/// Femora's data is stored per account (`<kind>_<account id>`), and a guest is a separate (anonymous) account, so
/// without this her guest logs would stay behind under an id nobody can sign in to again. When a guest chooses
/// "keep my data" on signing out, her guest id is remembered; the next account to sign in on this phone receives the
/// guest's data, but only if that account has none of its own yet (an existing account's records are never mixed
/// with or overwritten by a guest's).
class GuestCarry {
  GuestCarry._();

  static const _key = 'guest_carry_v1';
  static const kinds = ['health_store_v1_', 'health_scan_heatmap_v1_', 'companion_chat_v1_'];

  static Future<void> remember(String guestId) async {
    await (await SharedPreferences.getInstance()).setString(_key, guestId);
  }

  /// Moves the remembered guest's data to [accountId]. Returns true if anything was moved.
  static Future<bool> moveTo(String accountId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final from = prefs.getString(_key);
      if (from == null || from == accountId) return false;
      await prefs.remove(_key);
      if (prefs.containsKey('${kinds.first}$accountId')) return false; // she already has her own records
      var moved = false;
      for (final kind in kinds) {
        final value = prefs.getString('$kind$from');
        if (value == null) continue;
        await prefs.setString('$kind$accountId', value);
        await prefs.remove('$kind$from');
        moved = true;
      }
      return moved;
    } catch (_) {
      return false;
    }
  }
}
