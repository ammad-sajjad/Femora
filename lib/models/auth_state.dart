import 'dart:async';

import 'package:flutter/foundation.dart';

import '../services/auth_service.dart';

/// Who is signed in, and every way of changing that, for the widgets to watch.
///
/// Only the account lives in Firebase. Her results, logs and conversation stay on the phone, kept under
/// this account's own keys, so signing out never sends a woman's health data anywhere.
class AuthState extends ChangeNotifier {
  /// With [accountCheckEvery], the account is re-checked on that interval while signed in, so one
  /// deactivated from the admin panel is signed out within seconds.
  AuthState({required AuthService service, Duration? accountCheckEvery}) : _service = service {
    _user = _service.current;
    _sub = _service.changes().listen((u) {
      _user = u;
      _ready = true;
      notifyListeners();
    });
    if (accountCheckEvery != null) {
      _checkTimer = Timer.periodic(accountCheckEvery, (_) => checkAccount());
    }
  }

  static const deactivatedMessage = 'Your account has been deactivated. Please contact Femora support.';

  final AuthService _service;
  StreamSubscription<AppUser?>? _sub;
  Timer? _checkTimer;
  bool _checking = false;

  AppUser? _user;
  AppUser? get user => _user;
  bool get signedIn => _user != null;

  /// False until the first answer arrives from the sign-in service, so the app can hold on a splash
  /// instead of flashing the sign-in screen at someone who is already signed in.
  bool _ready = false;
  bool get ready => _ready;

  bool _busy = false;
  bool get busy => _busy;

  String? _error;
  String? get error => _error;

  /// Good news worth showing, such as "check your inbox to confirm your email".
  String? _notice;
  String? get notice => _notice;

  /// Set while a code has been sent and she is expected to type it.
  String? _codeEmail;
  bool get awaitingCode => _codeEmail != null;
  String? get codeEmail => _codeEmail;

  /// Set when the mail server said the code's address does not exist. The code screen stays put and shows it.
  String? _codeProblem;
  String? get codeProblem => _codeProblem;

  void clearError() {
    if (_error == null && _notice == null) return;
    _error = null;
    _notice = null;
    notifyListeners();
  }

  Future<bool> _run(Future<void> Function() action) async {
    if (_busy) return false;
    _busy = true;
    _error = null;
    _notice = null;
    notifyListeners();
    try {
      await action();
      return true;
    } on VerifyEmailNotice catch (e) {
      _notice = e.message;
      return false;
    } on AuthException catch (e) {
      _error = e.message.isEmpty ? null : e.message;
      return false;
    } catch (_) {
      _error = 'Something went wrong. Please try again.';
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<bool> signIn(String email, String password) =>
      _run(() => _service.signInWithEmail(email: email, password: password));

  /// The name and password of an account being made, held only until its email code is confirmed.
  ({String name, String password})? _newAccount;

  /// True while the code on screen is for making a new account (not for signing in).
  bool get registering => _newAccount != null;

  /// Making an account starts with an email code, so a made-up address never becomes an account: the code
  /// only arrives in a real mailbox, and the account (with her password) is made once she types it.
  Future<bool> register(String name, String email, String password) async {
    final ok = await _run(() async {
      await _service.sendEmailCode(email, register: true);
      _codeEmail = email;
      _newAccount = (name: name, password: password);
    });
    if (ok) _watchDelivery();
    return ok;
  }

  Future<bool> resetPassword(String email) => _run(() => _service.sendPasswordReset(email));

  Future<bool> signInWithGoogle() => _run(() => _service.signInWithGoogle());

  Future<bool> continueAsGuest() => _run(() => _service.continueAsGuest());

  Future<bool> sendCode(String email) async {
    final ok = await _run(() async {
      await _service.sendEmailCode(email);
      _codeEmail = email;
    });
    if (ok) _watchDelivery();
    return ok;
  }

  /// For the code's 10-minute life, asks every few seconds whether the mail server refused it.
  /// A made-up address is then told so straight away, instead of waiting for a code that never comes.
  Timer? _deliveryTimer;
  static Duration deliveryCheckEvery = const Duration(seconds: 4);

  void _watchDelivery() {
    _deliveryTimer?.cancel();
    _codeProblem = null;
    var checks = 0;
    _deliveryTimer = Timer.periodic(deliveryCheckEvery, (t) async {
      final email = _codeEmail;
      if (email == null || ++checks > 150) {
        t.cancel();
        return;
      }
      final problem = await _service.emailCodeProblem(email);
      if (problem != null && _codeEmail == email) {
        t.cancel();
        _codeProblem = problem;
        notifyListeners();
      }
    });
  }

  /// Sends a fresh code to the address she is already waiting on.
  Future<bool> resendCode() {
    final email = _codeEmail;
    if (email == null) return Future.value(false);
    return _run(() => _service.sendEmailCode(email, register: registering)).then((ok) {
      if (ok) _watchDelivery();
      return ok;
    });
  }

  Future<bool> confirmCode(String code) => _run(() async {
        final email = _codeEmail;
        if (email == null) throw AuthException('Please ask for a code first.');
        try {
          await _service.confirmEmailCode(email: email, code: code);
        } on AuthException catch (e) {
          // The address turned out not to exist: no code will ever arrive, so go back to the email box.
          if (e.message.contains('does not exist')) {
            _deliveryTimer?.cancel();
            _codeProblem = e.message;
            throw AuthException(''); // shown once, as the code problem, not twice
          }
          rethrow;
        }
        final account = _newAccount;
        _newAccount = null;
        _codeEmail = null;
        _deliveryTimer?.cancel();
        if (account != null) {
          try {
            await _service.finishRegistration(name: account.name, password: account.password);
          } on AuthException catch (e) {
            _notice = e.message; // she is signed in either way; this only explains the missing password
          }
        }
      });

  void cancelCode() {
    _deliveryTimer?.cancel();
    _codeProblem = null;
    _codeEmail = null;
    _newAccount = null;
    _error = null;
    notifyListeners();
  }

  Future<bool> signOut() => _run(() => _service.signOut());

  /// For the Femora server: who is asking (see ApiService.tokenProvider).
  Future<String?> idToken() => _service.idToken();

  /// Deletes the account itself. The caller erases the data on the phone once this succeeds.
  Future<bool> deleteAccount() => _run(() => _service.deleteAccount());

  /// Signs her out, with a message saying why, if the account has been deactivated or deleted.
  Future<void> checkAccount() async {
    if (_user == null || _checking) return;
    _checking = true;
    try {
      if (await _service.stillActive()) return;
      await _service.signOut();
      _user = null;
      _codeEmail = null;
      _notice = null;
      _error = deactivatedMessage;
      notifyListeners();
    } finally {
      _checking = false;
    }
  }

  @override
  void dispose() {
    _checkTimer?.cancel();
    _deliveryTimer?.cancel();
    _sub?.cancel();
    super.dispose();
  }
}
