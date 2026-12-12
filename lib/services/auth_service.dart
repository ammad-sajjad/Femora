import 'dart:async';
import 'dart:convert';

import 'package:firebase_auth/firebase_auth.dart' as fb;
import 'package:google_sign_in/google_sign_in.dart';
import 'package:http/http.dart' as http;

import 'api_service.dart';

/// Who is signed in, in the app's own terms.
///
/// The rest of Femora never sees a Firebase type: [id] is what the on-device store is keyed by, so her
/// results follow her account on this phone and nobody else's account can read them.
class AppUser {
  const AppUser({required this.id, this.email, this.name, this.phone, this.isGuest = false});

  final String id;
  final String? email;
  final String? name;
  final String? phone;

  /// Signed in anonymously: she is trying the app without giving any details yet.
  final bool isGuest;

  /// What to call her before the profile has a name.
  String get label => name?.trim().isNotEmpty == true ? name!.trim() : (email ?? phone ?? 'Guest');
}

/// Anything that can sign a woman in. Behind an interface so widget tests run without Firebase.
abstract class AuthService {
  /// Fires on sign-in, sign-out and account linking. Emits the current value first.
  Stream<AppUser?> changes();

  AppUser? get current;

  Future<AppUser> signInWithEmail({required String email, required String password});

  /// After a new account's email code is confirmed (she is then signed in): saves her name and password.
  Future<void> finishRegistration({required String name, required String password});

  Future<void> sendPasswordReset(String email);

  Future<AppUser> signInWithGoogle();

  /// Anonymous sign-in, so she can look around before deciding to register.
  Future<AppUser> continueAsGuest();

  /// Emails her a 6-digit sign-in code. Replaces SMS codes, which Firebase only sends on its paid plan.
  /// With [register], an address that already has a confirmed account is refused ("please sign in instead").
  Future<void> sendEmailCode(String email, {bool register = false});

  Future<AppUser> confirmEmailCode({required String email, required String code});

  /// While she waits for a code: the reason it can never arrive (the mailbox does not exist), or null.
  Future<String?> emailCodeProblem(String email);

  Future<void> signOut();

  /// The signed-in user's ID token for the Femora server (Firebase refreshes it before it expires), or null.
  Future<String?> idToken();

  /// Deletes her account for good (the server removes it from Firebase), then signs her out. The app erases her
  /// data on this phone separately. Throws [AuthException] if it could not be deleted.
  Future<void> deleteAccount();

  /// False once the account has been deactivated or deleted (e.g. from the admin panel). A failed network
  /// check counts as still active, so a bad connection never signs her out.
  Future<bool> stillActive();
}

/// Raised for every failure, already worded for a woman rather than a developer.
class AuthException implements Exception {
  AuthException(this.message);

  final String message;

  @override
  String toString() => message;
}

/// Not a failure: the account exists but its email must be confirmed first. Shown as a notice, not an error.
class VerifyEmailNotice extends AuthException {
  VerifyEmailNotice(super.message);
}

/// The real implementation, on Firebase Authentication.
///
/// Firebase was chosen because Femora's backend is a laptop behind a temporary tunnel: sign-in has to keep
/// working when that machine is off, and no one here should be storing passwords. Only the account lives in
/// Firebase; every health result stays on the phone.
class FirebaseAuthService implements AuthService {
  FirebaseAuthService({fb.FirebaseAuth? auth}) : _auth = auth ?? fb.FirebaseAuth.instance;

  final fb.FirebaseAuth _auth;
  bool _googleReady = false;

  /// A password account whose email was never confirmed. It is treated as signed out, so a made-up
  /// address cannot get into the app. Google and email-code accounts are confirmed by their sign-in.
  static bool _unverified(fb.User u) =>
      !u.isAnonymous && !u.emailVerified && u.providerData.any((p) => p.providerId == 'password');

  AppUser? _wrap(fb.User? u) => u == null || _unverified(u)
      ? null
      : AppUser(
          id: u.uid,
          email: u.email,
          name: u.displayName,
          phone: u.phoneNumber,
          isGuest: u.isAnonymous,
        );

  @override
  Stream<AppUser?> changes() => _auth.userChanges().map(_wrap);

  @override
  AppUser? get current => _wrap(_auth.currentUser);

  /// Runs [action] and turns Firebase's error codes into something worth reading on a phone.
  Future<AppUser> _guard(Future<fb.UserCredential> Function() action) async {
    try {
      final credential = await action();
      final user = _wrap(credential.user);
      if (user == null) throw AuthException('Could not sign in. Please try again.');
      return user;
    } on fb.FirebaseAuthException catch (e) {
      throw AuthException(_message(e));
    } on AuthException {
      rethrow;
    } catch (_) {
      throw AuthException('Could not reach the sign-in service. Please check your connection.');
    }
  }

  String _message(fb.FirebaseAuthException e) {
    switch (e.code) {
      case 'invalid-email':
        return 'That email address does not look right.';
      case 'user-disabled':
        return 'This account has been disabled.';
      case 'user-not-found':
      case 'wrong-password':
      case 'invalid-credential':
        return 'That email or password is not correct.';
      case 'email-already-in-use':
        return 'An account already exists for that email. Please sign in instead.';
      case 'weak-password':
        return 'Please choose a password of at least six characters.';
      case 'network-request-failed':
        return 'No connection. Please check your internet and try again.';
      case 'too-many-requests':
        return 'Too many attempts. Please wait a few minutes and try again.';
      case 'invalid-verification-code':
        return 'That code is not correct. Please check the message and try again.';
      case 'invalid-phone-number':
        return 'That phone number does not look right. Include the country code, like +92.';
      case 'operation-not-allowed':
        return 'This way of signing in is switched off right now. Please try another way.';
      case 'account-exists-with-different-credential':
        return 'This email already has a Femora account. Please sign in the way you did before (password, Google or email code).';
      case 'missing-email':
        return 'Please enter your email address.';
      case 'missing-password':
        return 'Please enter your password.';
      case 'user-token-expired':
      case 'invalid-user-token':
      case 'requires-recent-login':
        return 'Your session has ended. Please sign in again.';
      case 'invalid-custom-token':
      case 'custom-token-mismatch':
        return 'Could not finish signing in with the code. Please ask for a new one.';
      case 'internal-error':
        return 'The sign-in service had a problem. Please try again in a minute.';
      case 'billing-not-enabled':
      case 'quota-exceeded':
        return 'Text-message codes are not available right now. Please sign in with email or Google instead.';
      default:
        // Firebase's own text is written for developers (and can mention API keys), so it is not shown to her.
        return 'Could not sign in right now (${e.code}). Please try again.';
    }
  }

  @override
  Future<AppUser> signInWithEmail({required String email, required String password}) async {
    try {
      final credential = await _auth.signInWithEmailAndPassword(email: email.trim(), password: password);
      final u = credential.user;
      if (u == null) throw AuthException('Could not sign in. Please try again.');
      if (_unverified(u)) {
        try {
          await u.reload();
        } catch (_) {} // offline: judge by what we have
        final fresh = _auth.currentUser ?? u;
        if (_unverified(fresh)) {
          // No link is sent: Firebase would mail any address, real or not. The email code checks the mailbox first.
          await _auth.signOut();
          throw VerifyEmailNotice('This email address was never confirmed. Tap "Continue with email code" below '
              'to confirm it with a code and sign in.');
        }
        return _wrap(fresh)!;
      }
      return _wrap(u)!;
    } on fb.FirebaseAuthException catch (e) {
      throw AuthException(_message(e));
    } on AuthException {
      rethrow;
    } catch (_) {
      throw AuthException('Could not reach the sign-in service. Please check your connection.');
    }
  }

  /// A new account is made through the email code, never with createUserWithEmailAndPassword: that sends Firebase's
  /// confirmation link to any address typed, real or not. The code proves the mailbox first; only then is the
  /// password added to the account.
  @override
  Future<void> finishRegistration({required String name, required String password}) async {
    final u = _auth.currentUser;
    final email = u?.email;
    if (u == null || email == null) throw AuthException('Could not finish making your account. Please try again.');
    try {
      try {
        await u.linkWithCredential(fb.EmailAuthProvider.credential(email: email, password: password));
      } on fb.FirebaseAuthException catch (e) {
        if (e.code != 'provider-already-linked') rethrow;
        await u.updatePassword(password); // the account already had a (replaced) password: set hers
      }
      if (name.trim().isNotEmpty) await u.updateDisplayName(name.trim());
    } on fb.FirebaseAuthException catch (e) {
      throw AuthException('Your account is ready, but your password could not be saved (${_message(e)}). '
          'You can sign in with an email code and set a password with "Forgot password?".');
    } catch (_) {
      throw AuthException('Your account is ready, but your password could not be saved. '
          'You can sign in with an email code and set a password with "Forgot password?".');
    }
  }

  @override
  Future<void> sendPasswordReset(String email) async {
    try {
      await _auth.sendPasswordResetEmail(email: email.trim());
    } on fb.FirebaseAuthException catch (e) {
      throw AuthException(_message(e));
    } catch (_) {
      throw AuthException('No connection. Please check your internet and try again.');
    }
  }

  @override
  Future<AppUser> signInWithGoogle() async {
    try {
      if (!_googleReady) {
        await GoogleSignIn.instance.initialize();
        _googleReady = true;
      }
      if (!GoogleSignIn.instance.supportsAuthenticate()) {
        throw AuthException('Google sign-in is not available on this device.');
      }
      final account = await GoogleSignIn.instance.authenticate();
      final idToken = account.authentication.idToken;
      if (idToken == null) throw AuthException('Google did not return a sign-in token. Please try again.');
      final credential = fb.GoogleAuthProvider.credential(idToken: idToken);
      return await _guard(() => _auth.signInWithCredential(credential));
    } on GoogleSignInException catch (e) {
      if (e.code == GoogleSignInExceptionCode.canceled) {
        throw AuthException('Google sign-in was cancelled.');
      }
      throw AuthException('Google sign-in did not work. Please try another way.');
    } on AuthException {
      rethrow;
    } catch (_) {
      throw AuthException('Google sign-in did not work. Please check your connection and try again.');
    }
  }

  @override
  Future<AppUser> continueAsGuest() => _guard(() => _auth.signInAnonymously());

  @override
  Future<void> sendEmailCode(String email, {bool register = false}) async {
    await _postToServer('/auth/email/start', {'email': email.trim(), if (register) 'purpose': 'register'});
  }

  @override
  Future<AppUser> confirmEmailCode({required String email, required String code}) async {
    final body = await _postToServer('/auth/email/verify', {'email': email.trim(), 'code': code.trim()});
    final token = body['token'];
    if (token is! String) throw AuthException('Could not sign in. Please ask for a new code.');
    return _guard(() => _auth.signInWithCustomToken(token));
  }

  @override
  Future<String?> emailCodeProblem(String email) async {
    try {
      final r = await http
          .post(Uri.parse('${ApiService.baseUrl}/auth/email/status'),
              headers: {'Content-Type': 'application/json'}, body: jsonEncode({'email': email.trim()}))
          .timeout(const Duration(seconds: 15));
      if (r.statusCode != 200) return null;
      final data = jsonDecode(r.body) as Map<String, dynamic>;
      if (data['state'] != 'bounced') return null;
      final detail = data['detail'];
      return detail is String ? detail : 'This email address does not exist. Please check it and try again.';
    } catch (_) {
      return null; // no connection: keep waiting, the code may still arrive
    }
  }

  /// The email code lives on the Femora server, which emails it and swaps a correct code for a Firebase token.
  Future<Map<String, dynamic>> _postToServer(String path, Map<String, String> body) async {
    final http.Response r;
    try {
      r = await http
          .post(Uri.parse('${ApiService.baseUrl}$path'), headers: {'Content-Type': 'application/json'}, body: jsonEncode(body))
          .timeout(const Duration(seconds: 60)); // the server waits a few seconds to hear the email was delivered
    } catch (_) {
      throw AuthException('No connection. Please check your internet and try again.');
    }
    Map<String, dynamic> data = {};
    try {
      data = jsonDecode(r.body) as Map<String, dynamic>;
    } catch (_) {}
    if (r.statusCode != 200) {
      final detail = data['detail'];
      if (detail is String && detail.isNotEmpty) throw AuthException(detail);
      throw AuthException(switch (r.statusCode) {
        409 => 'An account with this email already exists. Please sign in instead.',
        422 => 'That email address does not look right.',
        429 => 'Too many tries. Please wait a minute and try again.',
        >= 500 => 'The Femora server is not responding right now. Please try again in a few minutes, '
            'or sign in with Google or your password.',
        _ => 'Something went wrong. Please try again.',
      });
    }
    return data;
  }

  @override
  Future<String?> idToken() async => _auth.currentUser?.getIdToken();

  @override
  Future<void> deleteAccount() async {
    final String? token;
    try {
      token = await _auth.currentUser?.getIdToken(true);
    } catch (_) {
      throw AuthException('No connection. Please check your internet and try again.');
    }
    if (token == null) throw AuthException('Please sign in again, then delete your account.');
    final http.Response r;
    try {
      r = await http
          .post(Uri.parse('${ApiService.baseUrl}/auth/account/delete'), headers: {'Authorization': 'Bearer $token'})
          .timeout(const Duration(seconds: 30));
    } catch (_) {
      throw AuthException('No connection. Please check your internet and try again.');
    }
    if (r.statusCode != 200) {
      String? detail;
      try {
        detail = (jsonDecode(r.body) as Map<String, dynamic>)['detail'] as String?;
      } catch (_) {}
      throw AuthException(detail ?? 'Your account could not be deleted right now. Please try again in a minute.');
    }
    await signOut();
  }

  @override
  Future<bool> stillActive() async {
    final u = _auth.currentUser;
    if (u == null) return true;
    try {
      await u.reload();
      return true;
    } on fb.FirebaseAuthException catch (e) {
      return !const {'user-disabled', 'user-not-found', 'user-token-expired', 'invalid-user-token'}.contains(e.code);
    } catch (_) {
      return true;
    }
  }

  @override
  Future<void> signOut() async {
    if (_googleReady) {
      try {
        await GoogleSignIn.instance.signOut();
      } catch (_) {
        // Signing out of Google is a courtesy; failing it must not trap her in the app.
      }
    }
    await _auth.signOut();
  }
}

/// In-memory auth service used on platforms where Firebase is not configured (e.g. Web).
class GuestAuthService implements AuthService {
  GuestAuthService({AppUser? initialUser})
      : _user = initialUser ?? const AppUser(id: 'web_guest', name: 'Ayesha', isGuest: true) {
    _controller.add(_user);
  }

  final _controller = StreamController<AppUser?>.broadcast();
  AppUser? _user;

  @override
  Stream<AppUser?> changes() async* {
    yield _user;
    yield* _controller.stream;
  }

  @override
  AppUser? get current => _user;

  @override
  Future<AppUser> signInWithEmail({required String email, required String password}) async {
    _user = AppUser(id: 'user_${email.hashCode.abs()}', email: email, name: email.split('@').first);
    _controller.add(_user);
    return _user!;
  }

  @override
  Future<void> finishRegistration({required String name, required String password}) async {
    final u = _user;
    if (u != null && name.trim().isNotEmpty) {
      _user = AppUser(id: u.id, email: u.email, name: name.trim());
      _controller.add(_user);
    }
  }

  @override
  Future<void> sendPasswordReset(String email) async {}

  @override
  Future<AppUser> signInWithGoogle() async {
    _user = const AppUser(id: 'google_web_user', email: 'ayesha@gmail.com', name: 'Ayesha');
    _controller.add(_user);
    return _user!;
  }

  @override
  Future<AppUser> continueAsGuest() async {
    _user = const AppUser(id: 'web_guest', name: 'Guest', isGuest: true);
    _controller.add(_user);
    return _user!;
  }

  @override
  Future<void> sendEmailCode(String email, {bool register = false}) async {}

  @override
  Future<AppUser> confirmEmailCode({required String email, required String code}) async {
    _user = AppUser(id: 'user_${email.hashCode.abs()}', email: email, name: email.split('@').first);
    _controller.add(_user);
    return _user!;
  }

  @override
  Future<String?> emailCodeProblem(String email) async => null;

  @override
  Future<bool> stillActive() async => true;

  @override
  Future<String?> idToken() async => null;

  @override
  Future<void> deleteAccount() => signOut();

  @override
  Future<void> signOut() async {
    _user = null;
    _controller.add(null);
  }
}

