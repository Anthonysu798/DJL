import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../l10n/l10n.dart';
import '../data/bots_repository.dart';
import 'bot_avatar.dart';
import 'bots_controller.dart';

/// The Needs-you tab's "Bot drafts": what bots asked to send, post or pay,
/// each with Approve, Edit and Skip. Nothing shows when the computer does not
/// serve drafts or none is waiting.
class BotDraftsSection extends StatelessWidget {
  const BotDraftsSection({super.key, required this.controller});
  final BotsController controller;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) {
      if (!controller.approvalsSupported || controller.approvals.isEmpty) {
        return const SizedBox.shrink();
      }
      final theme = Theme.of(context), scheme = theme.colorScheme;
      return Column(
        key: const Key('botDrafts'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
            child: Semantics(
              header: true,
              child: Text(
                context.l10n.botDraftsTitle,
                style: theme.textTheme.labelMedium?.copyWith(
                  color: scheme.onSurfaceVariant,
                  fontWeight: FontWeight.w600,
                  letterSpacing: .6,
                ),
              ),
            ),
          ),
          for (final approval in controller.approvals)
            _DraftCard(
              key: ValueKey('botDraft.${approval.id}'),
              approval: approval,
              controller: controller,
            ),
        ],
      );
    },
  );
}

class _DraftCard extends StatelessWidget {
  const _DraftCard({
    super.key,
    required this.approval,
    required this.controller,
  });
  final BotApproval approval;
  final BotsController controller;

  String _kind(BuildContext context) {
    final l10n = context.l10n;
    return switch (approval.kind) {
      BotApprovalKind.email => l10n.botDraftKindEmail,
      BotApprovalKind.post => l10n.botDraftKindPost,
      BotApprovalKind.message => l10n.botDraftKindMessage,
      BotApprovalKind.invoice => l10n.botDraftKindInvoice,
      BotApprovalKind.other => l10n.botDraftKindOther,
    };
  }

  Future<void> _answer(
    BuildContext context, {
    required bool approve,
    String? body,
  }) async {
    final messenger = ScaffoldMessenger.maybeOf(context);
    final l10n = context.l10n;
    DjlHaptics.tap();
    final error = await controller.answer(
      approval,
      approve: approve,
      body: body,
    );
    if (error == null) {
      DjlHaptics.success();
    } else {
      DjlHaptics.warning();
    }
    messenger
      ?..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            error ?? (approve ? l10n.botDraftApproved : l10n.botDraftSkipped),
          ),
        ),
      );
  }

  Future<void> _edit(BuildContext context) async {
    final edited = await showDjlSheet<String>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: DjlColors.of(context).surface,
      builder: (_) => _EditDraftSheet(text: approval.body),
    );
    if (edited == null || !context.mounted) return;
    // Unchanged text approves the bot's draft as it is.
    await _answer(
      context,
      approve: true,
      body: edited == approval.body ? null : edited,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context), scheme = theme.colorScheme;
    final l10n = context.l10n;
    final busy = controller.answering.contains(approval.id);
    final id = approval.id;
    return Padding(
      padding: const EdgeInsets.only(top: 4),
      child: Container(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
        decoration: BoxDecoration(
          color: scheme.surfaceContainerLow.withValues(alpha: .7),
          borderRadius: BorderRadius.circular(16),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                ExcludeSemantics(
                  child: BotAvatar(
                    emoji: approval.emoji ?? '🤖',
                    color: approval.color,
                    mascot: approval.mascot,
                    size: 26,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    approval.botName ?? l10n.botDraftUnknownBot,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  _kind(context),
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              approval.title,
              style: theme.textTheme.bodyLarge?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            if (approval.recipient != null) ...[
              const SizedBox(height: 2),
              Text(
                l10n.botDraftTo(approval.recipient!),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodySmall?.copyWith(
                  color: scheme.onSurfaceVariant,
                ),
              ),
            ],
            const SizedBox(height: 6),
            Text(
              approval.body,
              maxLines: 6,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodyMedium,
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                TextButton(
                  key: Key('botDraft.skip.$id'),
                  onPressed: busy
                      ? null
                      : () => unawaited(_answer(context, approve: false)),
                  child: Text(l10n.botDraftSkip),
                ),
                TextButton(
                  key: Key('botDraft.edit.$id'),
                  onPressed: busy ? null : () => unawaited(_edit(context)),
                  child: Text(l10n.botDraftEdit),
                ),
                const Spacer(),
                FilledButton(
                  key: Key('botDraft.approve.$id'),
                  onPressed: busy
                      ? null
                      : () => unawaited(_answer(context, approve: true)),
                  child: Text(l10n.botDraftApprove),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Edits a draft before approving it; pops with the text to approve.
class _EditDraftSheet extends StatefulWidget {
  const _EditDraftSheet({required this.text});
  final String text;

  @override
  State<_EditDraftSheet> createState() => _EditDraftSheetState();
}

class _EditDraftSheetState extends State<_EditDraftSheet> {
  late final _text = TextEditingController(text: widget.text);

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context), scheme = theme.colorScheme;
    final l10n = context.l10n;
    final text = _text.text.trim();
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
                  l10n.botDraftEditTitle,
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              FilledButton(
                key: const Key('botDraft.editApprove'),
                onPressed: text.isEmpty
                    ? null
                    : () => Navigator.pop(context, _text.text.trim()),
                child: Text(l10n.botDraftApprove),
              ),
            ],
          ),
          const SizedBox(height: DjlSpace.sm),
          Text(
            l10n.botDraftEditHint,
            style: theme.textTheme.bodySmall?.copyWith(
              color: scheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: DjlSpace.sm),
          TextField(
            key: const Key('botDraft.editField'),
            controller: _text,
            autofocus: true,
            minLines: 6,
            maxLines: 14,
            maxLength: 8000,
            textCapitalization: TextCapitalization.sentences,
            style: theme.textTheme.bodyLarge?.copyWith(height: 1.4),
          ),
        ],
      ),
    );
  }
}
