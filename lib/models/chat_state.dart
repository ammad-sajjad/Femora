import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/local_crypto.dart';

import '../services/api_service.dart';
import 'health_store.dart';

class ChatMsg {
  final String id;
  final String text;
  final bool isUser;
  final DateTime time;
  final bool urgent; // the server flagged this exchange as needing a doctor now
  final bool offline; // answered by the server's offline fallback, not the language model
  final List<String> sources; // trusted pages the answer was based on (for example "NHS: Period pain")

  const ChatMsg(
      {required this.id, required this.text, required this.isUser, required this.time, this.urgent = false, this.offline = false, this.sources = const []});

  Map<String, dynamic> toJson() =>
      {'id': id, 'text': text, 'isUser': isUser, 'time': time.toIso8601String(), 'urgent': urgent, 'offline': offline, 'sources': sources};

  factory ChatMsg.fromJson(Map<String, dynamic> j) => ChatMsg(
        id: j['id'] as String,
        text: j['text'] as String,
        isUser: j['isUser'] as bool,
        time: DateTime.parse(j['time'] as String),
        urgent: (j['urgent'] as bool?) ?? false,
        offline: (j['offline'] as bool?) ?? false,
        sources: [for (final x in (j['sources'] as List?) ?? const []) x as String],
      );
}

/// The conversation with the AI companion. History is kept on the phone.
class ChatState extends ChangeNotifier {
  static const _legacyKey = 'companion_chat_v1';

  String _account = 'guest';
  String get _key => 'companion_chat_v1_$_account';

  /// Loads the conversation belonging to [id] and forgets the one on screen.
  Future<void> useAccount(String id) async {
    if (id == _account) return;
    _account = id;
    _messages = [];
    _error = null;
    notifyListeners();
    await load();
  }
  static const maxStored = 60;
  static const maxHistoryForModel = 9; // previous messages sent along with the new one (the server accepts 12 in total)

  final ApiService _api;

  ChatState({ApiService? api}) : _api = api ?? ApiService();

  List<ChatMsg> _messages = [];
  List<ChatMsg> get messages => List.unmodifiable(_messages);

  bool _sending = false;
  bool get sending => _sending;

  String? _error;
  String? get error => _error;

  String? _lastQuestion;
  String? get lastQuestion => _lastQuestion;

  int _seq = 0;
  String _nextId() => '${DateTime.now().microsecondsSinceEpoch}-${_seq++}';

  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      // A conversation saved before accounts existed belongs to whoever signs in first on this phone.
      if (!prefs.containsKey(_key) && prefs.containsKey(_legacyKey)) {
        await prefs.setString(_key, prefs.getString(_legacyKey)!);
        await prefs.remove(_legacyKey);
      }
      String? raw;
      try {
        raw = await LocalCrypto.open(prefs.getString(_key));
      } on UnreadableData {
        await prefs.remove(_key); // the phone's key was reset: start a new conversation
      }
      if (raw != null) {
        _messages = (jsonDecode(raw) as List).map((e) => ChatMsg.fromJson(e as Map<String, dynamic>)).toList();
      }
    } catch (_) {
      _messages = [];
    }
    notifyListeners();
  }

  Future<void> _save() async {
    try {
      final keep = _messages.length > maxStored ? _messages.sublist(_messages.length - maxStored) : _messages;
      // Encrypted on the phone, like the health records (LocalCrypto).
      await (await SharedPreferences.getInstance())
          .setString(_key, await LocalCrypto.seal(jsonEncode(keep.map((m) => m.toJson()).toList())));
    } catch (_) {}
  }

  Future<void> clear() async {
    _messages = [];
    _error = null;
    notifyListeners();
    await _save();
  }

  /// Sends [text] to the companion. Returns the reply text on success, or null on failure ([error] then says why).
  Future<String?> send(String text, {required HealthStore store, DateTime? lastSelfExam, bool willBeSpoken = false}) async {
    final question = text.trim();
    if (question.isEmpty || _sending) return null;
    _error = null;
    _lastQuestion = question;

    // Recent turns for the model: it must start with a user message
    var history = List<ChatMsg>.of(_messages);
    if (history.length > maxHistoryForModel) history = history.sublist(history.length - maxHistoryForModel);
    while (history.isNotEmpty && !history.first.isUser) {
      history = history.sublist(1);
    }
    final wire = [
      for (final m in history) {'role': m.isUser ? 'user' : 'assistant', 'text': m.text},
      {'role': 'user', 'text': question},
    ];

    _messages = [..._messages, ChatMsg(id: _nextId(), text: question, isUser: true, time: DateTime.now())];
    _sending = true;
    notifyListeners();
    await _save();

    String? reply;
    try {
      final context = store.profile.personalize ? store.companionContext(lastSelfExam: lastSelfExam) : null;
      final r = await _api.chat(
          messages: wire, context: (context == null || context.isEmpty) ? null : context, brief: willBeSpoken);
      _messages = [..._messages, ChatMsg(id: _nextId(), text: r.reply, isUser: false, time: DateTime.now(), urgent: r.urgency == 'urgent', offline: !r.fromModel, sources: r.sources)];
      reply = r.reply;
    } on ApiException catch (e) {
      _error = e.message;
    } finally {
      _sending = false;
      notifyListeners();
      await _save();
    }
    return reply;
  }

  /// Removes the last unanswered question so it can be re-sent (used by "Try again").
  String? takeLastUnanswered() {
    if (_messages.isNotEmpty && _messages.last.isUser) {
      final q = _messages.last.text;
      _messages = _messages.sublist(0, _messages.length - 1);
      _error = null;
      notifyListeners();
      return q;
    }
    return null;
  }
}
