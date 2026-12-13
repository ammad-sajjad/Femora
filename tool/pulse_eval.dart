// Checks the heart-rate algorithm against BUT PPG (Brno University of Technology Smartphone PPG Database, PhysioNet,
// CC BY 4.0): 10-second fingertip recordings at 30 frames a second from two phones, each with a heart rate measured
// at the same time by ECG. The database is not in the repository: download it from
// https://physionet.org/content/butppg/2.0.0/ and convert it with tool/butppg_to_json.py, then
//
//   dart run tool/pulse_eval.dart butppg.json
import 'dart:convert';
import 'dart:io';

import 'package:femora/models/pulse.dart';

void main(List<String> args) {
  final recs = (jsonDecode(File(args.first).readAsStringSync()) as List).cast<Map<String, dynamic>>();
  final groups = <String, List<double?>>{};
  final refs = <String, List<double>>{};
  for (final r in recs) {
    if (r['finger'] != '1') continue; // fingertip on the rear camera only (the app's method)
    final ch = r['ch'] as Map<String, dynamic>;
    final red = [for (final v in ch['PPG_R'] as List) (v as num).toDouble().abs()]; // release 1 stores red inverted
    final green = ch['PPG_G'] == null ? null : [for (final v in ch['PPG_G'] as List) (v as num).toDouble()];
    final fs = (r['fs'] as num).toDouble();
    final samples = [for (var i = 0; i < red.length; i++) PulseSample(i / fs, red[i], green?[i] ?? red[i] * 0.2)];
    final est = PulseAnalyzer.estimate(samples, minSeconds: 8);
    final motion = r['motion'] == '0' ? 'still' : 'moving/pressing/light';
    for (final g in ['all fingertip', motion, if (r['q'] == 1) 'good-quality labels', if (r['q'] == 1 && r['motion'] == '0') 'good quality, still']) {
      groups.putIfAbsent(g, () => []).add(est?.bpm.toDouble());
      refs.putIfAbsent(g, () => []).add((r['hr'] as num).toDouble());
    }
  }
  for (final g in groups.keys) {
    final e = groups[g]!, ref = refs[g]!;
    var n = 0, within5 = 0, within10 = 0;
    var abs = 0.0;
    for (var i = 0; i < e.length; i++) {
      if (e[i] == null) continue;
      n++;
      final d = (e[i]! - ref[i]).abs();
      abs += d;
      if (d <= 5) within5++;
      if (d <= 10) within10++;
    }
    String pct(int a, int b) => b == 0 ? '-' : '${(100 * a / b).toStringAsFixed(1)}%';
    print('${g.padRight(24)} records ${e.length.toString().padLeft(4)}  answered ${pct(n, e.length).padLeft(6)}  '
        'MAE ${(n == 0 ? 0 : abs / n).toStringAsFixed(2).padLeft(5)}  within 5 bpm ${pct(within5, n).padLeft(6)}  '
        'within 10 ${pct(within10, n).padLeft(6)}  (of all: within 5 ${pct(within5, e.length)})');
  }
}
