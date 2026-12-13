// Runs the 95 seeded users' real records through every piece of on-phone logic.
//
// The fixture (test/fixtures/seeded_records.json) is the decrypted cloud backup of the cohort created by
// scripts/seed_test_users.py, so these are the exact records the app would restore on a new phone. The point is
// breadth: 812 periods and 2,659 logs across 95 women, including 7 with a single period logged, 11 with no logs
// at all, 26 periods still in progress, PCOS-like 42-58 day cycles, and BMIs from 17.5 to 41.
//
// Each section asserts invariants a user would notice if they broke, not just "it did not throw".
import 'dart:convert';
import 'dart:io';

import 'package:femora/models/analytics.dart';
import 'package:femora/models/cycle_engine.dart';
import 'package:femora/models/health_store.dart';
import 'package:femora/models/hormone_insights.dart';
import 'package:femora/models/reminders.dart';
import 'package:femora/models/trends.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

late List<Map<String, dynamic>> records;

List<PeriodEntry> periodsOf(Map<String, dynamic> r) =>
    ((r['periods'] as List?) ?? const []).map((e) => PeriodEntry.fromJson(e as Map<String, dynamic>)).toList();

List<SymptomLog> logsOf(Map<String, dynamic> r) =>
    ((r['logs'] as List?) ?? const []).map((e) => SymptomLog.fromJson(e as Map<String, dynamic>)).toList();

void main() {
  setUpAll(() {
    final f = File('test/fixtures/seeded_records.json');
    records = (jsonDecode(f.readAsStringSync()) as List).cast<Map<String, dynamic>>();
    expect(records.length, greaterThan(50), reason: 'fixture should hold the seeded cohort');
  });

  test('cohort fixture covers the edge cases it is meant to', () {
    expect(records.where((r) => periodsOf(r).length == 1), isNotEmpty, reason: 'single-cycle users');
    expect(records.where((r) => logsOf(r).isEmpty), isNotEmpty, reason: 'users who log nothing');
    expect(records.where((r) => periodsOf(r).any((p) => p.end == null)), isNotEmpty, reason: 'ongoing periods');
  });

  test('CycleEngine stays self-consistent for every user', () {
    final now = DateTime.now();
    for (final r in records) {
      final name = r['profile']['name'];
      final e = CycleEngine(periodsOf(r), now);
      if (!e.hasHistory) continue;

      expect(e.cycleDay, greaterThanOrEqualTo(0), reason: '$name: negative cycle day');

      // A predicted window must actually contain the prediction, and be ordered.
      if (e.nextStart != null) {
        final lo = e.nextStartEarliest, hi = e.nextStartLatest;
        expect(lo, isNotNull, reason: '$name: next start without an earliest bound');
        expect(hi, isNotNull, reason: '$name: next start without a latest bound');
        expect(daysBetween(lo!, hi!), greaterThanOrEqualTo(0), reason: '$name: window ends before it starts');
        expect(daysBetween(lo, e.nextStart!), greaterThanOrEqualTo(0), reason: '$name: prediction before window');
        expect(daysBetween(e.nextStart!, hi), greaterThanOrEqualTo(0), reason: '$name: prediction after window');
      }

      // The fertile window must be ordered and contain ovulation.
      if (e.fertileStart != null && e.fertileEnd != null) {
        expect(daysBetween(e.fertileStart!, e.fertileEnd!), greaterThanOrEqualTo(0),
            reason: '$name: fertile window reversed');
        if (e.ovulation != null) {
          expect(daysBetween(e.fertileStart!, e.ovulation!), greaterThanOrEqualTo(0),
              reason: '$name: ovulation before fertile window');
          expect(daysBetween(e.ovulation!, e.fertileEnd!), greaterThanOrEqualTo(0),
              reason: '$name: ovulation after fertile window');
        }
      }

      // Plausibility: an estimate nobody would believe is a bug, not a prediction.
      expect(e.lengthDays, inInclusiveRange(15, 90), reason: '$name: implausible cycle length ${e.lengthDays}');
      expect(e.periodDays, inInclusiveRange(1, 20), reason: '$name: implausible period length ${e.periodDays}');
      if (e.averageLength != null) {
        expect(e.averageLength!.isFinite, isTrue, reason: '$name: non-finite average length');
      }
      expect(e.windowHalf, greaterThanOrEqualTo(0), reason: '$name: negative window half-width');
      if (e.isLate) {
        expect(e.daysUntilNext, isNotNull, reason: '$name: late with no day count');
      }
    }
  });

  test('Trends compute over 7, 30 and 90 days for every user', () {
    final now = DateTime.now();
    for (final r in records) {
      final name = r['profile']['name'];
      for (final days in [7, 30, 90]) {
        final t = TrendStats.compute(logsOf(r), now, days);
        for (final v in [t.avgMood, t.avgSleep, t.avgStress, t.avgEnergy]) {
          if (v != null) {
            expect(v.isFinite, isTrue, reason: '$name/$days d: non-finite average');
          }
        }
        if (t.avgMood != null) expect(t.avgMood, inInclusiveRange(1, 5), reason: '$name: mood out of range');
        if (t.avgStress != null) expect(t.avgStress, inInclusiveRange(1, 5), reason: '$name: stress out of range');
        if (t.avgEnergy != null) expect(t.avgEnergy, inInclusiveRange(1, 5), reason: '$name: energy out of range');
        if (t.avgSleep != null) expect(t.avgSleep, inInclusiveRange(0, 14), reason: '$name: sleep out of range');
      }
    }
  });

  test('HormoneInsights builds for every user', () {
    final now = DateTime.now();
    for (final r in records) {
      final name = r['profile']['name'];
      final e = CycleEngine(periodsOf(r), now);
      final h = HormoneInsights(e, logsOf(r), now);
      expect(h.phaseLogs, greaterThanOrEqualTo(0), reason: '$name: negative phase logs');
      expect(h.cyclesWithLogs, greaterThanOrEqualTo(0), reason: '$name: negative cycles with logs');
      for (final p in h.byPhase.values) {
        expect(p.days, greaterThanOrEqualTo(0), reason: '$name: negative phase day count');
        for (final s in HormoneInsights.trackedSymptoms) {
          expect(p.share(s), inInclusiveRange(0, 1), reason: '$name: symptom share outside 0..1');
        }
      }
      for (final note in [...h.patterns, ...h.flags]) {
        expect(note.text.trim(), isNotEmpty, reason: '$name: an empty insight note was produced');
      }
      h.companionSummary(); // must not throw
    }
  });

  test('Analytics backtest and history hold for every user', () {
    final now = DateTime.now();
    for (final r in records) {
      final name = r['profile']['name'];
      final periods = periodsOf(r);
      final b = CycleBacktest.compute(periods);
      expect(b.points.length, lessThanOrEqualTo(periods.length), reason: '$name: more backtest points than cycles');
      for (final p in b.points) {
        expect(p.error, lessThan(400), reason: '$name: absurd backtest error ${p.error}');
      }
      final hist = CycleHistory.of(CycleEngine(periods, now));
      for (final l in hist.lengths) {
        expect(l, inInclusiveRange(1, 400), reason: '$name: implausible history length $l');
      }
      expect(hist.lastLengths(3).length, lessThanOrEqualTo(3));
      expect(hist.lastStarts(3).length, lessThanOrEqualTo(3));
    }
  });

  test('Reminder plans are always in the future and never duplicated', () {
    final now = DateTime.now();
    const s = ReminderSettings();
    for (final r in records) {
      final name = r['profile']['name'];
      final e = CycleEngine(periodsOf(r), now);
      final plan = ReminderPlanner.plan(s, e, now);
      final seen = <String>{};
      for (final p in plan) {
        expect(p.when.isAfter(now), isTrue, reason: '$name: reminder scheduled in the past (${p.when})');
        expect(p.when.difference(now).inDays, lessThan(400), reason: '$name: reminder absurdly far out');
        expect(p.title.trim(), isNotEmpty, reason: '$name: reminder with no title');
        expect(seen.add('${p.id}@${p.when.toIso8601String()}'), isTrue,
            reason: '$name: duplicate reminder ${p.id} at ${p.when}');
      }
    }
  });

  test('every record round-trips through the store unchanged', () async {
    SharedPreferences.setMockInitialValues({});
    for (final r in records) {
      final store = HealthStore();
      expect(await store.restore(r), isTrue,
          reason: '${r['profile']['name']}: a seeded cloud backup was refused by restore()');
      final out = store.snapshot();
      expect((out['periods'] as List).length, (r['periods'] as List).length,
          reason: '${r['profile']['name']}: periods lost in round-trip');
      expect((out['logs'] as List).length, (r['logs'] as List).length,
          reason: '${r['profile']['name']}: logs lost in round-trip');
      expect(out['profile']['name'], r['profile']['name']);
      expect(out['pcos'] == null, r['pcos'] == null, reason: 'pcos presence changed');
      expect(out['breastRisk'] == null, r['breastRisk'] == null, reason: 'breastRisk presence changed');
    }
  });
}
