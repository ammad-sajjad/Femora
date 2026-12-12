import 'dart:convert';
import 'dart:io' show Platform;
import 'dart:math';

import 'package:cryptography/cryptography.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Encrypts what Femora saves on the phone (health records, conversations) with AES-256-GCM.
///
/// The key is made on the phone the first time and kept in the Android Keystore (through flutter_secure_storage), so
/// it never leaves the device and is not readable by other apps, or from a copy of the app's files. What is written to
/// SharedPreferences is then `enc1:<base64 of nonce + ciphertext + tag>`: unreadable without the key, and any change
/// to it is detected (GCM's tag) rather than silently loaded.
///
/// Values saved before encryption existed (plain JSON) are still read, and are encrypted the next time they are saved.
/// Where there is no keystore (widget tests, the web demo) values stay as they were, so nothing breaks there.
class LocalCrypto {
  LocalCrypto._();

  static const prefix = 'enc1:';
  static const _keyName = 'femora_data_key_v1';
  static final _algorithm = AesGcm.with256bits();

  static Future<SecretKey?>? _key;
  static SecretKey? _testKey;

  /// Tests: use this key instead of the keystore (null: behave as if there were no keystore).
  @visibleForTesting
  static void useKeyForTests(List<int>? bytes) => _testKey = bytes == null ? null : SecretKey(bytes);

  // `flutter test` and the web demo have no keystore. (Nothing is cached there either: a future cached in one
  // widget test would never complete in the next.)
  static bool get _noKeystore => kIsWeb || Platform.environment.containsKey('FLUTTER_TEST');

  static Future<SecretKey?> _getKey() {
    if (_noKeystore) return Future.value(_testKey);
    return _key ??= _loadKey();
  }

  static Future<SecretKey?> _loadKey() async {
    try {
      const storage = FlutterSecureStorage();
      var stored = await storage.read(key: _keyName);
      if (stored == null) {
        final random = Random.secure();
        stored = base64Encode(List<int>.generate(32, (_) => random.nextInt(256)));
        await storage.write(key: _keyName, value: stored);
      }
      return SecretKey(base64Decode(stored));
    } catch (e) {
      debugPrint('No keystore for local encryption: $e');
      return null;
    }
  }

  /// [plain], encrypted for saving. Unchanged where there is no keystore.
  static Future<String> seal(String plain) async {
    final key = await _getKey();
    if (key == null) return plain;
    final box = await _algorithm.encrypt(utf8.encode(plain), secretKey: key);
    return '$prefix${base64Encode(box.concatenation())}';
  }

  /// The saved value as plain text: decrypted, or as it was if it was saved before encryption.
  /// Throws [UnreadableData] if it is encrypted but cannot be opened (another key, or changed on disk).
  static Future<String?> open(String? stored) async {
    if (stored == null || !stored.startsWith(prefix)) return stored;
    final key = await _getKey();
    if (key == null) throw const UnreadableData();
    try {
      final box = SecretBox.fromConcatenation(base64Decode(stored.substring(prefix.length)),
          nonceLength: _algorithm.nonceLength, macLength: _algorithm.macAlgorithm.macLength);
      return utf8.decode(await _algorithm.decrypt(box, secretKey: key));
    } catch (_) {
      throw const UnreadableData();
    }
  }
}

class UnreadableData implements Exception {
  const UnreadableData();

  @override
  String toString() => 'Saved data could not be decrypted';
}
