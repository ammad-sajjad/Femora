import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../models/health_store.dart';
import 'api_service.dart';

/// Keeps the cloud copy of her data in step with the phone (MongoDB, through the Femora server).
///
/// The phone stays the main copy: the app works offline and never waits for the cloud, except once on a new
/// phone, when an empty account is filled from her backup. After that every save is sent a few seconds later.
/// The server encrypts the backup and keeps an anonymous summary only if "Help improve Femora" is on.
/// Guests ("Look around first") are never backed up.
class CloudSync extends ChangeNotifier {
  CloudSync({http.Client? client, this.debounce = const Duration(seconds: 3), this.restoreTimeout = const Duration(seconds: 8)})
      : enabled = true,
        _client = client ?? http.Client();

  /// Does nothing at all (widget tests, and builds without a server).
  CloudSync.off()
      : enabled = false,
        debounce = Duration.zero,
        restoreTimeout = Duration.zero,
        _client = null;

  final bool enabled;
  final Duration debounce;
  final Duration restoreTimeout;
  final http.Client? _client;

  HealthStore? _store;
  String? _account; // whose data is being followed; null while nothing is
  Timer? _timer;
  bool _sending = false;
  bool _again = false;

  /// True while a new phone checks for her backup (the app shows its splash instead of the welcome questions).
  bool _checking = false;
  bool get checking => _checking;

  /// When the last backup reached the server (shown in Settings), and why the last attempt failed.
  DateTime? lastSaved;
  String? lastProblem;

  /// About to switch accounts: holds the welcome questions back until [attach] has looked for a backup.
  void begin() {
    if (!enabled) return;
    _timer?.cancel();
    _account = null;
    _checking = true;
    notifyListeners();
  }

  /// Her data has loaded for this account. A blank phone is filled from her backup; otherwise the phone is backed up.
  Future<void> attach(HealthStore store, {required bool guest}) async {
    if (!enabled) return;
    _store = store;
    store.onSaved = changed;
    final account = store.account;
    _account = guest ? null : account;
    try {
      if (guest) return;
      final remote = await _get().timeout(restoreTimeout, onTimeout: () => null);
      if (remote == null || store.account != account) return;
      final record = remote['record'];
      final settings = remote['settings'];
      if (store.isBlank && record is Map<String, dynamic>) {
        await store.restore(record);
        return; // restoring saves, and that save is backed up
      }
      if (store.isBlank && remote['exists'] == true && settings is Map) {
        // A new phone, nothing backed up: keep the choices she made before rather than switching them back on.
        store.profile
          ..cloudBackup = settings['backup'] != false
          ..improveAi = settings['improveAi'] != false;
      }
    } finally {
      if (_checking) {
        _checking = false;
        notifyListeners();
      }
    }
    changed();
  }

  /// Something was saved on the phone: back it up shortly (several quick saves become one upload).
  void changed() {
    if (!enabled || _account == null || _store?.account != _account) return;
    _timer?.cancel();
    _timer = Timer(debounce, upload);
  }

  /// Sends her choices, and her data if either choice needs it. Returns false if the server could not be reached.
  Future<bool> upload() async {
    final store = _store;
    final account = _account;
    if (!enabled || store == null || account == null || store.account != account) return false;
    if (_sending) {
      _again = true;
      return false;
    }
    _sending = true;
    try {
      final p = store.profile;
      final body = {
        'backup': p.cloudBackup,
        'improveAi': p.improveAi,
        'record': (p.cloudBackup || p.improveAi) ? store.snapshot() : null,
      };
      final r = await _client!
          .put(Uri.parse('${ApiService.baseUrl}/me/record'),
              headers: await ApiService.authHeaders({'Content-Type': 'application/json'}), body: jsonEncode(body))
          .timeout(const Duration(seconds: 20));
      if (r.statusCode == 200) {
        lastSaved = DateTime.now();
        lastProblem = null;
        notifyListeners();
        return true;
      }
      lastProblem = _detail(r) ?? 'Backup failed (${r.statusCode}).';
    } catch (_) {
      lastProblem = 'No connection: your data will be backed up when you are online.';
    } finally {
      _sending = false;
      if (_again) {
        _again = false;
        changed();
      }
    }
    notifyListeners();
    return false;
  }

  /// Stops following (sign-out). Nothing more is sent for the previous account.
  void detach() {
    _timer?.cancel();
    _account = null;
    _store?.onSaved = null;
    _store = null;
    if (_checking) {
      _checking = false;
      notifyListeners();
    }
  }

  Future<Map<String, dynamic>?> _get() async {
    try {
      final r = await _client!
          .get(Uri.parse('${ApiService.baseUrl}/me/record'), headers: await ApiService.authHeaders())
          .timeout(restoreTimeout);
      if (r.statusCode != 200) return null;
      return jsonDecode(r.body) as Map<String, dynamic>;
    } catch (_) {
      return null; // offline or no database: the phone carries on alone
    }
  }

  static String? _detail(http.Response r) {
    try {
      final d = (jsonDecode(r.body) as Map<String, dynamic>)['detail'];
      return d is String ? d : null;
    } catch (_) {
      return null;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }
}
