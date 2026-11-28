// Port of the desktop composer's trigger detection and insertion
// (apps/web/src/composer-logic.ts, composerTriggerInsertion.ts).

enum ComposerTriggerKind { mention, slashCommand, slashModel, skill }

class ComposerTrigger {
  const ComposerTrigger({
    required this.kind,
    required this.query,
    required this.rangeStart,
    required this.rangeEnd,
  });

  final ComposerTriggerKind kind;
  final String query;
  final int rangeStart;
  final int rangeEnd;

  @override
  bool operator ==(Object other) =>
      other is ComposerTrigger &&
      other.kind == kind &&
      other.query == query &&
      other.rangeStart == rangeStart &&
      other.rangeEnd == rangeEnd;

  @override
  int get hashCode => Object.hash(kind, query, rangeStart, rangeEnd);

  @override
  String toString() =>
      'ComposerTrigger($kind, "$query", $rangeStart, $rangeEnd)';
}

bool _isWhitespace(String char) =>
    char == ' ' || char == '\n' || char == '\t' || char == '\r';

int _clampCursor(String text, int cursor) => cursor.clamp(0, text.length);

int _tokenStart(String text, int cursor) {
  var index = cursor - 1;
  while (index >= 0 && !_isWhitespace(text[index])) {
    index -= 1;
  }
  return index + 1;
}

int _slashTokenStart(String text, int lineStart, int cursor) {
  var start = -1;
  for (var index = lineStart; index < cursor; index++) {
    if (text[index] != '/') continue;
    if (index == lineStart || _isWhitespace(text[index - 1])) start = index;
  }
  return start;
}

final _command = RegExp(r'^/(\S*)$');
final _model = RegExp(r'^/model(?:\s+(.*))?$', dotAll: true);
final _mention = RegExp(r'^@[^()\s@]*$');

ComposerTrigger? detectComposerTrigger(String text, int cursorInput) {
  final cursor = _clampCursor(text, cursorInput);
  final lineStart = cursor == 0 ? 0 : text.lastIndexOf('\n', cursor - 1) + 1;
  final linePrefix = text.substring(lineStart, cursor);

  final slashStart = _slashTokenStart(text, lineStart, cursor);
  if (slashStart != -1) {
    final region = text.substring(slashStart, cursor);
    final command = _command.firstMatch(region);
    if (command != null) {
      final query = command.group(1) ?? '';
      if (query.contains('/')) return null;
      if (query.toLowerCase() == 'model') {
        return ComposerTrigger(
          kind: ComposerTriggerKind.slashModel,
          query: '',
          rangeStart: slashStart,
          rangeEnd: cursor,
        );
      }
      return ComposerTrigger(
        kind: ComposerTriggerKind.slashCommand,
        query: query,
        rangeStart: slashStart,
        rangeEnd: cursor,
      );
    }
    final model = _model.firstMatch(region);
    if (model != null) {
      return ComposerTrigger(
        kind: ComposerTriggerKind.slashModel,
        query: (model.group(1) ?? '').trim(),
        rangeStart: slashStart,
        rangeEnd: cursor,
      );
    }
  }

  final tokenStart = _tokenStart(text, cursor);
  final token = text.substring(tokenStart, cursor);
  if (token.startsWith(r'$')) {
    return ComposerTrigger(
      kind: ComposerTriggerKind.skill,
      query: token.substring(1),
      rangeStart: tokenStart,
      rangeEnd: cursor,
    );
  }

  final quoted = linePrefix.lastIndexOf('@"');
  if (quoted != -1) {
    final afterOpen = linePrefix.substring(quoted + 2);
    if (!afterOpen.contains('@') && !afterOpen.contains('"')) {
      return ComposerTrigger(
        kind: ComposerTriggerKind.mention,
        query: afterOpen,
        rangeStart: lineStart + quoted,
        rangeEnd: cursor,
      );
    }
  }

  if (!token.startsWith('@')) return null;
  final lastAt = token.lastIndexOf('@');
  final mention = token.substring(lastAt);
  if (!_mention.hasMatch(mention)) return null;
  return ComposerTrigger(
    kind: ComposerTriggerKind.mention,
    query: mention.substring(1),
    rangeStart: tokenStart + lastAt,
    rangeEnd: cursor,
  );
}

({String text, int cursor}) replaceTextRange(
  String text,
  int rangeStart,
  int rangeEnd,
  String replacement,
) {
  final start = rangeStart.clamp(0, text.length);
  final end = rangeEnd.clamp(start, text.length);
  return (
    text: '${text.substring(0, start)}$replacement${text.substring(end)}',
    cursor: start + replacement.length,
  );
}

/// Replaces [trigger]'s range with [base], adding a leading space after a
/// non-space and swallowing one existing space after the range.
({String text, int cursor}) applyComposerTriggerReplacement(
  String text,
  ComposerTrigger trigger,
  String base, {
  int cursorOffset = 0,
}) {
  final start = trigger.rangeStart;
  final needsSpace =
      base.isNotEmpty && start > 0 && !RegExp(r'\s').hasMatch(text[start - 1]);
  final replacement = needsSpace ? ' $base' : base;
  var end = trigger.rangeEnd;
  if (replacement.endsWith(' ') && end < text.length && text[end] == ' ') {
    end += 1;
  }
  final result = replaceTextRange(text, start, end, replacement);
  return (text: result.text, cursor: result.cursor + cursorOffset);
}

/// `@path`, quoted when the path has whitespace.
String formatComposerMentionToken(String path) {
  final bare = path.startsWith('@') ? path.substring(1) : path;
  return RegExp(r'\s').hasMatch(bare) ? '@"$bare"' : '@$bare';
}

String skillMentionPrefix(String provider) =>
    provider == 'pi' ? '/skill:' : '/';
