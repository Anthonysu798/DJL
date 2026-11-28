import 'package:djl_mobile/features/desktop/domain/composer_catalog.dart';
import 'package:djl_mobile/features/desktop/domain/composer_menu.dart';
import 'package:djl_mobile/features/desktop/domain/composer_trigger.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_composer.dart';
import 'package:flutter_test/flutter_test.dart';

ComposerTrigger trigger(String text) =>
    detectComposerTrigger(text, text.length)!;

const models = [
  {
    'id': 'codex::gpt-5',
    'model': 'gpt-5',
    'displayName': 'GPT-5',
    'djlProvider': 'codex',
    'providerDisplayName': 'Codex',
  },
  {
    'id': 'codex::gpt-4',
    'model': 'gpt-4',
    'displayName': 'GPT-4',
    'djlProvider': 'codex',
    'providerDisplayName': 'Codex',
  },
  {
    'id': 'claude::opus',
    'model': 'claude-opus-5-5',
    'displayName': 'Opus 5.5',
    'djlProvider': 'claudeAgent',
    'providerDisplayName': 'Claude',
  },
];

ComposerMenuEnvironment env({
  String provider = 'claudeAgent',
  String? locked,
  bool plan = true,
  bool fast = true,
  bool fork = true,
  bool idle = true,
}) => ComposerMenuEnvironment(
  provider: provider,
  lockedProvider: locked,
  models: models,
  supportsPlan: plan,
  supportsFastMode: fast,
  canFork: fork,
  idle: idle,
);

final catalog = ComposerCatalog.fromJson({
  'provider': 'claudeAgent',
  'cwd': '/repo',
  'skillsSource': 'catalog',
  'skills': [
    {
      'name': 'deploy',
      'path': '/h/.claude/skills/deploy/SKILL.md',
      'enabled': true,
      'scope': 'claude',
    },
  ],
  'commands': [
    {'name': 'review', 'description': 'Review'},
    {'name': 'automation'},
    {'name': 'export'},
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
      'id': 'srv-1',
      'name': 'box',
      'host': 'h',
      'mention': {'name': 'box', 'path': 'ssh://srv-1'},
    },
  ],
  'agents': [
    {'name': 'reviewer', 'displayName': 'Reviewer'},
  ],
});

List<ComposerGroupId> groupIds(
  List<ComposerMenuItem> items,
  ComposerTriggerKind kind,
) => groupComposerMenuItems(items, kind).map((g) => g.id).toList();

void main() {
  test(
    'groups mention suggestions as agents, plugins, mcp, servers, files, then subagents',
    () {
      final items = composerMenuItems(
        trigger: trigger('@'),
        catalog: catalog,
        files: const [
          {'path': 'lib/a.dart', 'kind': 'file'},
        ],
        env: env(),
      );
      expect(groupIds(items, ComposerTriggerKind.mention), [
        ComposerGroupId.agents,
        ComposerGroupId.plugins,
        ComposerGroupId.mcp,
        ComposerGroupId.servers,
        ComposerGroupId.files,
        ComposerGroupId.subagents,
      ]);
    },
  );

  test('groups MCP references separately from plugins', () {
    final items = composerMenuItems(
      trigger: trigger('@li'),
      catalog: catalog,
      files: const [],
      env: env(),
    );
    final groups = groupComposerMenuItems(items, ComposerTriggerKind.mention);
    expect(
      groups
          .firstWhere((g) => g.id == ComposerGroupId.plugins)
          .items
          .map((i) => i.id),
      ['plugin:linear'],
    );
  });

  test(
    'slash menu lists phone commands, then provider commands, then skills',
    () {
      final items = composerMenuItems(
        trigger: trigger('/'),
        catalog: catalog,
        files: const [],
        env: env(plan: false),
      );
      final ids = items.map((i) => i.id).toList();
      expect(ids, isNot(contains('slash:plan')));
      expect(ids, isNot(contains('slash:default')));
      expect(ids, contains('slash:clear'));
      expect(ids, contains('provider-command:claudeAgent:review'));
      expect(ids, isNot(contains('provider-command:claudeAgent:automation')));
      expect(ids, contains('provider-command:claudeAgent:export'));
      expect(
        ids.indexOf('slash:clear'),
        lessThan(ids.indexOf('provider-command:claudeAgent:review')),
      );
      expect(ids.last, startsWith('skill:'));
      final codex = composerMenuItems(
        trigger: trigger('/'),
        catalog: catalog,
        files: const [],
        env: env(provider: 'codex'),
      ).map((i) => i.id);
      expect(codex, isNot(contains('provider-command:codex:review')));
      expect(
        groupIds(
          composerMenuItems(
            trigger: trigger('/'),
            catalog: catalog,
            files: const [],
            env: env(),
          ),
          ComposerTriggerKind.slashCommand,
        ).first,
        ComposerGroupId.commands,
      );
    },
  );

  test(
    'handoff rows to another provider are hidden once the chat has started',
    () {
      List<String> handoffs(String? locked) => composerMenuItems(
        trigger: trigger('@'),
        catalog: catalog,
        files: const [],
        env: env(locked: locked),
      ).whereType<ComposerHandoffItem>().map((i) => i.provider).toList();
      expect(handoffs('codex'), ['codex']);
      expect(handoffs(null), ['codex', 'claudeAgent']);
    },
  );

  test('a single skill group has no header', () {
    final items = composerMenuItems(
      trigger: trigger(r'$'),
      catalog: catalog,
      files: const [],
      env: env(),
    );
    final groups = groupComposerMenuItems(items, ComposerTriggerKind.skill);
    expect(groups.single.id, ComposerGroupId.suggested);
    expect(groups.single.showHeader, isFalse);
  });

  test('/model lists models', () {
    final items = composerMenuItems(
      trigger: trigger('/model op'),
      catalog: catalog,
      files: const [],
      env: env(),
    );
    expect(items.whereType<ComposerModelItem>().first.modelId, 'claude::opus');
  });

  group('insertion matches the desktop', () {
    test('path', () {
      final i = composerInsertion(
        const ComposerPathItem(
          path: 'my docs/a.md',
          isFolder: false,
          parent: 'my docs',
        ),
        provider: 'codex',
      );
      expect(i.base, '@"my docs/a.md" ');
      expect(i.context!.kind, DesktopContextKind.file);
      expect(i.context!.id, 'my docs/a.md');
      expect(i.context!.name, 'a.md');
    });
    test('skill, and Pi skill', () {
      const skill = ComposerSkillItem(
        ComposerSkill(name: 'deploy', path: '/s/deploy'),
        ComposerGroupId.suggested,
      );
      final codex = composerInsertion(skill, provider: 'codex');
      expect(codex.base, '/deploy ');
      expect(codex.context!.path, '/s/deploy');
      final pi = composerInsertion(skill, provider: 'pi');
      expect(pi.base, '/skill:deploy ');
      expect(pi.context!.skillPrefix, '/skill:');
    });
    test('plugin and server', () {
      final plugin = composerInsertion(
        ComposerPluginItem(catalog.plugins.first),
        provider: 'codex',
      );
      expect(plugin.base, '@Linear ');
      expect(plugin.context!.kind, DesktopContextKind.plugin);
      expect(plugin.context!.path, 'plugin://Linear@openai');
      final server = composerInsertion(
        ComposerServerItem(catalog.servers.first),
        provider: 'codex',
      );
      expect(server.base, '@box ');
      expect(server.context!.path, 'ssh://srv-1');
    });
    test('commands, models, handoffs and agents', () {
      expect(
        composerInsertion(
          const ComposerNativeCommandItem('review', null),
          provider: 'x',
        ).base,
        '/review ',
      );
      expect(
        composerInsertion(
          const ComposerCommandItem(PhoneSlashCommand.model),
          provider: 'x',
        ).base,
        '/model ',
      );
      final fast = composerInsertion(
        const ComposerCommandItem(PhoneSlashCommand.fast),
        provider: 'x',
      );
      expect(fast.base, '');
      expect(fast.command, PhoneSlashCommand.fast);
      final model = composerInsertion(
        const ComposerModelItem(
          modelId: 'codex::gpt-5',
          name: 'GPT-5',
          provider: 'codex',
          providerLabel: 'Codex',
        ),
        provider: 'x',
      );
      expect(model.modelId, 'codex::gpt-5');
      expect(model.base, '');
      final agent = composerInsertion(
        const ComposerAgentItem(
          alias: 'reviewer',
          displayName: 'Reviewer',
          description: null,
        ),
        provider: 'x',
      );
      expect(agent.base, '@reviewer()');
      expect(agent.cursorOffset, -1);
    });
  });
}
