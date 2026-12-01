part of 'pairing_page.dart';

class _PairingCodeDialog extends StatefulWidget {
  const _PairingCodeDialog({
    required this.desktop,
    required this.initialCode,
    required this.relay,
    required this.onChanged,
  });
  final DesktopController desktop;
  final String initialCode, relay;
  final ValueChanged<String> onChanged;

  @override
  State<_PairingCodeDialog> createState() => _PairingCodeDialogState();
}

class _PairingCodeDialogState extends State<_PairingCodeDialog> {
  late final code = TextEditingController(text: widget.initialCode);
  bool _submitted = false;
  DesktopController get desktop => widget.desktop;

  @override
  void dispose() {
    code.dispose();
    super.dispose();
  }

  String? get _relayError {
    if (widget.relay.trim().isEmpty) return context.l10n.pairingRelayRequired;
    try {
      var uri = Uri.parse(widget.relay.trim());
      if (uri.scheme == 'https' || uri.scheme == 'http') {
        uri = uri.replace(scheme: uri.scheme == 'https' ? 'wss' : 'ws');
      }
      validateRelay(uri.toString(), allowLocal: desktop.pairings.allowLocal);
      return null;
    } on FormatException catch (e) {
      return e.message;
    }
  }

  bool get _validCode {
    try {
      normalizePairingCode(code.text);
      return true;
    } on FormatException {
      return false;
    }
  }

  /// The full pairing details copied from the desktop (`RMX1:` or JSON) pair
  /// like a scanned QR code and carry their own relay, LAN ones included.
  bool get _isPayload {
    final text = code.text.trim();
    return text.startsWith('RMX1:') || text.startsWith('{');
  }

  /// A rejected pasted payload, shown until the field changes.
  String? _payloadError;

  Future<void> _submit(BuildContext context) async {
    final payload = _isPayload;
    if (desktop.busy ||
        desktop.connected ||
        !(payload || _validCode) ||
        (!payload && _relayError != null)) {
      return;
    }
    final route = ModalRoute.of(context);
    final navigator = Navigator.of(context);
    setState(() {
      _submitted = true;
      _payloadError = null;
    });
    if (payload) {
      try {
        await desktop.pair(code.text);
      } on FormatException catch (e) {
        if (mounted) setState(() => _payloadError = e.message);
        return;
      }
    } else {
      await desktop.pairCode(code.text, widget.relay);
    }
    if (mounted &&
        navigator.mounted &&
        route?.navigator == navigator &&
        route?.isCurrent == true &&
        desktop.connected) {
      navigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([desktop, code]),
    builder: (context, _) {
      final theme = Theme.of(context);
      final scheme = theme.colorScheme;
      final dark = theme.brightness == Brightness.dark;
      final glass = DjlAppearance.of(context).liquidGlass;
      final reducedMotion = MediaQuery.disableAnimationsOf(context);
      final radius = BorderRadius.circular(32);
      final enabled = !desktop.busy && !desktop.connected;
      final payload = _isPayload;
      final relayError = payload ? null : _relayError;
      final pairingError = _submitted ? (_payloadError ?? desktop.error) : null;
      final secondary = theme.textTheme.bodyMedium!.copyWith(
        color: scheme.onSurfaceVariant,
        height: 1.4,
      );
      final panel = DecoratedBox(
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(
          borderRadius: radius,
          border: Border.all(
            color: glass && !dark
                ? Colors.white.withValues(alpha: .86)
                : scheme.outlineVariant,
          ),
        ),
        child: ColoredBox(
          color: scheme.surface.withValues(alpha: glass ? .86 : 1),
          child: SingleChildScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: const EdgeInsets.fromLTRB(24, 24, 24, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainerLow,
                      borderRadius: BorderRadius.circular(15),
                      border: Border.all(color: scheme.outlineVariant),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(11),
                      child: Icon(
                        DjlIcons.laptop,
                        color: scheme.onSurface,
                        size: 22,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                Semantics(
                  header: true,
                  child: Text(
                    context.l10n.pairingEnterOneTimeCode,
                    style: theme.textTheme.headlineMedium!.copyWith(
                      fontSize: 23,
                      height: 1.15,
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Text(context.l10n.pairingFindCodeHint, style: secondary),
                const SizedBox(height: 22),
                MergeSemantics(
                  child: TextField(
                    key: const Key('pairing_code'),
                    controller: code,
                    onChanged: (value) {
                      if (_submitted) {
                        setState(() {
                          _submitted = false;
                          _payloadError = null;
                        });
                      }
                      widget.onChanged(value);
                    },
                    enabled: enabled,
                    style: theme.textTheme.bodyLarge!.copyWith(
                      fontFamily: 'GeistMono',
                      letterSpacing: .7,
                    ),
                    decoration: InputDecoration(
                      label: Text(context.l10n.pairingCodeLabel),
                      floatingLabelBehavior: FloatingLabelBehavior.always,
                      hintText: 'ABCD-EF2345',
                      filled: true,
                      fillColor: scheme.surfaceContainerLow,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide(color: scheme.outlineVariant),
                      ),
                    ),
                    textCapitalization: TextCapitalization.characters,
                    autofillHints: const [AutofillHints.oneTimeCode],
                    textInputAction: TextInputAction.done,
                    autocorrect: false,
                    enableSuggestions: false,
                    smartDashesType: SmartDashesType.disabled,
                    onSubmitted: (_) => _submit(context),
                  ),
                ),
                if (relayError != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      relayError,
                      style: secondary.copyWith(fontSize: 13),
                    ),
                  ),
                if (desktop.busy || pairingError != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 4, bottom: 8),
                    child: Semantics(
                      liveRegion: true,
                      child: Text(
                        desktop.busy
                            ? context.l10n.pairingInProgress
                            : pairingError!,
                        style: secondary.copyWith(
                          color: desktop.busy
                              ? scheme.onSurfaceVariant
                              : scheme.error,
                        ),
                      ),
                    ),
                  ),
                const SizedBox(height: 10),
                Divider(height: 1, color: scheme.outlineVariant),
                const SizedBox(height: 12),
                OverflowBar(
                  alignment: MainAxisAlignment.end,
                  overflowAlignment: OverflowBarAlignment.end,
                  spacing: 8,
                  overflowSpacing: 4,
                  children: [
                    TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: Text(context.l10n.commonCancel),
                    ),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(94, 48),
                        disabledBackgroundColor: scheme.surfaceContainerHigh,
                        disabledForegroundColor: scheme.onSurfaceVariant,
                      ),
                      onPressed:
                          enabled &&
                              (payload || _validCode) &&
                              relayError == null
                          ? () => _submit(context)
                          : null,
                      child: desktop.busy && !reducedMotion
                          ? const CupertinoActivityIndicator()
                          : Text(context.l10n.pairingPair),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      );
      return Dialog(
        backgroundColor: Colors.transparent,
        elevation: 0,
        insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        insetAnimationDuration: reducedMotion
            ? Duration.zero
            : const Duration(milliseconds: 160),
        constraints: const BoxConstraints(maxWidth: 400),
        child: ClipRRect(
          borderRadius: radius,
          child: glass
              ? DjlGlassSurface(radius: 32, useNativeView: false, child: panel)
              : panel,
        ),
      );
    },
  );
}

class _SecurePairingSheet extends StatefulWidget {
  const _SecurePairingSheet({
    required this.desktop,
    required this.initialPayload,
    required this.onPayloadChanged,
    required this.onPair,
  });
  final DesktopController desktop;
  final String initialPayload;
  final ValueChanged<String> onPayloadChanged;
  final Future<String?> Function(String) onPair;
  @override
  State<_SecurePairingSheet> createState() => _SecurePairingSheetState();
}

/// Pairing by code: one instruction, one field and one button. The relay
/// address comes from the code itself or the app's built-in default.
class _SecurePairingSheetState extends State<_SecurePairingSheet> {
  late final payload = TextEditingController(text: widget.initialPayload);
  String? _error;

  /// Errors show only after a pairing attempt from this sheet, not the
  /// home's earlier connection problem.
  bool _submitted = false;

  @override
  void initState() {
    super.initState();
    payload.addListener(_changed);
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    payload.dispose();
    super.dispose();
  }

  Future<void> _paste() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text?.trim();
    if (!mounted || text == null || text.isEmpty) return;
    payload.text = text;
    payload.selection = TextSelection.collapsed(offset: text.length);
    widget.onPayloadChanged(text);
  }

  Future<void> _submit() async {
    if (widget.desktop.busy || widget.desktop.connected) return;
    setState(() {
      _error = null;
      _submitted = true;
    });
    final route = ModalRoute.of(context);
    final navigator = Navigator.of(context);
    final error = await widget.onPair(payload.text);
    if (!mounted) return;
    if (widget.desktop.connected) {
      if (navigator.mounted &&
          route?.navigator == navigator &&
          route?.isCurrent == true) {
        navigator.pop();
      }
    } else {
      setState(() => _error = error);
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.desktop,
    builder: (context, _) {
      final colors = DjlColors.of(context);
      final theme = Theme.of(context);
      final desktop = widget.desktop;
      final enabled = !desktop.busy && !desktop.connected;
      final message = (_error ?? (_submitted ? desktop.error : null))
          ?.replaceFirst(RegExp(r'^FormatException: '), '');
      return Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.fromLTRB(24, 4, 24, 28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(
                    color: djlTileColor(context),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Icon(DjlIcons.laptop, size: 26, color: colors.ink),
                ),
              ),
              const SizedBox(height: 16),
              Semantics(
                header: true,
                child: Text(
                  context.l10n.authPairWithMac,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleLarge!.copyWith(
                    fontSize: 22,
                    fontWeight: FontWeight.w600,
                    letterSpacing: -.4,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Text(
                context.l10n.pairingSecureDetailsBody,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyMedium!.copyWith(
                  fontSize: 15,
                  height: 1.4,
                  color: colors.inkMuted,
                ),
              ),
              const SizedBox(height: 24),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: colors.surface,
                  borderRadius: BorderRadius.circular(DjlRadius.md),
                  border: Border.all(color: colors.hairline),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Expanded(
                      child: TextField(
                        key: const Key('pairing_payload'),
                        controller: payload,
                        onChanged: widget.onPayloadChanged,
                        enabled: enabled,
                        minLines: 1,
                        maxLines: 4,
                        autocorrect: false,
                        enableSuggestions: false,
                        style: theme.textTheme.bodyMedium!.copyWith(
                          fontFamily: 'GeistMono',
                          fontSize: 14,
                        ),
                        decoration: InputDecoration(
                          hintText: context.l10n.pairingPasteCode,
                          hintStyle: theme.textTheme.bodyMedium!.copyWith(
                            fontSize: 15,
                            color: colors.inkFaint,
                          ),
                          filled: false,
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          disabledBorder: InputBorder.none,
                          contentPadding: const EdgeInsets.fromLTRB(
                            16,
                            15,
                            8,
                            15,
                          ),
                        ),
                      ),
                    ),
                    if (payload.text.isEmpty)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: TextButton.icon(
                          key: const Key('pairing_paste'),
                          onPressed: enabled ? _paste : null,
                          style: TextButton.styleFrom(
                            minimumSize: const Size(0, 36),
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            backgroundColor: djlTileColor(context),
                            shape: const StadiumBorder(),
                          ),
                          icon: const Icon(DjlIcons.copy, size: 16),
                          label: Text(
                            MaterialLocalizations.of(context).pasteButtonLabel,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              FilledButton(
                onPressed: enabled && payload.text.trim().isNotEmpty
                    ? _submit
                    : null,
                child: desktop.busy
                    ? Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          SizedBox.square(
                            dimension: 16,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: colors.inkFaint,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Text(connectionStateLabel(context, desktop.state)),
                        ],
                      )
                    : Text(context.l10n.pairingPairSecurely),
              ),
              if (message != null)
                Padding(
                  padding: const EdgeInsets.only(top: 14),
                  child: Semantics(
                    liveRegion: true,
                    child: Text(
                      message,
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodyMedium!.copyWith(
                        fontSize: 14,
                        color: colors.inkMuted,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      );
    },
  );
}

/// The controller's connection state in the reader's language.
String connectionStateLabel(BuildContext context, String state) => context.l10n
    .pairingStateLabel(state == 'desktop offline' ? 'offline' : state);
