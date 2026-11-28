import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../domain/composer_catalog.dart';
import '../domain/composer_menu.dart';
import '../domain/composer_trigger.dart';

/// Drives the `$`, `@` and `/` pop-up above the composer: which trigger is
/// active, the computer's catalog and the file matches for `@`.
class DesktopComposerPopupController extends ChangeNotifier {
  DesktopComposerPopupController({
    required this.loadCatalog,
    required this.searchFiles,
    this.fileDebounce = const Duration(milliseconds: 180),
  });

  final Future<ComposerCatalog> Function() loadCatalog;
  final Future<List<Map<String, dynamic>>> Function(
    String query,
    String cancellationToken,
  )
  searchFiles;
  final Duration fileDebounce;

  int _generation = 0, _searches = 0;
  bool _disposed = false;
  ComposerTrigger? _trigger;
  ComposerMenuEnvironment? _env;
  bool _supported = true;
  ComposerCatalog? _catalog;
  Future<void>? _loading;
  String? _error;
  List<Map<String, dynamic>> _files = const [];
  String? _filesQuery;
  Timer? _debounce;
  ({ComposerTriggerKind kind, int start})? _dismissed;

  ComposerTrigger? get trigger => _trigger;

  /// The provider the menu is built for, as last given to [update].
  String? get envProvider => _env?.provider;
  bool get unsupported => _trigger != null && !_supported;
  bool get loading => _loading != null;
  String? get error => _error;
  bool get visible =>
      _trigger != null &&
      _dismissed != (kind: _trigger!.kind, start: _trigger!.rangeStart);

  List<ComposerMenuGroup> get groups {
    final trigger = _trigger, env = _env;
    if (trigger == null || env == null || !_supported) return const [];
    final files =
        trigger.kind == ComposerTriggerKind.mention &&
            _filesQuery == trigger.query
        ? _files
        : const <Map<String, dynamic>>[];
    if (_catalog == null &&
        files.isEmpty &&
        trigger.kind != ComposerTriggerKind.slashModel) {
      return const [];
    }
    return groupComposerMenuItems(
      composerMenuItems(
        trigger: trigger,
        catalog: _catalog,
        files: files,
        env: env,
      ),
      trigger.kind,
    );
  }

  void update(
    TextEditingValue value, {
    required ComposerMenuEnvironment env,
    required bool supported,
  }) {
    if (_disposed) return;
    _env = env;
    _supported = supported;
    final selection = value.selection;
    final next = selection.isValid && selection.isCollapsed
        ? detectComposerTrigger(value.text, selection.baseOffset)
        : null;
    if (next == null) _dismissed = null;
    _trigger = next;
    if (next != null && supported) {
      if (_catalog == null && _loading == null && _error == null) _load();
      _scheduleFiles(next);
    }
    _notify();
  }

  void _load() {
    final generation = _generation;
    final done = Completer<void>();
    _loading = done.future;
    unawaited(() async {
      try {
        final catalog = await loadCatalog();
        if (generation != _generation || _disposed) return;
        _catalog = catalog;
        _error = null;
      } catch (e) {
        if (generation != _generation || _disposed) return;
        _error = '$e';
      } finally {
        if (generation == _generation) _loading = null;
        done.complete();
        _notify();
      }
    }());
  }

  void _scheduleFiles(ComposerTrigger trigger) {
    _debounce?.cancel();
    if (trigger.kind != ComposerTriggerKind.mention || trigger.query.isEmpty) {
      return;
    }
    if (_filesQuery == trigger.query) return;
    final generation = _generation;
    _debounce = Timer(fileDebounce, () {
      final token = 'mobile-composer-$generation-${++_searches}';
      final query = trigger.query, search = _searches;
      unawaited(() async {
        try {
          final files = await searchFiles(query, token);
          if (_disposed || generation != _generation || search != _searches) {
            return;
          }
          _files = files;
          _filesQuery = query;
          _notify();
        } catch (_) {
          // File matches are optional; the rest of the pop-up still shows.
        }
      }());
    });
  }

  /// Hides the pop-up until the trigger moves or a new one starts.
  void dismiss() {
    final trigger = _trigger;
    if (trigger == null) return;
    _dismissed = (kind: trigger.kind, start: trigger.rangeStart);
    _notify();
  }

  void retry() {
    if (_disposed || _loading != null) return;
    _error = null;
    _load();
    _notify();
  }

  /// The chat, computer or connection changed: forget everything.
  void reset() {
    _generation++;
    _debounce?.cancel();
    _catalog = null;
    _loading = null;
    _error = null;
    _files = const [];
    _filesQuery = null;
    _trigger = null;
    _dismissed = null;
    _notify();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _debounce?.cancel();
    super.dispose();
  }
}
