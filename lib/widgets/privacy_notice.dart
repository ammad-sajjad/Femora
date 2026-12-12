import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../l10n/lang.dart';
import '../models/auth_state.dart';
import '../models/health_store.dart';
import '../services/cloud_sync.dart';
import '../theme/app_theme.dart';

/// Shows, once per account, what happens to her data: the cloud backup and "Help improve Femora" are both on, and
/// she can switch either off right here or later in Settings → Privacy. Guests are never backed up, so never asked.
class PrivacyNoticeGate extends StatefulWidget {
  const PrivacyNoticeGate({super.key, required this.child});

  final Widget child;

  @override
  State<PrivacyNoticeGate> createState() => _PrivacyNoticeGateState();
}

class _PrivacyNoticeGateState extends State<PrivacyNoticeGate> {
  bool _shown = false;

  @override
  Widget build(BuildContext context) {
    final store = context.watch<HealthStore>();
    final guest = context.watch<AuthState>().user?.isGuest ?? true;
    final enabled = context.watch<CloudSync>().enabled;
    if (!_shown && enabled && !guest && !store.profile.privacyNoticeSeen) {
      _shown = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) showPrivacyNotice(context);
      });
    }
    return widget.child;
  }
}

Future<void> showPrivacyNotice(BuildContext context) async {
  final store = context.read<HealthStore>();
  final language = store.profile.language;
  var backup = store.profile.cloudBackup;
  var improve = store.profile.improveAi;
  await showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (d) => StatefulBuilder(
      builder: (d, setState) => AlertDialog(
        key: const Key('privacy_notice'),
        title: Row(children: [
          const Icon(Icons.lock_outline_rounded, color: AppColors.primaryBerry),
          const SizedBox(width: 10),
          Expanded(child: Text(t(language, 'Your data and privacy', 'آپ کا ڈیٹا اور رازداری'))),
        ]),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            SwitchListTile(
              key: const Key('privacy_notice_backup'),
              contentPadding: EdgeInsets.zero,
              activeColor: AppColors.primaryBerry,
              value: backup,
              onChanged: (v) => setState(() => backup = v),
              title: Text(t(language, 'Back up my data', 'میرے ڈیٹا کا بیک اپ'), style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text(t(language,
                  'Your cycles, logs and results are saved securely and encrypted, so you will not lose them if you change phones.',
                  'آپ کے سائیکل، اندراجات اور نتائج محفوظ اور خفیہ (encrypted) رکھے جاتے ہیں، تاکہ فون بدلنے پر ضائع نہ ہوں۔')),
            ),
            SwitchListTile(
              key: const Key('privacy_notice_improve'),
              contentPadding: EdgeInsets.zero,
              activeColor: AppColors.primaryBerry,
              value: improve,
              onChanged: (v) => setState(() => improve = v),
              title: Text(t(language, 'Help improve Femora', 'Femora کو بہتر بنانے میں مدد کریں'),
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text(t(language,
                  'An anonymous summary of your data, never your name, helps make Femora\'s predictions more accurate for women in Pakistan.',
                  'آپ کے ڈیٹا کا گمنام خلاصہ، کبھی آپ کا نام نہیں، پاکستان کی خواتین کے لیے Femora کی پیش گوئیاں بہتر بناتا ہے۔')),
            ),
            const SizedBox(height: 8),
            Text(
              t(language,
                  'You can turn either of these off now, or at any time in Settings → Privacy. Scans, voice and photos are never stored. '
                      'The AI companion\'s answers come from Google Gemini; your name is never sent to it.',
                  'آپ انہیں ابھی یا کسی بھی وقت سیٹنگز → رازداری میں بند کر سکتی ہیں۔ اسکین، آواز اور تصاویر کبھی محفوظ نہیں کی جاتیں۔ '
                      'AI کمپینین کے جوابات Google Gemini سے آتے ہیں؛ آپ کا نام اسے کبھی نہیں بھیجا جاتا۔'),
              style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted, height: 1.4),
            ),
          ]),
        ),
        actions: [
          FilledButton(
            key: const Key('privacy_notice_continue'),
            style: FilledButton.styleFrom(backgroundColor: AppColors.primaryBerry),
            onPressed: () => Navigator.pop(d),
            child: Text(t(language, 'Continue', 'جاری رکھیں')),
          ),
        ],
      ),
    ),
  );
  final p = store.profile
    ..cloudBackup = backup
    ..improveAi = improve
    ..privacyNoticeSeen = true;
  await store.saveProfile(p);
}
