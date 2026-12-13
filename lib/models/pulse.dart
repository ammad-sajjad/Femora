import 'dart:math' as math;

import 'cycle_engine.dart';

/// One camera frame reduced to the numbers the pulse needs: the average red and green of the fingertip.
class PulseSample {
  final double t; // seconds since the measurement started
  final double red;
  final double green;
  const PulseSample(this.t, this.red, this.green);
}

/// The result of a measurement.
class PulseResult {
  final int bpm;
  final double quality; // 0 to 1: how clean and regular the beats were
  final int beats;
  final int windows; // 10-second stretches that were read and agreed
  const PulseResult(this.bpm, this.quality, this.beats, {this.windows = 1});
}

/// Heart rate from a fingertip over the camera and flash (photoplethysmography).
///
/// Each heartbeat pushes a little more blood into the fingertip, which absorbs a little more light, so the red level of the
/// frames falls and rises with the pulse. Checked against 1,926 real fingertip recordings with an ECG reference (BUT PPG
/// database, PhysioNet; see tool/pulse_eval.dart and the Part B notes), the method is:
///  1. the red level is resampled to an even 30 frames a second (phones deliver frames unevenly and drop some);
///  2. the recording is read in overlapping 10-second windows (a new one every 2.5 s); windows where the finger was off
///     the lens, or frames stopped coming, are skipped, so a slip costs a few seconds instead of the whole measurement;
///  3. in each window the rate is found in two independent ways:
///     - beat by beat: the slow drift is removed, the wave smoothed, and the beats found as peaks no closer than 0.33 s;
///       the rate comes from the median beat-to-beat interval, and most intervals must be alike;
///     - by frequency: a zero-phase band-pass filter keeps 0.6 to 3.3 Hz (36 to 200 a minute) and the strongest
///       frequency is taken (checking that it is not the second harmonic of a slower beat);
///  4. a window counts only if both answers agree within 8%, the frequency peak stands out clearly, and the pulse
///     strength stays steady and within what a real pulse can be (movement makes it jump);
///  5. the windows that count must agree with each other; their median is the answer.
/// On 10-second recordings that people could read, this gave an average error of 1.5 beats a minute (97% within 5),
/// against 3.1 (84%) for the earlier beat-only method, and it gives far fewer confident wrong answers on bad recordings.
class PulseAnalyzer {
  static const minBpm = 40, maxBpm = 180;
  static const minSeconds = 10.0;
  static const rate = 30.0; // frames a second after resampling
  static const window = 10.0; // seconds in one analysis window
  static const step = 2.5; // seconds between window starts
  static const agreeShare = 0.08; // the two methods, and the windows, must agree within 8%
  static const minClarity = 0.5; // share of the pulse band's power at the beat frequency and its harmonic
  static const maxSwing = 4.0; // strongest 2-second stretch at most this many times the weakest
  static const maxStrength = 25.0; // pulse strength (thousandths of the light level); real pulses stay below about 24

  /// Whether the frame looks like a fingertip lit from behind: strongly red, little green.
  static bool fingerCovering(PulseSample s) => s.red > 90 && s.red > 1.8 * math.max(s.green, 1);

  /// The red level at even steps of 1/[rate] seconds (linear interpolation), and whether each point is usable (the
  /// finger was in place and no frames were missing around it).
  static (List<double>, List<bool>) _resample(List<PulseSample> s, {bool checkFinger = true}) {
    final out = <double>[], ok = <bool>[];
    var j = 0;
    final end = s.last.t;
    for (var i = 0;; i++) {
      final t = s.first.t + i / rate;
      if (t > end + 1e-9) break;
      while (j < s.length - 2 && s[j + 1].t < t) {
        j++;
      }
      final a = s[j], b = s[j + 1];
      final span = b.t - a.t;
      out.add(span <= 0 ? b.red : a.red + (b.red - a.red) * ((t - a.t) / span).clamp(0.0, 1.0));
      ok.add(span < 0.5 && (!checkFinger || (fingerCovering(a) && fingerCovering(b))));
    }
    return (out, ok);
  }

  static List<double> _movingAverage(List<double> x, int w) {
    final out = List<double>.filled(x.length, 0);
    var sum = 0.0;
    for (var i = 0; i < x.length; i++) {
      sum += x[i];
      if (i >= w) sum -= x[i - w];
      out[i] = sum / math.min(i + 1, w);
    }
    return out;
  }

  /// One second-order Butterworth section (RBJ audio-EQ cookbook), started in its steady state.
  static List<double> _biquad(List<double> x, double f, {required bool high}) {
    final w = 2 * math.pi * f / rate, cw = math.cos(w), alpha = math.sin(w) / (2 * math.sqrt1_2);
    final a0 = 1 + alpha;
    final b0 = (high ? (1 + cw) / 2 : (1 - cw) / 2) / a0, b1 = (high ? -(1 + cw) : 1 - cw) / a0, b2 = b0;
    final a1 = -2 * cw / a0, a2 = (1 - alpha) / a0;
    final y = List<double>.filled(x.length, 0);
    var x1 = x.first, x2 = x.first;
    var y1 = high ? 0.0 : x.first, y2 = y1;
    for (var i = 0; i < x.length; i++) {
      final v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x[i];
      y2 = y1;
      y1 = v;
      y[i] = v;
    }
    return y;
  }

  /// Band-pass 0.6 to 3.3 Hz run forwards and backwards (no time shift), with mirrored ends against start-up ringing.
  static List<double> _bandpass(List<double> x) {
    if (x.length < 8) return List.of(x);
    final pad = math.min(x.length - 1, rate.round());
    final padded = [for (var i = pad; i > 0; i--) 2 * x.first - x[i], ...x, for (var i = 1; i <= pad; i++) 2 * x.last - x[x.length - 1 - i]];
    List<double> pass(List<double> v) => _biquad(_biquad(v, 0.6, high: true), 3.3, high: false);
    final back = pass(pass(padded).reversed.toList()).reversed.toList();
    return back.sublist(pad, pad + x.length);
  }

  /// The pulse wave (band-passed, each beat a peak), for drawing.
  static List<double> wave(List<PulseSample> samples) {
    if (samples.length < 8) return const [];
    return [for (final v in _bandpass(_resample(samples, checkFinger: false).$1)) -v];
  }

  /// Beat by beat: rate from the median interval between peaks, or null if there are too few or they are irregular.
  static double? _beatRate(List<double> red, {double minGap = 60 / maxBpm}) {
    final fps = rate.round();
    final trend = _movingAverage(red, fps);
    final half = fps ~/ 2;
    final detrended = [for (var i = 0; i < red.length; i++) red[i] - trend[math.min(red.length - 1, i + half)]];
    final w = _movingAverage(detrended, math.max(2, (rate / 8).round()));
    final mean = w.reduce((a, b) => a + b) / w.length;
    final sd = math.sqrt(w.map((v) => (v - mean) * (v - mean)).reduce((a, b) => a + b) / w.length);
    final inv = [for (final v in w) -(v - mean)]; // more blood absorbs more light: a beat is a dip in red
    final peaks = <int>[];
    for (var i = 1; i < inv.length - 1; i++) {
      if (inv[i] > inv[i - 1] && inv[i] >= inv[i + 1] && inv[i] > 0.3 * sd) {
        if (peaks.isEmpty || (i - peaks.last) / rate >= minGap) {
          peaks.add(i);
        } else if (inv[i] > inv[peaks.last]) {
          peaks[peaks.length - 1] = i;
        }
      }
    }
    if (peaks.length < 6) return null;
    final ibi = [for (var i = 1; i < peaks.length; i++) (peaks[i] - peaks[i - 1]) / rate]..sort();
    final median = ibi[ibi.length ~/ 2];
    final regular = ibi.where((x) => (x - median).abs() <= 0.2 * median).length / ibi.length;
    return regular < 0.6 ? null : 60 / median;
  }

  /// Power of [x] (already windowed) at frequency [f] Hz, by the Goertzel recurrence.
  static double _power(List<double> x, double f) {
    final c = 2 * math.cos(2 * math.pi * f / rate);
    var s1 = 0.0, s2 = 0.0;
    for (final v in x) {
      final s0 = v + c * s1 - s2;
      s2 = s1;
      s1 = s0;
    }
    return s1 * s1 + s2 * s2 - c * s1 * s2;
  }

  /// By frequency: the strongest beat frequency (a minute's rate) and how clearly it stands out (0 to 1).
  static (double, double) _frequencyRate(List<double> filtered) {
    final n = filtered.length;
    final x = [for (var i = 0; i < n; i++) filtered[i] * (0.5 - 0.5 * math.cos(2 * math.pi * i / (n - 1)))]; // Hann window
    final freqs = [for (var k = 0; k <= 270; k++) 0.6 + k * 0.01];
    final p = [for (final f in freqs) _power(x, f)];
    var best = 0;
    for (var i = 1; i < p.length; i++) {
      if (p[i] > p[best]) best = i;
    }
    var f = freqs[best];
    // a strong peak at half the frequency means the one found is the second harmonic of the real beat
    if (f / 2 >= 0.65 && _power(x, f / 2) >= 0.5 * p[best]) f = f / 2;
    final total = p.reduce((a, b) => a + b);
    var near = 0.0;
    for (var i = 0; i < freqs.length; i++) {
      if ((freqs[i] - f).abs() <= 0.1 || (freqs[i] - 2 * f).abs() <= 0.1) near += p[i];
    }
    return (f * 60, total == 0 ? 0 : near / total);
  }

  /// The rate in one window and how clearly it stood out, or null if this window cannot be trusted.
  static (double, double)? _windowRate(List<double> red) {
    final filtered = _bandpass(red);
    final (freq, clarity) = _frequencyRate(filtered);
    if (clarity < minClarity) return null;
    var beat = _beatRate(red);
    // a notch after each beat can be counted as a second beat: if twice as many were counted, count again with gaps
    // of at least 0.6 of the beat found by frequency (the two answers must still agree)
    if (beat != null && (beat - 2 * freq).abs() <= agreeShare * 2 * freq) beat = _beatRate(red, minGap: 0.6 * 60 / freq);
    if (beat == null || (beat - freq).abs() > agreeShare * freq) return null;
    // far stronger than any real pulse: the hand moved
    final mean = red.reduce((a, b) => a + b) / red.length;
    final strength = 1000 * math.sqrt(filtered.map((v) => v * v).reduce((a, b) => a + b) / filtered.length) / math.max(1e-9, mean.abs());
    if (strength > maxStrength) return null;
    // steadiness: pulse strength in 2-second stretches; movement makes some stretches far stronger than others
    final blocks = <double>[];
    for (var b = 0; b + 2 * rate <= filtered.length; b += (2 * rate).round()) {
      var e = 0.0;
      for (var i = b; i < b + 2 * rate; i++) {
        e += filtered[i] * filtered[i];
      }
      blocks.add(math.sqrt(e));
    }
    blocks.sort();
    if (blocks.isNotEmpty && blocks.last > maxSwing * math.max(1e-9, blocks.first)) return null;
    final bpm = (beat + freq) / 2;
    return bpm < minBpm || bpm > maxBpm ? null : (bpm, clarity);
  }

  /// The heart rate, or null when the recording is too short, the finger slipped, or the beats are too unclear to trust.
  static PulseResult? analyze(List<PulseSample> samples) => estimate(samples, checkFinger: true);

  /// Detailed result of [analyze]: also how many windows were read and how many counted.
  static PulseResult? estimate(List<PulseSample> samples, {double minSeconds = minSeconds, bool checkFinger = false}) {
    if (samples.length < 20 || samples.last.t - samples.first.t < minSeconds) return null;
    if (samples.any((s) => !s.red.isFinite || !s.t.isFinite)) return null;
    final (red, ok) = _resample(samples, checkFinger: checkFinger);
    final size = math.min(red.length, (window * rate).round());
    final stride = (step * rate).round();
    final found = <(double, double)>[];
    var usable = 0;
    for (var start = 0; start + size <= red.length; start += stride) {
      if (!ok.sublist(start, start + size).contains(false)) {
        usable++;
        final r = _windowRate(red.sublist(start, start + size));
        if (r != null) found.add(r);
      }
      if (start + size == red.length) break;
    }
    if (found.isEmpty) return null;
    final rates = [for (final r in found) r.$1]..sort();
    final middle = rates[rates.length ~/ 2];
    final agree = found.where((r) => (r.$1 - middle).abs() <= agreeShare * middle).toList();
    // with several windows, at least two must agree, and most of the windows read must
    if (usable >= 3 && (agree.length < 2 || agree.length < 0.5 * found.length)) return null;
    final bpms = [for (final r in agree) r.$1]..sort();
    final bpm = bpms.length.isOdd ? bpms[bpms.length ~/ 2] : (bpms[bpms.length ~/ 2 - 1] + bpms[bpms.length ~/ 2]) / 2;
    if (bpm < minBpm || bpm > maxBpm) return null;
    final clarity = agree.map((r) => r.$2).reduce((a, b) => a + b) / agree.length;
    // quality: how clear the pulse was, times the share of windows that counted
    final quality = (clarity * agree.length / math.max(1, usable)).clamp(0.0, 1.0);
    final seconds = samples.last.t - samples.first.t;
    return PulseResult(bpm.round(), quality, (bpm * seconds / 60).round(), windows: agree.length);
  }
}

/// One saved heart rate reading.
class HeartReading {
  final DateTime date;
  final int bpm;
  final bool resting; // taken in the morning before getting up (the comparable kind)

  const HeartReading({required this.date, required this.bpm, required this.resting});

  Map<String, dynamic> toJson() => {'date': date.toIso8601String(), 'bpm': bpm, 'resting': resting};

  factory HeartReading.fromJson(Map<String, dynamic> j) =>
      HeartReading(date: DateTime.parse(j['date'] as String), bpm: (j['bpm'] as num).toInt(), resting: (j['resting'] as bool?) ?? true);
}

/// What the resting readings say, linked to the cycle.
class HeartInsights {
  static const minPerPhase = 3; // resting readings needed in each half of the cycle before comparing them
  static const anaemiaRise = 10; // bpm above her own usual level

  final List<HeartReading> readings; // oldest first
  final CycleEngine cycle;
  final DateTime today;

  HeartInsights(this.readings, this.cycle, this.today);

  List<HeartReading> get resting => [for (final r in readings) if (r.resting) r];

  double? _avg(Iterable<int> xs) => xs.isEmpty ? null : xs.reduce((a, b) => a + b) / xs.length;

  /// Her usual resting rate: the median of her resting readings.
  int? get usual {
    final r = resting.map((x) => x.bpm).toList()..sort();
    return r.isEmpty ? null : r[r.length ~/ 2];
  }

  /// Average resting rate before ovulation (menstrual + follicular) and after it (luteal), when there are enough of each.
  ({double before, double after})? get phaseAverages {
    final before = <int>[], after = <int>[];
    for (final r in resting) {
      final p = cycle.phaseOn(r.date);
      if (p == null || p == CyclePhase.ovulation) continue;
      (p == CyclePhase.luteal ? after : before).add(r.bpm);
    }
    if (before.length < minPerPhase || after.length < minPerPhase) return null;
    return (before: _avg(before)!, after: _avg(after)!);
  }

  /// The resting rate usually rises by a few beats after ovulation; seeing it supports that ovulation happened.
  String? get cycleNote {
    final p = phaseAverages;
    if (p == null) return null;
    final d = p.after - p.before;
    if (d >= 1.5) {
      return 'Your resting heart rate is about ${d.round()} beats higher after ovulation than before it. A rise of 2 to 5 beats is the '
          'usual pattern and is one sign that ovulation happened.';
    }
    return 'Your resting heart rate is about the same before and after ovulation. That is common and not a problem on its own; '
        'the rise is small and easily hidden by sleep, stress or illness.';
  }

  /// A gentle hint to check haemoglobin: the last three resting readings are well above her usual level, and she recently
  /// logged tiredness or heavy bleeding, or her last period was long (over 7 days). Needs at least 7 readings to know her
  /// usual level. Heavy bleeding is passed in as the symptom 'heavy flow'.
  bool anaemiaHint(Iterable<({DateTime date, List<String> symptoms})> logs) {
    final r = resting;
    if (r.length < 7) return false;
    final u = usual!;
    final last3 = r.sublist(r.length - 3);
    if (last3.any((x) => x.bpm < u + anaemiaRise)) return false;
    final tired = logs.any((l) => today.difference(l.date).inDays <= 21 && l.symptoms.contains('fatigue'));
    final heavy = logs.any((l) => today.difference(l.date).inDays <= 35 && l.symptoms.contains('heavy flow'));
    final longPeriod = cycle.flags.any((f) => f.id == 'longperiod');
    return tired || heavy || longPeriod;
  }
}
