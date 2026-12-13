import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/app_lock.dart';
import '../theme/app_theme.dart';

/// Shown instead of the app while the app lock is closed. Asks for the fingerprint / PIN as soon as it appears.
class LockScreen extends StatefulWidget {
  const LockScreen({super.key});

  @override
  State<LockScreen> createState() => _LockScreenState();
}

class _LockScreenState extends State<LockScreen> {
  String? _problem;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _unlock());
  }

  Future<void> _unlock() async {
    final problem = await context.read<AppLock>().unlock();
    if (mounted) setState(() => _problem = (problem == null || problem.isEmpty) ? null : problem);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      key: const Key('lock_screen'),
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.lock_outline_rounded, size: 56, color: AppColors.primaryBerry),
                const SizedBox(height: 16),
                const Text('Femora is locked',
                    style: TextStyle(fontFamily: 'Inter', fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.primaryBerry)),
                const SizedBox(height: 8),
                // Untranslated, so force left-to-right: in Urdu the trailing full stop moved to the front.
                const Text('Use your fingerprint, face or phone PIN to open your health records.',
                    textAlign: TextAlign.center,
                    textDirection: TextDirection.ltr,
                    style: TextStyle(fontFamily: 'Inter', fontSize: 14, color: Color(0xFF64748B))),
                if (_problem != null) ...[
                  const SizedBox(height: 12),
                  Text(_problem!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13, color: Color(0xFFE11D48))),
                ],
                const SizedBox(height: 24),
                FilledButton.icon(
                  key: const Key('lock_unlock'),
                  onPressed: _unlock,
                  icon: const Icon(Icons.fingerprint),
                  label: const Text('Unlock'),
                  style: FilledButton.styleFrom(backgroundColor: AppColors.primaryBerry),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
