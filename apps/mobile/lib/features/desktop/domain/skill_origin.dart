// Port of apps/web/src/lib/skillOrigin.ts: where a composer skill comes from
// and how the `$` picker groups and orders it.

enum SkillOriginKind { builtin, claude, codex, shared, djl, other }

/// Declaration order is the display order.
enum SkillGroupKey { suggested, builtin, claude, codex, shared, other }

class SkillOrigin {
  const SkillOrigin({
    required this.kind,
    this.provider,
    this.plugin,
    this.project = false,
  });

  final SkillOriginKind kind;

  /// The provider whose logo marks the skill; null for DJL and shared skills.
  final String? provider;
  final String? plugin;

  /// Found in a project folder rather than the user's home.
  final bool project;
}

const _scopeProvider = {
  'cursor': 'cursor',
  'gemini': 'gemini',
  'grok': 'grok',
  'droid': 'droid',
  'factory': 'droid',
  'kilo': 'kilo',
  'opencode': 'opencode',
  'pi': 'pi',
};

bool _hasSegment(String path, String segment) =>
    path.split(RegExp(r'[\\/]+')).contains(segment);

SkillOrigin resolveSkillOrigin({
  String? scope,
  required String path,
  String? plugin,
}) {
  switch (scope) {
    case 'built-in':
      return SkillOrigin(kind: SkillOriginKind.builtin, plugin: plugin);
    case 'claude':
      return SkillOrigin(
        kind: SkillOriginKind.claude,
        provider: 'claudeAgent',
        plugin: plugin,
      );
    case 'codex':
      return SkillOrigin(
        kind: SkillOriginKind.codex,
        provider: 'codex',
        plugin: plugin,
      );
    case 'agents':
      return SkillOrigin(kind: SkillOriginKind.shared, plugin: plugin);
    case 'djl':
      return SkillOrigin(kind: SkillOriginKind.djl, plugin: plugin);
    case 'project':
      if (_hasSegment(path, '.claude')) {
        return SkillOrigin(
          kind: SkillOriginKind.claude,
          provider: 'claudeAgent',
          plugin: plugin,
          project: true,
        );
      }
      if (_hasSegment(path, '.codex')) {
        return SkillOrigin(
          kind: SkillOriginKind.codex,
          provider: 'codex',
          plugin: plugin,
          project: true,
        );
      }
      return SkillOrigin(
        kind: SkillOriginKind.shared,
        plugin: plugin,
        project: true,
      );
    default:
      return SkillOrigin(
        kind: SkillOriginKind.other,
        provider: _scopeProvider[scope ?? ''],
        plugin: plugin,
      );
  }
}

/// Whether [provider] loads this skill from its own folders.
bool isSkillNativeTo(SkillOrigin origin, String provider) =>
    switch (origin.kind) {
      // Doubao and DeepSeek run on the Claude Code harness.
      SkillOriginKind.claude =>
        provider == 'claudeAgent' ||
            provider == 'doubao' ||
            provider == 'deepseek',
      SkillOriginKind.codex => provider == 'codex',
      SkillOriginKind.shared => provider == 'codex' || provider == 'muse',
      SkillOriginKind.other =>
        origin.provider != null && origin.provider == provider,
      _ => false,
    };

SkillGroupKey skillGroupKey(SkillOrigin origin, String provider) {
  if (isSkillNativeTo(origin, provider)) return SkillGroupKey.suggested;
  return switch (origin.kind) {
    SkillOriginKind.builtin => SkillGroupKey.builtin,
    SkillOriginKind.claude => SkillGroupKey.claude,
    SkillOriginKind.codex => SkillGroupKey.codex,
    SkillOriginKind.shared || SkillOriginKind.djl => SkillGroupKey.shared,
    SkillOriginKind.other => SkillGroupKey.other,
  };
}

/// Stable reorder by group; within a group the incoming order is kept.
List<T> orderSkillsByGroup<T>(
  List<T> items,
  SkillGroupKey Function(T) groupOf,
) {
  final indexed = [for (var i = 0; i < items.length; i++) (items[i], i)];
  indexed.sort((a, b) {
    final byGroup = groupOf(a.$1).index - groupOf(b.$1).index;
    return byGroup != 0 ? byGroup : a.$2 - b.$2;
  });
  return [for (final entry in indexed) entry.$1];
}
