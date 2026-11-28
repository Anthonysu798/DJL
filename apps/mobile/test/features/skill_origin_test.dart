import 'package:djl_mobile/features/desktop/domain/skill_origin.dart';
import 'package:flutter_test/flutter_test.dart';

typedef S = ({String name, String scope, String path, String? plugin});

void main() {
  test(
    "puts the provider's own skills first, then built-in, Claude, Codex and shared",
    () {
      const skills = <S>[
        (
          name: 'share',
          scope: 'agents',
          path: '/h/.agents/skills/share/SKILL.md',
          plugin: null,
        ),
        (
          name: 'social-publish',
          scope: 'built-in',
          path: 'builtin://djl/social/publish',
          plugin: null,
        ),
        (
          name: 'check-code',
          scope: 'codex',
          path: '/h/.codex/skills/check-code/SKILL.md',
          plugin: null,
        ),
        (
          name: 'superpowers:brainstorming',
          scope: 'claude',
          path: '/p/skills/brainstorming/SKILL.md',
          plugin: 'superpowers',
        ),
        (
          name: 'frontend',
          scope: 'claude',
          path: '/h/.claude/skills/frontend/SKILL.md',
          plugin: null,
        ),
      ];
      SkillGroupKey group(S s) => skillGroupKey(
        resolveSkillOrigin(scope: s.scope, path: s.path, plugin: s.plugin),
        'claudeAgent',
      );
      final ordered = orderSkillsByGroup(skills.toList(), group);
      final grouped = <SkillGroupKey, List<String>>{};
      for (final s in ordered) {
        (grouped[group(s)] ??= []).add(s.name);
      }
      expect(grouped.entries.map((e) => [e.key, e.value]), [
        [
          SkillGroupKey.suggested,
          ['superpowers:brainstorming', 'frontend'],
        ],
        [
          SkillGroupKey.builtin,
          ['social-publish'],
        ],
        [
          SkillGroupKey.codex,
          ['check-code'],
        ],
        [
          SkillGroupKey.shared,
          ['share'],
        ],
      ]);
    },
  );

  test(
    'treats project .claude skills as Claude and Doubao chats as Claude Code',
    () {
      final origin = resolveSkillOrigin(
        scope: 'project',
        path: '/repo/.claude/skills/lint/SKILL.md',
      );
      expect(origin.kind, SkillOriginKind.claude);
      expect(origin.provider, 'claudeAgent');
      expect(origin.project, isTrue);
      expect(skillGroupKey(origin, 'doubao'), SkillGroupKey.suggested);
      expect(skillGroupKey(origin, 'codex'), SkillGroupKey.claude);
    },
  );

  test('unknown scopes map to their provider', () {
    final origin = resolveSkillOrigin(scope: 'cursor', path: '/x');
    expect(origin.kind, SkillOriginKind.other);
    expect(origin.provider, 'cursor');
    expect(isSkillNativeTo(origin, 'cursor'), isTrue);
    expect(isSkillNativeTo(origin, 'codex'), isFalse);
  });
}
