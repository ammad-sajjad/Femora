import 'package:flutter/foundation.dart';
import 'package:local_auth/local_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The app lock: when it is on, Femora asks for her fingerprint, face or the phone's own PIN/pattern each time it is
/// opened, and again after it has been in the background for [relockAfter]. On a shared phone nobody else can open
/// her health records. The check is done by Android itself (BiometricPrompt); Femora never sees a fingerprint or PIN.
class AppLock extends ChangeNotifier {
  AppLock({Future<bool> Function(String reason)? authenticate, Future<bool> Function()? supported, this.now = DateTime.now})
      : _authenticate = authenticate ?? _systemAuthenticate,
        _supported = supported ?? _systemSupported;

  static const _key = 'app_lock_v1';
  static const relockAfter = Duration(seconds: 30);

  static const noScreenLock = 'Set a screen lock (PIN, pattern or fingerprint) in your phone settings first, then turn this on.';
  static const notAvailable = 'This phone cannot lock apps with a fingerprint or PIN.';

  final Future<bool> Function(String reason) _authenticate;
  final Future<bool> Function() _supported;
  final DateTime Function() now;

  bool _enabled = false;
  bool get enabled => _enabled;

  bool _locked = false;

  /// True while Femora should show the lock screen instead of her data.
  bool get locked => _enabled && _locked;

  bool _prompting = false; // the system prompt itself sends the app to the background briefly
  DateTime? _leftAt;

  Future<void> load() async {
    try {
      _enabled = (await SharedPreferences.getInstance()).getBool(_key) ?? false;
    } catch (_) {}
    _locked = _enabled; // locked from the moment the app opens
    notifyListeners();
  }

  /// Turns the lock on (after she proves she can unlock it) or off. Returns null on success, or why not.
  Future<String?> setEnabled(bool on, {String reason = 'Confirm it is you to lock Femora'}) async {
    if (on) {
      final problem = await _check(reason);
      if (problem != null) return problem;
    }
    _enabled = on;
    _locked = false;
    try {
      await (await SharedPreferences.getInstance()).setBool(_key, on);
    } catch (_) {}
    notifyListeners();
    return null;
  }

  /// Asks for her fingerprint / PIN; opens Femora if it matches. Returns null, or why it could not ask.
  Future<String?> unlock({String reason = 'Unlock Femora'}) async {
    final problem = await _check(reason);
    if (problem == noScreenLock || problem == notAvailable) {
      // The phone's own screen lock was removed since: nothing can unlock Femora, so the lock is switched off
      // rather than shutting her out of her own records.
      await setEnabled(false);
      return null;
    }
    if (problem == null) {
      _locked = false;
      notifyListeners();
    }
    return problem;
  }

  Future<String?> _check(String reason) async {
    if (_prompting) return '';
    _prompting = true;
    try {
      if (!await _supported()) return noScreenLock;
      return await _authenticate(reason) ? null : '';
    } on LocalAuthException catch (e) {
      return switch (e.code) {
        LocalAuthExceptionCode.noCredentialsSet || LocalAuthExceptionCode.noBiometricsEnrolled => noScreenLock,
        LocalAuthExceptionCode.noBiometricHardware => notAvailable,
        LocalAuthExceptionCode.temporaryLockout || LocalAuthExceptionCode.biometricLockout =>
          'Too many tries. Please wait a little, or use your phone PIN.',
        _ => '', // cancelled: nothing to explain
      };
    } catch (_) {
      return notAvailable;
    } finally {
      _prompting = false;
    }
  }

  /// The app went to the background.
  void paused() {
    if (_enabled && !_prompting) _leftAt ??= now();
  }

  /// The app came back: locked again if it was away long enough.
  void resumed() {
    final left = _leftAt;
    _leftAt = null;
    if (_enabled && left != null && now().difference(left) >= relockAfter) {
      _locked = true;
      notifyListeners();
    }
  }

  static Future<bool> _systemSupported() async {
    if (kIsWeb) return false;
    return LocalAuthentication().isDeviceSupported();
  }

  static Future<bool> _systemAuthenticate(String reason) =>
      LocalAuthentication().authenticate(localizedReason: reason, persistAcrossBackgrounding: true);
}
