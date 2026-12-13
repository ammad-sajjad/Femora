import 'package:flutter/foundation.dart';

import '../l10n/lang.dart';
import '../services/api_service.dart';
import 'insights.dart';

class PcosAnswers {
  final int age;
  final double heightCm;
  final double weightKg;
  final double? waistIn;
  final double? hipIn;
  final bool irregularCycle;
  final int periodDays;
  final bool weightGain;
  final bool hairGrowth;
  final bool skinDarkening;
  final bool hairLoss;
  final bool pimples;
  final bool fastFood;
  final bool regularExercise;

  const PcosAnswers({
    required this.age,
    required this.heightCm,
    required this.weightKg,
    this.waistIn,
    this.hipIn,
    required this.irregularCycle,
    required this.periodDays,
    required this.weightGain,
    required this.hairGrowth,
    required this.skinDarkening,
    required this.hairLoss,
    required this.pimples,
    this.fastFood = false, // no longer asked: removed from the model on 13 Dec 2026 (not a medical sign)
    required this.regularExercise,
  });

  Map<String, dynamic> toJson() => {
        'age': age,
        'height_cm': heightCm,
        'weight_kg': weightKg,
        'waist_in': waistIn,
        'hip_in': hipIn,
        'irregular_cycle': irregularCycle,
        'period_days': periodDays,
        'weight_gain': weightGain,
        'hair_growth': hairGrowth,
        'skin_darkening': skinDarkening,
        'hair_loss': hairLoss,
        'pimples': pimples,
        'regular_exercise': regularExercise,
      };
}

class PcosResult {
  final double probability; // 0.0 to 1.0
  final RiskLevel riskLevel;
  final double bmi;
  final List<RiskFactor> factors;
  final List<Guidance> guidance;
  final String disclaimer;
  /// True when the server raised a Low score to Moderate because irregular cycles come with excess hair, acne or hair
  /// loss: two of the three signs doctors use (Rotterdam criteria).
  final bool raisedByRule;

  const PcosResult({
    required this.probability,
    required this.riskLevel,
    required this.bmi,
    required this.factors,
    required this.guidance,
    required this.disclaimer,
    this.raisedByRule = false,
  });

  factory PcosResult.fromJson(Map<String, dynamic> json) => PcosResult(
        probability: (json['probability'] as num).toDouble(),
        riskLevel: RiskLevel.values.byName(json['risk_level'] as String),
        bmi: (json['bmi'] as num).toDouble(),
        factors: (json['factors'] as List)
            .map((f) => RiskFactor.fromJson(f as Map<String, dynamic>))
            .toList(),
        guidance: (json['guidance'] as List)
            .map((g) => Guidance.fromJson(g as Map<String, dynamic>))
            .toList(),
        disclaimer: json['disclaimer'] as String,
        raisedByRule: json['raised_by_rule'] as bool? ?? false,
      );

  int get percent => (probability * 100).round();

  String get riskLabel => switch (riskLevel) {
        RiskLevel.low => 'Low Risk',
        RiskLevel.medium => 'Moderate Risk',
        RiskLevel.high => 'High Risk',
      };

  /// What the level means, from the 109 test women the model never saw (ml/pcos_train.py, risk_band_validation).
  String meaning(String language) => switch (riskLevel) {
        RiskLevel.low => t(language, 'About 1 in 10 women with this result in the study had PCOS.',
            'مطالعے میں اس نتیجے والی تقریباً 10 میں سے 1 خاتون کو PCOS تھا۔'),
        RiskLevel.medium => t(language, 'About 3 in 10 women with this result in the study had PCOS.',
            'مطالعے میں اس نتیجے والی تقریباً 10 میں سے 3 خواتین کو PCOS تھا۔'),
        RiskLevel.high => t(language, 'About 3 in 4 women with this result in the study had PCOS. Only a doctor can confirm it.',
            'مطالعے میں اس نتیجے والی تقریباً 4 میں سے 3 خواتین کو PCOS تھا۔ صرف ڈاکٹر ہی اس کی تصدیق کر سکتا ہے۔'),
      };
}

class PcosState extends ChangeNotifier {
  final ApiService _api;

  /// Called after each successful prediction with the answers that produced it (the health store records both).
  final void Function(PcosResult result, PcosAnswers answers)? onResult;

  PcosState({ApiService? api, this.onResult}) : _api = api ?? ApiService();

  /// The same client the questionnaire uses (so the server address setting applies to the what-if card too).
  ApiService get api => _api;

  PcosResult? _result;
  PcosResult? get result => _result;

  PcosAnswers? _lastAnswers;
  PcosAnswers? get lastAnswers => _lastAnswers;

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  /// Sends the questionnaire to the model. Returns null on success, or an error message.
  Future<String?> submit(PcosAnswers answers) async {
    _isLoading = true;
    notifyListeners();
    try {
      _result = await _api.predictPcos(answers);
      _lastAnswers = answers;
      onResult?.call(_result!, answers);
      return null;
    } on ApiException catch (e) {
      return e.message;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
}
