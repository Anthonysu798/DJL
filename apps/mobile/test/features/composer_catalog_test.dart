import 'package:djl_mobile/features/desktop/domain/composer_catalog.dart';
import 'package:flutter_test/flutter_test.dart';

Map<String, dynamic> base([Map<String, dynamic> extra = const {}]) => {
  'provider': 'claudeAgent',
  'cwd': '/repo',
  'skillsSource': 'catalog',
  'disabledSkillNames': <String>[],
  'skills': <Object>[],
  'commands': <Object>[],
  'plugins': <Object>[],
  'servers': <Object>[],
  'agents': <Object>[],
  'errors': <Object>[],
  ...extra,
};

void main() {
  test('catalog decodes every group and skips malformed rows', () {
    final catalog = ComposerCatalog.fromJson(
      base({
        'skills': [
          {
            'name': 'deploy',
            'path': '/s/deploy',
            'enabled': true,
            'scope': 'claude',
            'displayName': 'Deploy',
          },
          {'name': 'broken'},
        ],
        'commands': [
          {'name': 'review', 'description': 'Review'},
        ],
        'plugins': [
          {
            'id': 'linear',
            'name': 'Linear',
            'mention': {'name': 'Linear', 'path': 'plugin://Linear@openai'},
          },
          {
            'id': 'mcp:x',
            'name': 'x',
            'mcpOf': 'Linear',
            'mention': {
              'name': 'mcp:x (Linear@openai)',
              'path': 'plugin://djl-mcp/a/x',
            },
          },
        ],
        'servers': [
          {
            'id': 's1',
            'name': 'box',
            'host': 'h',
            'port': 22,
            'username': 'u',
            'tags': ['a'],
            'permissionTier': 'read',
            'mention': {'name': 'box', 'path': 'ssh://s1'},
          },
          {'name': 'no id'},
        ],
        'agents': [
          {'name': 'review', 'displayName': 'Reviewer'},
        ],
        'errors': [
          {'source': 'mcp', 'message': 'x'},
        ],
      }),
    );
    expect(catalog.skills.map((s) => s.name), ['deploy']);
    expect(catalog.skills.single.displayName, 'Deploy');
    expect(catalog.commands.single.name, 'review');
    expect(catalog.plugins.map((p) => p.isMcp), [false, true]);
    expect(catalog.servers.single.mention.path, 'ssh://s1');
    expect(catalog.agents.single.displayName, 'Reviewer');
    expect(catalog.errors.single.source, 'mcp');
  });

  test(
    "visible skills drop disabled names and prefer the provider's own copy",
    () {
      final catalog = ComposerCatalog.fromJson(
        base({
          'disabledSkillNames': ['Old'],
          'skills': [
            {
              'name': 'deploy',
              'path': '/c/deploy',
              'enabled': true,
              'scope': 'codex',
            },
            {
              'name': 'Deploy',
              'path': '/a/deploy',
              'enabled': true,
              'scope': 'claude',
            },
            {
              'name': 'old',
              'path': '/a/old',
              'enabled': true,
              'scope': 'claude',
            },
          ],
        }),
      );
      expect(catalog.visibleSkills().map((s) => s.path), ['/a/deploy']);
    },
  );

  test('provider-sourced skills are not deduped', () {
    final catalog = ComposerCatalog.fromJson(
      base({
        'skillsSource': 'provider',
        'skills': [
          {'name': 'deploy', 'path': '/c/deploy', 'enabled': true},
          {'name': 'deploy', 'path': '/a/deploy', 'enabled': true},
        ],
      }),
    );
    expect(catalog.visibleSkills(), hasLength(2));
  });
}
