import 'package:flutter/material.dart';

import '../theme/app_theme.dart';

/// Privacy policy and terms of use, inside the app so they can be read before signing in and without a connection.
/// Every statement here describes what the app and the server actually do; keep it in step with the code.
class PrivacyScreen extends StatelessWidget {
  const PrivacyScreen({super.key});

  static const updated = '12 December 2026';

  static const sections = <(String, List<String>)>[
    (
      'In short',
      [
        'Your health records stay on your phone, encrypted. Femora has no database of users\' health data.',
        'Your account (email, name, how you sign in) is kept by Google Firebase, only to prove who you are.',
        'When a feature needs the Femora server (a risk check, a scan, the companion), what you send is used to answer '
            'you and then discarded. The server does not save it.',
      ]
    ),
    (
      'Your account',
      [
        'Sign-in is handled by Firebase Authentication (Google). It keeps your email address, your name and how you '
            'sign in. If you use a password, Firebase stores it hashed; Femora never sees it.',
        'Sign-in codes are emailed through Brevo. The server keeps a code only as a one-way hash, for at most 10 minutes.',
      ]
    ),
    (
      'On your phone',
      [
        'Your profile, period and symptom logs, results, scan heatmap and conversations with the companion are saved on '
            'this phone only, under your account, and encrypted (AES-256, with a key kept in the phone\'s secure keystore).',
        'They are not copied to any cloud backup or to a new phone. If you uninstall the app or lose the phone, they '
            'cannot be recovered.',
        'You can turn on the app lock (fingerprint, face or your phone PIN) in the profile menu.',
      ]
    ),
    (
      'What is sent to the Femora server',
      [
        'Only what a feature needs, when you use it: your PCOS or breast-risk answers; a scan image; photos of a medical '
            'report; your messages to the companion; a voice recording to turn into text; an answer to read aloud; and '
            'your location, only when you search for doctors or care near you.',
        'If "Personalise the companion" is on, a short summary of your results is sent with your messages. It never '
            'includes your name or email. You can turn it off in the profile menu.',
        'Every request carries proof that you are signed in to Femora, so no one else can use the server.',
        'The server is hosted on Railway. It keeps no copy of what you send; report photos are read in memory and their '
            'location data is removed.',
      ]
    ),
    (
      'Services the server uses',
      [
        'Google Gemini: answers the companion, turns speech into text and reads medical report photos. Femora uses '
            'Google\'s free Gemini API; under Google\'s terms for it, Google may use what is sent to improve its products. '
            'Do not include your name or other identifying details in your messages.',
        'Microsoft neural voices: turn the companion\'s answers into speech.',
        'OpenStreetMap, Google Places and Oladoc: find doctors and care near the location you search from.',
        'Brevo: delivers sign-in codes by email.',
      ]
    ),
    (
      'Show my doctor',
      [
        'The QR code carries your report inside the link itself. It opens on the doctor\'s phone without being uploaded '
            'or stored anywhere.',
      ]
    ),
    (
      'Your choices',
      [
        'Delete all my data on this phone: profile menu. It cannot be undone.',
        'Delete my account: profile menu. Your account is removed from Firebase and your data is erased from this phone.',
      ]
    ),
    (
      'Terms of use',
      [
        'Femora gives health information and estimates. It is not a diagnosis and does not replace a doctor. Risk scores '
            'and scan results come from models trained on research data and can be wrong.',
        'In an emergency, call 1122 or go to the nearest hospital. Do not wait for an answer from the app.',
        'Femora never prescribes. Any over-the-counter medicine it names is general information; ask a doctor or '
            'pharmacist before taking it, especially if you are pregnant or breastfeeding.',
        'Please use Femora only for your own health, and do not try to misuse or overload its services.',
      ]
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('Privacy policy and terms'),
        backgroundColor: AppColors.background,
        foregroundColor: AppColors.primaryBerry,
        elevation: 0,
      ),
      body: ListView(
        key: const Key('privacy_policy'),
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
        children: [
          const Text('Last updated: $updated', style: TextStyle(fontFamily: 'Inter', fontSize: 12, color: Color(0xFF64748B))),
          for (final (title, points) in sections) ...[
            const SizedBox(height: 20),
            Text(title,
                style: const TextStyle(fontFamily: 'Inter', fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.primaryBerry)),
            const SizedBox(height: 8),
            for (final point in points)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Padding(
                      padding: EdgeInsets.only(top: 7, right: 10),
                      child: Icon(Icons.circle, size: 5, color: AppColors.primaryBerry),
                    ),
                    Expanded(
                      child: Text(point,
                          style: const TextStyle(fontFamily: 'Inter', fontSize: 14, height: 1.5, color: Color(0xFF334155))),
                    ),
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }
}
