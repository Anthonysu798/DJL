import 'package:flutter/material.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../l10n/l10n.dart';
import '../data/bots_repository.dart';
import 'bots_controller.dart';

/// The owner's business profile, shared by every bot on the computer: site,
/// what the business does, products, customers, competitors, tone and
/// anything else. Saving it rewrites every bot's instructions.
class BusinessProfileSheet extends StatefulWidget {
  const BusinessProfileSheet({super.key, required this.controller});
  final BotsController controller;

  /// Opens the sheet; says so once the profile is saved.
  static Future<void> open(
    BuildContext context,
    BotsController controller,
  ) async {
    final messenger = ScaffoldMessenger.maybeOf(context);
    final saved = context.l10n.botsBusinessSaved;
    final done = await showDjlSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: DjlColors.of(context).surface,
      builder: (_) => BusinessProfileSheet(controller: controller),
    );
    if (done != true) return;
    messenger
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(saved)));
  }

  @override
  State<BusinessProfileSheet> createState() => _BusinessProfileSheetState();
}

class _BusinessProfileSheetState extends State<BusinessProfileSheet> {
  final _fields = {
    for (final field in businessProfileFields) field: TextEditingController(),
  };
  bool _loaded = false, _loadFailed = false, _saving = false;
  String? _saveError;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final profile = await widget.controller.loadProfile();
      if (!mounted) return;
      for (final MapEntry(:key, :value) in profile.entries) {
        _fields[key]?.text = value;
      }
      setState(() => _loaded = true);
    } catch (_) {
      // Saving over a profile that could not be read would clear it.
      if (mounted) setState(() => _loadFailed = true);
    }
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    DjlHaptics.tap();
    try {
      await widget.controller.saveProfile({
        for (final MapEntry(:key, :value) in _fields.entries) key: value.text,
      });
      if (!mounted) return;
      DjlHaptics.success();
      Navigator.pop(context, true);
    } catch (failure) {
      DjlHaptics.warning();
      if (mounted) {
        setState(() {
          _saving = false;
          _saveError = BotsController.message(failure);
        });
      }
    }
  }

  @override
  void dispose() {
    for (final field in _fields.values) {
      field.dispose();
    }
    super.dispose();
  }

  String _label(String field) {
    final l10n = context.l10n;
    return switch (field) {
      'site' => l10n.botsBusinessSite,
      'business' => l10n.botsBusinessWhat,
      'products' => l10n.botsBusinessProducts,
      'customers' => l10n.botsBusinessCustomers,
      'competitors' => l10n.botsBusinessCompetitors,
      'tone' => l10n.botsBusinessTone,
      _ => l10n.botsBusinessNotes,
    };
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context), scheme = theme.colorScheme;
    final l10n = context.l10n;
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: scheme.onSurfaceVariant,
    );
    final danger = theme.textTheme.bodySmall?.copyWith(color: scheme.error);
    return Padding(
      padding: EdgeInsets.fromLTRB(
        DjlSpace.lg,
        DjlSpace.sm,
        DjlSpace.lg,
        MediaQuery.viewInsetsOf(context).bottom + DjlSpace.lg,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text(l10n.commonCancel),
              ),
              Expanded(
                child: Text(
                  l10n.botsBusinessProfile,
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              FilledButton(
                key: const Key('botsBusiness.save'),
                onPressed: _loaded && !_saving ? _save : null,
                child: Text(l10n.botsSave),
              ),
            ],
          ),
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.only(top: DjlSpace.sm),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(l10n.botsBusinessIntro, style: muted),
                  if (_loadFailed) ...[
                    const SizedBox(height: DjlSpace.sm),
                    Text(l10n.botsBusinessLoadFailed, style: danger),
                  ],
                  if (_saveError != null) ...[
                    const SizedBox(height: DjlSpace.sm),
                    Text(l10n.botsBusinessSaveFailed, style: danger),
                    Text(_saveError!, style: muted),
                  ],
                  if (!_loaded && !_loadFailed)
                    const Padding(
                      padding: EdgeInsets.all(DjlSpace.lg),
                      child: Center(
                        child: CircularProgressIndicator.adaptive(),
                      ),
                    ),
                  for (final field in businessProfileFields) ...[
                    const SizedBox(height: DjlSpace.md),
                    Text(
                      _label(field),
                      style: theme.textTheme.labelLarge?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: DjlSpace.xs),
                    TextField(
                      key: Key('botsBusiness.$field'),
                      controller: _fields[field],
                      enabled: _loaded,
                      keyboardType: field == 'site'
                          ? TextInputType.url
                          : TextInputType.multiline,
                      minLines: 1,
                      maxLines: field == 'site' ? 1 : 4,
                      maxLength: switch (field) {
                        'site' => 200,
                        'notes' => 2000,
                        _ => 1000,
                      },
                      textCapitalization: field == 'site'
                          ? TextCapitalization.none
                          : TextCapitalization.sentences,
                      decoration: const InputDecoration(counterText: ''),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
