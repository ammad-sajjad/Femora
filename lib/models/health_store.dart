import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/local_crypto.dart';

import 'breast.dart';
import 'cycle_engine.dart';
import 'hormone_insights.dart';
import 'pcos.dart';
import 'pulse.dart';
import 'report_reader.dart';

/// Everything Femora knows about the user, stored on the phone only.
/// The AI companion and the health report both read from here, which is what makes the app feel like one product.
class HealthProfile {
  String name;
  int? age;
  double? heightCm;
  double? weightKg;
  Set<String> concerns; // pcos, cycle, pregnancy, breast
  String language; // en | ur
  bool personalize; // share a name-free summary with the AI companion
  bool onboarded;
  bool reportReaderConsent; // agreed that a report photo may be sent to the AI reader
  bool cloudBackup; // keep an encrypted copy in Femora's database (on by default; she is told and can turn it off)
  bool improveAi; // share an anonymous summary to help improve Femora's predictions (on by default, same notice)
  bool privacyNoticeSeen; // the one-time notice about the two choices above has been shown

  HealthProfile({
    this.name = '',
    this.age,
    this.heightCm,
    this.weightKg,
    Set<String>? concerns,
    this.language = 'en',
    this.personalize = true,
    this.onboarded = false,
    this.reportReaderConsent = false,
    this.cloudBackup = true,
    this.improveAi = true,
    this.privacyNoticeSeen = false,
  }) : concerns = concerns ?? <String>{};

  double? get bmi => (heightCm != null && weightKg != null && heightCm! > 0) ? weightKg! / ((heightCm! / 100) * (heightCm! / 100)) : null;

  String get firstName => name.trim().split(RegExp(r'\s+')).first;

  Map<String, dynamic> toJson() => {
        'name': name,
        'age': age,
        'heightCm': heightCm,
        'weightKg': weightKg,
        'concerns': concerns.toList(),
        'language': language,
        'personalize': personalize,
        'onboarded': onboarded,
        'reportReaderConsent': reportReaderConsent,
        'cloudBackup': cloudBackup,
        'improveAi': improveAi,
        'privacyNoticeSeen': privacyNoticeSeen,
      };

  factory HealthProfile.fromJson(Map<String, dynamic> j) => HealthProfile(
        name: (j['name'] as String?) ?? '',
        age: (j['age'] as num?)?.toInt(),
        heightCm: (j['heightCm'] as num?)?.toDouble(),
        weightKg: (j['weightKg'] as num?)?.toDouble(),
        concerns: ((j['concerns'] as List?) ?? const []).cast<String>().toSet(),
        language: (j['language'] as String?) ?? 'en',
        personalize: (j['personalize'] as bool?) ?? true,
        onboarded: (j['onboarded'] as bool?) ?? false,
        reportReaderConsent: (j['reportReaderConsent'] as bool?) ?? false,
        cloudBackup: (j['cloudBackup'] as bool?) ?? true,
        improveAi: (j['improveAi'] as bool?) ?? true,
        privacyNoticeSeen: (j['privacyNoticeSeen'] as bool?) ?? false,
      );
}

class PcosSummary {
  final DateTime date;
  final int percent;
  final String level; // low | medium | high
  final double bmi;
  final List<String> factors;

  /// Every answer of the questionnaire (as sent to the model), so a result can be explained later and, with her
  /// permission, used anonymously to retrain the model. Null for results saved before answers were kept.
  final Map<String, dynamic>? answers;

  /// Her own answer to "Has a doctor confirmed PCOS?": yes | no | notChecked, or null if she has not said.
  /// This is the label that turns an anonymous result into a training example.
  final String? doctorConfirmed;

  static const confirmations = ['yes', 'no', 'notChecked'];

  const PcosSummary({required this.date, required this.percent, required this.level, required this.bmi, required this.factors, this.answers, this.doctorConfirmed});

  PcosSummary withDoctorConfirmed(String? value) =>
      PcosSummary(date: date, percent: percent, level: level, bmi: bmi, factors: factors, answers: answers, doctorConfirmed: value);

  Map<String, dynamic> toJson() => {
        'date': date.toIso8601String(),
        'percent': percent,
        'level': level,
        'bmi': bmi,
        'factors': factors,
        if (answers != null) 'answers': answers,
        if (doctorConfirmed != null) 'doctorConfirmed': doctorConfirmed,
      };

  factory PcosSummary.fromJson(Map<String, dynamic> j) => PcosSummary(
        date: DateTime.parse(j['date'] as String),
        percent: (j['percent'] as num).toInt(),
        level: j['level'] as String,
        bmi: (j['bmi'] as num).toDouble(),
        factors: (j['factors'] as List).cast<String>(),
        answers: (j['answers'] as Map?)?.cast<String, dynamic>(),
        doctorConfirmed: confirmations.contains(j['doctorConfirmed']) ? j['doctorConfirmed'] as String : null,
      );
}

class BreastRiskSummary {
  final DateTime date;
  final double probability;
  final double average;
  final double relativeRisk;
  final String level;
  final String ageGroup;
  final List<String> factors;
  final List<String> redFlags; // "Breast Lump (urgent)"

  const BreastRiskSummary({
    required this.date,
    required this.probability,
    required this.average,
    required this.relativeRisk,
    required this.level,
    required this.ageGroup,
    required this.factors,
    required this.redFlags,
  });

  Map<String, dynamic> toJson() => {
        'date': date.toIso8601String(),
        'probability': probability,
        'average': average,
        'relativeRisk': relativeRisk,
        'level': level,
        'ageGroup': ageGroup,
        'factors': factors,
        'redFlags': redFlags,
      };

  factory BreastRiskSummary.fromJson(Map<String, dynamic> j) => BreastRiskSummary(
        date: DateTime.parse(j['date'] as String),
        probability: (j['probability'] as num).toDouble(),
        average: (j['average'] as num).toDouble(),
        relativeRisk: (j['relativeRisk'] as num).toDouble(),
        level: j['level'] as String,
        ageGroup: j['ageGroup'] as String,
        factors: (j['factors'] as List).cast<String>(),
        redFlags: (j['redFlags'] as List).cast<String>(),
      );
}

class ScanSummary {
  final DateTime date;
  final String prediction; // normal | benign | malignant
  final String title;
  final double confidence;
  final Map<String, double> probabilities;
  final double modelAccuracy;

  const ScanSummary({
    required this.date,
    required this.prediction,
    required this.title,
    required this.confidence,
    required this.probabilities,
    required this.modelAccuracy,
  });

  Map<String, dynamic> toJson() => {
        'date': date.toIso8601String(),
        'prediction': prediction,
        'title': title,
        'confidence': confidence,
        'probabilities': probabilities,
        'modelAccuracy': modelAccuracy,
      };

  factory ScanSummary.fromJson(Map<String, dynamic> j) => ScanSummary(
        date: DateTime.parse(j['date'] as String),
        prediction: j['prediction'] as String,
        title: j['title'] as String,
        confidence: (j['confidence'] as num).toDouble(),
        probabilities: (j['probabilities'] as Map).map((k, v) => MapEntry(k as String, (v as num).toDouble())),
        modelAccuracy: (j['modelAccuracy'] as num).toDouble(),
      );
}

class SymptomLog {
  final DateTime date; // the day, without time
  final List<String> symptoms;
  final String? mood; // great | good | okay | low | bad
  final String notes;
  final double? sleepHours; // 0 to 14, in half hours
  final int? stress; // 1 (calm) to 5 (very high)
  final int? energy; // 1 (very low) to 5 (great)
  final String? flow; // spotting | light | medium | heavy (bleeding that day)

  static const flows = ['spotting', 'light', 'medium', 'heavy'];

  const SymptomLog({required this.date, required this.symptoms, this.mood, this.notes = '', this.sleepHours, this.stress, this.energy, this.flow});

  /// Mood as a number for charts: bad 1 ... great 5 (null when not logged).
  int? get moodScore => const {'bad': 1, 'low': 2, 'okay': 3, 'good': 4, 'great': 5}[mood];

  Map<String, dynamic> toJson() => {
        'date': date.toIso8601String(),
        'symptoms': symptoms,
        'mood': mood,
        'notes': notes,
        'sleepHours': sleepHours,
        'stress': stress,
        'energy': energy,
        if (flow != null) 'flow': flow,
      };

  factory SymptomLog.fromJson(Map<String, dynamic> j) => SymptomLog(
        date: DateTime.parse(j['date'] as String),
        symptoms: (j['symptoms'] as List).cast<String>(),
        mood: j['mood'] as String?,
        notes: (j['notes'] as String?) ?? '',
        sleepHours: (j['sleepHours'] as num?)?.toDouble(),
        stress: (j['stress'] as num?)?.toInt(),
        energy: (j['energy'] as num?)?.toInt(),
        flow: flows.contains(j['flow']) ? j['flow'] as String : null,
      );
}

class HealthStore extends ChangeNotifier {
  static const _legacyKey = 'health_store_v1'; // written before accounts existed
  static const _legacyHeatKey = 'health_scan_heatmap_v1';
  static const maxLogs = 365;

  /// Whose data this is. Results, logs and the scan heatmap are stored under this account's own keys, so
  /// signing in as someone else on a shared phone never shows her the previous woman's results.
  String _account = 'guest';
  String get account => _account;

  String get _key => 'health_store_v1_$_account';
  String get _heatKey => 'health_scan_heatmap_v1_$_account';

  bool _loaded = false;
  bool get loaded => _loaded;

  HealthProfile profile = HealthProfile();
  PcosSummary? pcos;
  BreastRiskSummary? breastRisk;
  ScanSummary? scan;
  Uint8List? scanHeatmap; // heatmap image of the latest scan (for the report)
  List<SymptomLog> logs = [];
  List<PeriodEntry> periods = []; // every period the user logged, oldest first
  List<ExplainedReport> reports = []; // medical reports explained from photos, newest first (text only, never the photo)
  List<HeartReading> heartReadings = []; // fingertip heart rate checks, oldest first

  /// Called whenever the period history may have changed (reminders are recalculated from it).
  void Function()? onCycleChanged;

  /// Called after Delete all my data, so other on-device stores (reminders) can erase theirs too.
  void Function()? onCleared;

  /// Injectable clock, so tests can pin "today".
  DateTime Function() now = DateTime.now;

  /// Switches to another signed-in account and loads that account's data.
  Future<void> useAccount(String id) async {
    if (id == _account && _loaded) return;
    _account = id;
    _loaded = false;
    profile = HealthProfile();
    pcos = null;
    breastRisk = null;
    scan = null;
    scanHeatmap = null;
    logs = [];
    periods = [];
    reports = [];
    heartReadings = [];
    notifyListeners();
    await load();
  }

  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      // Anything saved before accounts existed belongs to whoever is signing in first on this phone.
      if (!prefs.containsKey(_key) && prefs.containsKey(_legacyKey)) {
        await prefs.setString(_key, prefs.getString(_legacyKey)!);
        final heat = prefs.getString(_legacyHeatKey);
        if (heat != null) await prefs.setString(_heatKey, heat);
        await prefs.remove(_legacyKey);
        await prefs.remove(_legacyHeatKey);
      }
      final raw = await _open(prefs, _key);
      if (raw != null) {
        _apply(jsonDecode(raw) as Map<String, dynamic>);
      }
      final heat = await _open(prefs, _heatKey);
      scanHeatmap = heat == null ? null : base64Decode(heat);
    } catch (_) {
      // A damaged file must never block the app: start clean
    }
    _loaded = true;
    notifyListeners();
    onCycleChanged?.call();
  }

  void _apply(Map<String, dynamic> j) {
    profile = HealthProfile.fromJson(j['profile'] as Map<String, dynamic>);
    pcos = j['pcos'] == null ? null : PcosSummary.fromJson(j['pcos'] as Map<String, dynamic>);
    breastRisk = j['breastRisk'] == null ? null : BreastRiskSummary.fromJson(j['breastRisk'] as Map<String, dynamic>);
    scan = j['scan'] == null ? null : ScanSummary.fromJson(j['scan'] as Map<String, dynamic>);
    logs = ((j['logs'] as List?) ?? const []).map((e) => SymptomLog.fromJson(e as Map<String, dynamic>)).toList();
    periods = ((j['periods'] as List?) ?? const []).map((e) => PeriodEntry.fromJson(e as Map<String, dynamic>)).toList();
    reports = ((j['reports'] as List?) ?? const []).map((e) => ExplainedReport.fromJson(e as Map<String, dynamic>)).toList();
    heartReadings = ((j['heart'] as List?) ?? const []).map((e) => HeartReading.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Everything this account has on the phone, as one JSON record (what is saved, and what the cloud backup holds).
  /// The scan heatmap image is not part of it: images never leave the phone.
  Map<String, dynamic> snapshot() => {
        'profile': profile.toJson(),
        'pcos': pcos?.toJson(),
        'breastRisk': breastRisk?.toJson(),
        'scan': scan?.toJson(),
        'logs': logs.map((l) => l.toJson()).toList(),
        'periods': periods.map((e) => e.toJson()).toList(),
        'reports': reports.map((e) => e.toJson()).toList(),
        'heart': heartReadings.map((e) => e.toJson()).toList(),
      };

  /// Nothing has been entered for this account on this phone yet (so a cloud backup may be restored into it).
  bool get isBlank =>
      !profile.onboarded && periods.isEmpty && logs.isEmpty && pcos == null && breastRisk == null && scan == null &&
      reports.isEmpty && heartReadings.isEmpty;

  /// Brings back a cloud backup on a new phone. A record that cannot be read leaves the phone as it was.
  Future<bool> restore(Map<String, dynamic> record) async {
    final before = snapshot();
    try {
      _apply(record);
    } catch (_) {
      _apply(before);
      return false;
    }
    notifyListeners();
    await _save();
    onCycleChanged?.call();
    return true;
  }

  /// Called after every save, so the cloud backup can follow (see CloudSync).
  void Function()? onSaved;

  /// A saved value, decrypted. One that cannot be decrypted (the phone's key was reset) is set aside under
  /// `<key>_unreadable` instead of being overwritten, and the app starts clean.
  Future<String?> _open(SharedPreferences prefs, String key) async {
    final stored = prefs.getString(key);
    try {
      return await LocalCrypto.open(stored);
    } on UnreadableData {
      await prefs.setString('${key}_unreadable', stored!);
      await prefs.remove(key);
      return null;
    }
  }

  // Health records are encrypted on the phone (AES-256-GCM, key in the Android Keystore): see LocalCrypto.
  Future<void> _save() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        _key,
        await LocalCrypto.seal(jsonEncode(snapshot())),
      );
      if (scanHeatmap == null) {
        await prefs.remove(_heatKey);
      } else {
        await prefs.setString(_heatKey, await LocalCrypto.seal(base64Encode(scanHeatmap!)));
      }
    } catch (_) {}
    onSaved?.call();
  }

  Future<void> saveProfile(HealthProfile p) async {
    profile = p;
    notifyListeners();
    await _save();
  }

  /// Saves a PCOS result with the answers behind it. A doctor's confirmation she gave earlier is kept:
  /// retaking the questionnaire does not change whether a doctor confirmed PCOS.
  void recordPcos(PcosResult r, [PcosAnswers? answers]) {
    pcos = PcosSummary(
      date: now(),
      percent: r.percent,
      level: r.riskLevel.name,
      bmi: r.bmi,
      factors: r.factors.map((f) => f.label).toList(),
      answers: answers?.toJson(),
      doctorConfirmed: pcos?.doctorConfirmed,
    );
    notifyListeners();
    _save();
  }

  /// Her answer to "Has a doctor confirmed PCOS?" (yes | no | notChecked; null clears it).
  void setPcosDoctorConfirmed(String? value) {
    final current = pcos;
    if (current == null || current.doctorConfirmed == value) return;
    if (value != null && !PcosSummary.confirmations.contains(value)) return;
    pcos = current.withDoctorConfirmed(value);
    notifyListeners();
    _save();
  }

  void recordBreastRisk(BreastRiskResult r) {
    breastRisk = BreastRiskSummary(
      date: now(),
      probability: r.probability,
      average: r.averageProbability,
      relativeRisk: r.relativeRisk,
      level: r.riskLevel.name,
      ageGroup: r.ageGroup,
      factors: r.factors.map((f) => f.label).toList(),
      redFlags: r.redFlags.map((f) => '${f.label} (${f.urgent ? 'urgent' : 'soon'})').toList(),
    );
    notifyListeners();
    _save();
  }

  void recordScan(BreastScanResult r) {
    scan = ScanSummary(
      date: now(),
      prediction: r.prediction.name,
      title: r.title,
      confidence: r.confidence,
      probabilities: {for (final p in r.probabilities) p.key.name: p.probability},
      modelAccuracy: r.modelAccuracy,
    );
    scanHeatmap = r.heatmap;
    notifyListeners();
    _save();
  }

  /// Saves today's symptoms, mood and notes (one entry per day: a second save replaces the first).
  Future<void> addLog(SymptomLog log) async {
    final day = DateTime(log.date.year, log.date.month, log.date.day);
    logs.removeWhere((l) => l.date.year == day.year && l.date.month == day.month && l.date.day == day.day);
    logs.add(SymptomLog(date: day, symptoms: log.symptoms, mood: log.mood, notes: log.notes, sleepHours: log.sleepHours, stress: log.stress, energy: log.energy, flow: log.flow));
    logs.sort((a, b) => a.date.compareTo(b.date));
    if (logs.length > maxLogs) logs = logs.sublist(logs.length - maxLogs);
    notifyListeners();
    await _save();
  }

  static const maxPeriods = 48;

  /// The engine's view of the logged periods as of today.
  CycleEngine get cycle => CycleEngine(periods, now());

  /// Logs the first day of a period. Returns a message when it cannot be saved, otherwise null.
  Future<String?> logPeriodStart(DateTime day) async {
    final d = dayOf(day);
    final today = dayOf(now());
    if (d.isAfter(today)) return 'You can only log a period that has already started.';
    for (final e in periods) {
      final gap = daysBetween(e.start, d).abs();
      if (gap == 0) return 'That day is already logged as a period start.';
      if (gap < CycleEngine.minCycle) {
        return 'A period was already logged on ${_short(e.start)}. Periods normally start at least ${CycleEngine.minCycle} days apart; edit or remove that one first.';
      }
    }
    periods = [...periods, PeriodEntry(start: d)]..sort((a, b) => a.start.compareTo(b.start));
    if (periods.length > maxPeriods) periods = periods.sublist(periods.length - maxPeriods);
    notifyListeners();
    await _save();
    onCycleChanged?.call();
    return null;
  }

  /// Logs the last day of bleeding for the period that contains [day]. Returns a message when it cannot be saved.
  Future<String?> logPeriodEnd(DateTime day) async {
    final d = dayOf(day);
    if (d.isAfter(dayOf(now()))) return 'You can only end a period on a day that has already happened.';
    final i = periods.lastIndexWhere((e) => !e.start.isAfter(d));
    if (i < 0) return 'Log when the period started first.';
    final e = periods[i];
    final len = daysBetween(e.start, d) + 1;
    if (len > 15) return 'That is more than 15 days after the period started. Check the date, or log a new period start.';
    if (i + 1 < periods.length && !d.isBefore(periods[i + 1].start)) return 'That day is after the next period started.';
    periods = [...periods]..[i] = e.withEnd(d);
    notifyListeners();
    await _save();
    onCycleChanged?.call();
    return null;
  }

  /// Removes the period that started on [start] and returns it (so it can be put back with [restorePeriod]).
  Future<PeriodEntry?> removePeriod(DateTime start) async {
    final d = dayOf(start);
    final i = periods.indexWhere((e) => e.start == d);
    if (i < 0) return null;
    final removed = periods[i];
    periods = [...periods]..removeAt(i);
    notifyListeners();
    await _save();
    onCycleChanged?.call();
    return removed;
  }

  /// Puts back a period removed by mistake ("Undo"), with its end date. Does nothing if that day is taken again.
  Future<void> restorePeriod(PeriodEntry e) async {
    if (periods.any((p) => p.start == e.start)) return;
    periods = [...periods, e]..sort((a, b) => a.start.compareTo(b.start));
    notifyListeners();
    await _save();
    onCycleChanged?.call();
  }

  /// Moves the start of the period that began on [from] to [to]. Its end date is kept when it still fits
  /// (on or after the new start, within 15 days). Returns null on success, or why it could not be done.
  Future<String?> movePeriodStart(DateTime from, DateTime to) async {
    final a = dayOf(from), b = dayOf(to);
    final i = periods.indexWhere((e) => e.start == a);
    if (i < 0) return 'That period is no longer logged.';
    if (a == b) return null;
    if (b.isAfter(dayOf(now()))) return 'You can only log a period that has already started.';
    for (final e in periods) {
      if (e.start == a) continue;
      final gap = daysBetween(e.start, b).abs();
      if (gap == 0) return 'That day is already logged as a period start.';
      if (gap < CycleEngine.minCycle) {
        return 'A period was already logged on ${_short(e.start)}. Periods normally start at least ${CycleEngine.minCycle} days apart.';
      }
    }
    final end = periods[i].end;
    final keepEnd = end != null && !end.isBefore(b) && daysBetween(b, end) < 15;
    periods = [...periods]..[i] = PeriodEntry(start: b, end: keepEnd ? end : null);
    periods.sort((x, y) => x.start.compareTo(y.start));
    notifyListeners();
    await _save();
    onCycleChanged?.call();
    return null;
  }

  static String _short(DateTime d) => '${d.day}/${d.month}/${d.year}';

  /// The entry saved for [date], if any.
  SymptomLog? logOn(DateTime date) {
    final d = dayOf(date);
    for (final l in logs) {
      if (dayOf(l.date) == d) return l;
    }
    return null;
  }

  static const maxHeartReadings = 200;

  /// Saves a heart rate check (the most recent [maxHeartReadings] are kept).
  Future<void> addHeartReading(HeartReading r) async {
    heartReadings = [...heartReadings, r]..sort((a, b) => a.date.compareTo(b.date));
    if (heartReadings.length > maxHeartReadings) heartReadings = heartReadings.sublist(heartReadings.length - maxHeartReadings);
    notifyListeners();
    await _save();
  }

  static const maxReports = 5;

  /// Keeps the text of an explained report (newest first, at most [maxReports]). The photo is never kept.
  void recordReport(ExplainedReport r) {
    reports = [r, ...reports].take(maxReports).toList();
    notifyListeners();
    _save();
  }

  void removeReport(ExplainedReport r) {
    reports = [for (final x in reports) if (!identical(x, r) && x.date != r.date) x];
    notifyListeners();
    _save();
  }

  Future<void> setReportReaderConsent(bool value) async {
    profile.reportReaderConsent = value;
    notifyListeners();
    await _save();
  }

  /// Deletes everything Femora stored about the user (privacy).
  Future<void> clearAll() async {
    profile = HealthProfile();
    pcos = null;
    breastRisk = null;
    scan = null;
    scanHeatmap = null;
    logs = [];
    periods = [];
    reports = [];
    heartReadings = [];
    notifyListeners();
    await _save();
    onCycleChanged?.call();
    onCleared?.call();
  }

  bool get hasAnyResult => pcos != null || breastRisk != null || scan != null;

  static String ago(DateTime then, DateTime now, {String language = 'en'}) {
    final days = DateTime(now.year, now.month, now.day).difference(DateTime(then.year, then.month, then.day)).inDays;
    if (language == 'ur') {
      if (days <= 0) return 'آج';
      if (days == 1) return 'کل';
      return '$days دن پہلے';
    }
    if (days <= 0) return 'today';
    if (days == 1) return 'yesterday';
    return '$days days ago';
  }

  /// The name-free summary sent with each companion message (only when the user allows personalisation).
  /// Plain lines "Label: facts" so the server's offline fallback can also read it.
  String companionContext({DateTime? lastSelfExam}) {
    final n = now();
    final lines = <String>[];
    final p = profile;
    final basics = <String>[
      if (p.age != null) 'age ${p.age}',
      if (p.heightCm != null) 'height ${p.heightCm!.round()} cm',
      if (p.weightKg != null) 'weight ${p.weightKg!.round()} kg',
      if (p.bmi != null) 'BMI ${p.bmi!.toStringAsFixed(1)}',
    ];
    if (basics.isNotEmpty) lines.add('Profile: ${basics.join(', ')}.');
    if (p.concerns.isNotEmpty) lines.add('Interests: ${p.concerns.join(', ')}.');
    final pc = pcos;
    if (pc != null) {
      lines.add('PCOS screening (${ago(pc.date, n)}): ${pc.percent}% = ${pc.level} risk'
          '${pc.factors.isEmpty ? '' : '; main factors: ${pc.factors.join(', ')}'}. Screening estimate only.');
    }
    final br = breastRisk;
    if (br != null) {
      lines.add('Breast cancer risk questionnaire (${ago(br.date, n)}): ${(br.probability * 100).toStringAsFixed(2)}% one-year risk vs '
          '${(br.average * 100).toStringAsFixed(2)}% average for age ${br.ageGroup} = ${br.relativeRisk.toStringAsFixed(2)}x, ${br.level} risk'
          '${br.factors.isEmpty ? '' : '; factors: ${br.factors.join(', ')}'}'
          '${br.redFlags.isEmpty ? '' : '; reported symptoms: ${br.redFlags.join(', ')}'}.');
    }
    final sc = scan;
    if (sc != null) {
      lines.add('Breast ultrasound screening (${ago(sc.date, n)}): ${sc.title}, ${(sc.confidence * 100).round()}% confidence. '
          'A screening estimate, not a diagnosis.');
    }
    if (reports.isNotEmpty) lines.add(reports.first.companionLine(n));
    if (lastSelfExam != null) lines.add('Last breast self-exam: ${ago(lastSelfExam, n)}.');
    final engine = CycleEngine(periods, n);
    final cyc = engine.companionSummary();
    if (cyc != null) lines.add(cyc);
    final hormones = HormoneInsights(engine, logs, n).companionSummary();
    if (hormones != null) lines.add(hormones);
    if (heartReadings.isNotEmpty) {
      final h = HeartInsights(heartReadings, engine, n);
      final last = heartReadings.last;
      lines.add('Heart rate (fingertip camera check): latest ${last.bpm} bpm ${ago(last.date, n)}'
          '${h.usual == null ? '' : ', usual resting ${h.usual} bpm'}${h.cycleNote == null ? '' : '. ${h.cycleNote}'}');
    }
    final recent = logs.where((l) => n.difference(l.date).inDays < 7).toList();
    if (recent.isNotEmpty) {
      final sy = <String>{for (final l in recent) ...l.symptoms};
      final moods = <String>[for (final l in recent) if (l.mood != null) l.mood!];
      double? avg(Iterable<num?> xs) {
        final v = [for (final x in xs) if (x != null) x.toDouble()];
        return v.isEmpty ? null : v.reduce((a, b) => a + b) / v.length;
      }

      final sleep = avg(recent.map((l) => l.sleepHours));
      final stress = avg(recent.map((l) => l.stress));
      final energy = avg(recent.map((l) => l.energy));
      lines.add('Recent log (last 7 days, ${recent.length} entries)'
          '${sy.isEmpty ? '' : ': symptoms ${sy.join(', ')}'}${moods.isEmpty ? '' : '; mood ${moods.last}'}'
          '${sleep == null ? '' : '; average sleep ${sleep.toStringAsFixed(1)} h'}'
          '${stress == null ? '' : '; stress ${stress.toStringAsFixed(1)} of 5'}'
          '${energy == null ? '' : '; energy ${energy.toStringAsFixed(1)} of 5'}.');
    }
    final text = lines.join('\n');
    return text.length > 3400 ? text.substring(0, 3400) : text;
  }
}
