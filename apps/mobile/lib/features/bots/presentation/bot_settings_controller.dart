import 'dart:async';
import 'dart:ui' show Color;
import 'package:flutter/foundation.dart';
import '../../pairing/data/pairing_repository.dart' show RemoteJson;
import '../data/bots_repository.dart';
import '../data/buddy_spec.dart';
import 'bots_controller.dart';

/// One open bot sheet: loads the bot's settings, applies each change at once
/// and takes it back when the computer refuses it.
///
/// Changes are sent one at a time, in order. What the sheet shows is the
/// last state the computer confirmed with every change still in flight laid
/// over it, so a refused change disappears without undoing the others.
class BotSettingsController extends ChangeNotifier {
  BotSettingsController(this.bots, Bot bot)
    : _repository = BotsRepository(bots.link),
      _row = bot;

  final BotsController bots;
  final BotsRepository _repository;
  Bot _row;

  BotDetails? _confirmed;
  final _pending = <_Edit>[];
  Future<void> _queue = Future.value();
  bool _disposed = false;

  /// The bot with every change applied; null until [load] finishes.
  BotDetails? details;
  bool loading = false;
  String? error;

  /// Told about each saved change, for the "Saved" toast.
  VoidCallback? onSaved;

  /// Told why a change was taken back.
  void Function(String message)? onFailed;

  /// The list row, kept current with the settings.
  Bot get bot => details?.bot ?? _row;

  /// The computer lets the phone change this bot.
  bool get editable => bots.settingsSupported && details != null;
  List<RemoteJson> get models => bots.link.models;

  void _change() {
    if (!_disposed) notifyListeners();
  }

  Future<void> load() async {
    if (!bots.settingsSupported || loading) return;
    loading = true;
    error = null;
    _change();
    try {
      _confirmed = await _repository.get(_row.id);
      _show();
    } catch (failure) {
      error = BotsController.message(failure);
    } finally {
      loading = false;
      _change();
    }
  }

  void _show() {
    details = _pending.fold<BotDetails>(_confirmed!, (d, e) => e.apply(d));
    _row = details!.bot;
    bots.replace(_row);
    _change();
  }

  /// Shows [apply] at once, then sends it. The answer is false when the
  /// computer refused it and the change was taken back.
  Future<bool> _commit(
    BotDetails Function(BotDetails) apply,
    Future<BotDetails> Function(BotDetails next) send,
  ) {
    if (_confirmed == null) return Future.value(false);
    final edit = _Edit(apply);
    _pending.add(edit);
    _show();
    final done = Completer<bool>();
    _queue = _queue.then((_) async {
      try {
        _confirmed = await send(apply(_confirmed!));
        _pending.remove(edit);
        // Shown even after the sheet closed, so the list keeps up.
        _show();
        if (!_disposed) onSaved?.call();
        done.complete(true);
      } catch (failure) {
        _pending.remove(edit);
        _show();
        if (!_disposed) onFailed?.call(BotsController.message(failure));
        done.complete(false);
      }
    });
    return done.future;
  }

  /// A change the computer saves with `djl/bots/update`.
  Future<bool> _update(
    RemoteJson changes,
    BotDetails Function(BotDetails) apply,
  ) => _commit(apply, (next) => _repository.update(next, changes));

  Future<bool> setName(String value) {
    final name = value.trim();
    if (name.isEmpty || name == details?.bot.name) return Future.value(true);
    return _update({
      'name': name,
    }, (d) => d.copyWith(bot: d.bot.copyWith(name: name)));
  }

  Future<bool> setDescription(String value) {
    final description = value.trim();
    if (description == details?.bot.description) return Future.value(true);
    return _update({
      'description': description,
    }, (d) => d.copyWith(bot: d.bot.copyWith(description: description)));
  }

  /// An emoji replaces the mascot. The computer keeps the mascot when the
  /// emoji it is sent is the one it has, so the clear is sent with it.
  Future<bool> setEmoji(String emoji) => _update(
    {'emoji': emoji, if (bot.mascot != null) 'mascot': null},
    (d) => d.copyWith(
      bot: d.bot.copyWith(emoji: emoji, mascot: () => null),
    ),
  );

  /// A buddy id. A newly chosen buddy comes in its own colour, as on the
  /// desktop (the swatches recolour it); the emoji stays saved under it for
  /// computers that have no mascots.
  Future<bool> setMascot(String id) {
    final buddy = buddyFor(id);
    final keep = buddyFor(bot.mascot) == buddy;
    final color = keep || buddy == null ? null : _hex(buddy.color);
    return _update(
      {'mascot': id, 'color': ?color},
      (d) => d.copyWith(
        bot: d.bot.copyWith(mascot: () => id, color: color),
      ),
    );
  }

  static String _hex(Color color) =>
      '#${(color.toARGB32() & 0xffffff).toRadixString(16).padLeft(6, '0')}';

  Future<bool> setColor(String color) => _update({
    'color': color,
  }, (d) => d.copyWith(bot: d.bot.copyWith(color: color)));

  Future<bool> setPinned(bool pinned) => _update({
    'pinned': pinned,
  }, (d) => d.copyWith(bot: d.bot.copyWith(pinned: pinned)));

  Future<bool> setHidden(bool hidden) => _update({
    'hidden': hidden,
  }, (d) => d.copyWith(bot: d.bot.copyWith(hidden: hidden)));

  /// Ask before acting (true) or act on its own.
  Future<bool> setAsks(bool asks) {
    final permission = asks ? 'ask' : 'auto';
    return _update({
      'permission': permission,
    }, (d) => d.copyWith(permission: permission));
  }

  Future<bool> setComputerUse(bool on) =>
      _update({'computerUse': on}, (d) => d.copyWith(computerUse: on));

  Future<bool> setAutoRead(bool on) =>
      _update({'autoRead': on}, (d) => d.copyWith(autoRead: on));

  /// Speaking speed, rounded to a tenth and kept within 0.5 to 2.
  Future<bool> setRate(double value) {
    final rate = (value.clamp(.5, 2) * 10).round() / 10;
    return _update({'rate': rate}, (d) => d.copyWith(rate: rate));
  }

  Future<bool> setModel(BotModel model) =>
      _update({'model': model.toJson()}, (d) => d.copyWith(model: () => model));

  Future<bool> setSoul(String soul) =>
      _update({'soul': soul}, (d) => d.copyWith(soul: soul));

  Future<bool> setMemory(String memory) =>
      _commit((d) => d.copyWith(memory: memory), (next) async {
        await _repository.writeMemory(next.bot.id, memory);
        return next;
      });

  /// Waits for every change already sent, so a decision made next reads
  /// what the computer has, not what is still on its way.
  Future<void> idle() => _queue;

  /// The memory as the computer has it now; the bot may have written it
  /// since the sheet opened.
  Future<String> readMemory() async {
    final fresh = await _repository.get(bot.id);
    await _queue;
    final confirmed = _confirmed;
    if (confirmed != null) {
      _confirmed = confirmed.copyWith(memory: fresh.memory);
      _show();
    }
    return fresh.memory;
  }

  /// A bot that acts on its own needs [confirmFullAccess] to turn it on.
  Future<bool> setTidy(bool on, {bool confirmFullAccess = false}) async {
    final saved = await _commit((d) => d.copyWith(tidy: on), (next) async {
      await _repository.setTidy(
        next.bot.id,
        enabled: on,
        confirmFullAccess: confirmFullAccess,
      );
      return next;
    });
    // A bot's first tidy-up can start its chat; the list learns of it.
    if (saved && on) unawaited(bots.refresh());
    return saved;
  }

  Future<bool> setRoutineEnabled(BotRoutine routine, bool enabled) => _commit(
    (d) => d.copyWith(
      routines: [
        for (final row in d.routines)
          row.id == routine.id ? row.copyWith(enabled: enabled) : row,
      ],
    ),
    (next) async {
      await _repository.setRoutineEnabled(routine.id, enabled);
      return next;
    },
  );

  Future<bool> deleteRoutine(BotRoutine routine) => _commit(
    (d) => d.copyWith(
      routines: [
        for (final row in d.routines)
          if (row.id != routine.id) row,
      ],
    ),
    (next) async {
      await _repository.deleteRoutine(routine.id);
      return next;
    },
  );

  /// Runs it now; nothing on the sheet changes.
  Future<bool> runRoutineNow(BotRoutine routine) =>
      _commit((d) => d, (next) async {
        await _repository.runRoutineNow(routine.id);
        return next;
      });

  /// Adds a routine once the computer made it, after every change already
  /// sent. Throws the computer's reason when it did not, so the form can
  /// stay open and say why.
  Future<void> createRoutine({
    required String instruction,
    required RoutineWhen when,
    required bool confirmFullAccess,
    String? name,
  }) {
    final done = Completer<void>();
    _queue = _queue.then((_) async {
      try {
        final routine = await _repository.createRoutine(
          bot.id,
          instruction: instruction,
          when: when,
          confirmFullAccess: confirmFullAccess,
          name: name,
        );
        final confirmed = _confirmed;
        if (confirmed != null) {
          _confirmed = confirmed.copyWith(
            routines: [...confirmed.routines, routine],
          );
          _show();
        }
        if (!_disposed) onSaved?.call();
        // A bot's first routine can start its chat; the list learns of it.
        unawaited(bots.refresh());
        done.complete();
      } catch (failure, stack) {
        done.completeError(failure, stack);
      }
    });
    return done.future;
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

class _Edit {
  _Edit(this.apply);
  final BotDetails Function(BotDetails) apply;
}
