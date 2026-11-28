// What the `$`, `@` and `/` pop-up lists and what a pick inserts. Ports
// useComposerCommandMenuItems.ts, groupCommandItems and onSelectComposerItem.
import 'composer_catalog.dart';
import 'composer_discovery.dart';
import 'composer_trigger.dart';
import 'desktop_composer.dart';
import 'skill_origin.dart';

/// DJL commands the phone can carry out itself.
enum PhoneSlashCommand {
  clear('clear'),
  model('model'),
  plan('plan'),
  defaultMode('default'),
  fast('fast'),
  fork('fork');

  const PhoneSlashCommand(this.slash);
  final String slash;
}

class ComposerMenuEnvironment {
  const ComposerMenuEnvironment({
    required this.provider,
    required this.models,
    this.lockedProvider,
    this.supportsPlan = false,
    this.supportsFastMode = false,
    this.canFork = false,
    this.idle = true,
  });

  /// The selected model's provider (else the chat's).
  final String provider;

  /// The chat's provider once it has messages; handoffs elsewhere are hidden.
  final String? lockedProvider;
  final List<Map<String, dynamic>> models;
  final bool supportsPlan, supportsFastMode, canFork, idle;
}

sealed class ComposerMenuItem {
  const ComposerMenuItem();
  String get id;
  String get label;
  String? get description;
}

class ComposerSkillItem extends ComposerMenuItem {
  const ComposerSkillItem(this.skill, this.group);
  final ComposerSkill skill;
  final ComposerGroupId group;
  @override
  String get id => 'skill:${skill.path}';
  @override
  String get label => skill.name;
  @override
  String? get description =>
      skill.shortDescription ?? skill.description ?? skill.displayName;
}

class ComposerPluginItem extends ComposerMenuItem {
  const ComposerPluginItem(this.plugin);
  final ComposerPlugin plugin;
  @override
  String get id => 'plugin:${plugin.id}';
  @override
  String get label =>
      plugin.isMcp ? plugin.name : plugin.displayName ?? plugin.name;
  @override
  String? get description => plugin.shortDescription;
}

class ComposerServerItem extends ComposerMenuItem {
  const ComposerServerItem(this.server);
  final ComposerServer server;
  @override
  String get id => 'server:${server.id}';
  @override
  String get label => server.name;
  @override
  String? get description => server.host.isEmpty
      ? null
      : server.username.isEmpty
      ? server.host
      : '${server.username}@${server.host}';
}

class ComposerPathItem extends ComposerMenuItem {
  const ComposerPathItem({
    required this.path,
    required this.isFolder,
    required this.parent,
  });
  final String path;
  final bool isFolder;
  final String parent;
  @override
  String get id => 'path:${isFolder ? 'directory' : 'file'}:$path';
  @override
  String get label =>
      path.split('/').where((p) => p.isNotEmpty).lastOrNull ?? path;
  @override
  String? get description => null;
}

class ComposerHandoffItem extends ComposerMenuItem {
  const ComposerHandoffItem({
    required this.modelId,
    required this.provider,
    required this.providerLabel,
    required this.modelName,
  });
  final String modelId, provider, providerLabel, modelName;
  @override
  String get id => 'handoff-model:$provider:$modelId';
  @override
  String get label => '@$providerLabel';
  @override
  String? get description => modelName;
}

class ComposerAgentItem extends ComposerMenuItem {
  const ComposerAgentItem({
    required this.alias,
    required this.displayName,
    required this.description,
  });
  final String alias, displayName;
  @override
  final String? description;
  @override
  String get id => 'agent:$alias';
  @override
  String get label => '@$alias';
}

class ComposerCommandItem extends ComposerMenuItem {
  const ComposerCommandItem(this.command);
  final PhoneSlashCommand command;
  @override
  String get id => 'slash:${command.slash}';
  @override
  String get label => '/${command.slash}';
  @override
  String? get description => null;
}

class ComposerNativeCommandItem extends ComposerMenuItem {
  const ComposerNativeCommandItem(
    this.name,
    this.description, [
    this.provider = '',
  ]);
  final String name, provider;
  @override
  final String? description;
  @override
  String get id => 'provider-command:$provider:$name';
  @override
  String get label => '/$name';
}

class ComposerModelItem extends ComposerMenuItem {
  const ComposerModelItem({
    required this.modelId,
    required this.name,
    required this.provider,
    required this.providerLabel,
  });
  final String modelId, name, provider, providerLabel;
  @override
  String get id => 'model:$provider:$modelId';
  @override
  String get label => name;
  @override
  String? get description => providerLabel;
}

enum ComposerGroupId {
  agents,
  plugins,
  mcp,
  servers,
  files,
  subagents,
  commands,
  models,
  suggested,
  builtin,
  claude,
  codex,
  shared,
  otherSkills,
}

class ComposerMenuGroup {
  const ComposerMenuGroup(this.id, this.items, {this.showHeader = true});
  final ComposerGroupId id;
  final bool showHeader;
  final List<ComposerMenuItem> items;
}

typedef ComposerInsertion = ({
  String base,
  int cursorOffset,
  DesktopComposerContext? context,
  String? modelId,
  PhoneSlashCommand? command,
});

String? _text(Object? value) =>
    value is String && value.trim().isNotEmpty ? value : null;

ComposerGroupId _skillGroup(ComposerSkill skill, String provider) =>
    switch (skillGroupKey(
      resolveSkillOrigin(
        scope: skill.scope,
        path: skill.path,
        plugin: skill.plugin,
      ),
      provider,
    )) {
      SkillGroupKey.suggested => ComposerGroupId.suggested,
      SkillGroupKey.builtin => ComposerGroupId.builtin,
      SkillGroupKey.claude => ComposerGroupId.claude,
      SkillGroupKey.codex => ComposerGroupId.codex,
      SkillGroupKey.shared => ComposerGroupId.shared,
      SkillGroupKey.other => ComposerGroupId.otherSkills,
    };

List<ComposerSkillItem> _skills(
  ComposerCatalog? catalog,
  String query,
  String provider, {
  required bool enabledOnly,
}) {
  final skills = (catalog?.visibleSkills() ?? const <ComposerSkill>[])
      .where((s) => !enabledOnly || s.enabled)
      .toList();
  final ranked = rankDiscoveryItems(
    skills,
    query,
    (s) => [
      (value: s.name, weight: 0),
      (value: s.displayName, weight: 0),
      (value: s.shortDescription, weight: 200),
      (value: s.description, weight: 200),
      (value: s.path, weight: 400),
    ],
  );
  final items = [
    for (final s in ranked) ComposerSkillItem(s, _skillGroup(s, provider)),
  ];
  return orderSkillsByGroup(
    items,
    (i) => switch (i.group) {
      ComposerGroupId.suggested => SkillGroupKey.suggested,
      ComposerGroupId.builtin => SkillGroupKey.builtin,
      ComposerGroupId.claude => SkillGroupKey.claude,
      ComposerGroupId.codex => SkillGroupKey.codex,
      ComposerGroupId.shared => SkillGroupKey.shared,
      _ => SkillGroupKey.other,
    },
  );
}

List<Map<String, dynamic>> _rankedModels(
  ComposerMenuEnvironment env,
  String query,
) => rankDiscoveryItems(
  env.models,
  query,
  (m) => [
    (value: _text(m['displayName']), weight: 0),
    (value: _text(m['model']), weight: 0),
    (value: _text(m['providerDisplayName']), weight: 200),
  ],
);

List<ComposerMenuItem> composerMenuItems({
  required ComposerTrigger trigger,
  required ComposerCatalog? catalog,
  required List<Map<String, dynamic>> files,
  required ComposerMenuEnvironment env,
}) {
  final query = trigger.query;
  switch (trigger.kind) {
    case ComposerTriggerKind.skill:
      return _skills(catalog, query, env.provider, enabledOnly: true);
    case ComposerTriggerKind.slashModel:
      return [
        for (final m in _rankedModels(env, query))
          if (_text(m['id']) case final id?)
            ComposerModelItem(
              modelId: id,
              name: _text(m['displayName']) ?? _text(m['model']) ?? id,
              provider: _text(m['djlProvider']) ?? '',
              providerLabel: _text(m['providerDisplayName']) ?? '',
            ),
      ];
    case ComposerTriggerKind.slashCommand:
      final phone = <ComposerCommandItem>[
        for (final command in PhoneSlashCommand.values)
          if (switch (command) {
            PhoneSlashCommand.plan ||
            PhoneSlashCommand.defaultMode => env.supportsPlan && env.idle,
            PhoneSlashCommand.fast => env.supportsFastMode && env.idle,
            PhoneSlashCommand.fork => env.canFork,
            _ => true,
          })
            ComposerCommandItem(command),
      ];
      final hidden = {'automation', if (env.provider == 'codex') 'review'};
      final phoneNames = {for (final c in PhoneSlashCommand.values) c.slash};
      final native = rankDiscoveryItems(
        [
          for (final c in catalog?.commands ?? const <ComposerNativeCommand>[])
            if (!hidden.contains(c.name) && !phoneNames.contains(c.name)) c,
        ],
        query,
        (c) => [
          (value: c.name, weight: 0),
          (value: c.description, weight: 200),
        ],
      );
      return [
        ...rankDiscoveryItems<ComposerCommandItem>(
          phone,
          query,
          (c) => [(value: c.command.slash, weight: 0)],
        ),
        for (final c in native)
          ComposerNativeCommandItem(c.name, c.description, env.provider),
        ..._skills(catalog, query, env.provider, enabledOnly: false),
      ];
    case ComposerTriggerKind.mention:
      final handoffModels = query.isEmpty
          ? () {
              final seen = <String>{};
              return [
                for (final m in env.models)
                  if (seen.add(_text(m['djlProvider']) ?? '')) m,
              ];
            }()
          : _rankedModels(env, query);
      final handoffs = [
        for (final m in handoffModels)
          if (_text(m['id']) case final id?)
            if (env.lockedProvider == null ||
                m['djlProvider'] == env.lockedProvider)
              ComposerHandoffItem(
                modelId: id,
                provider: _text(m['djlProvider']) ?? '',
                providerLabel: _text(m['providerDisplayName']) ?? '',
                modelName: _text(m['displayName']) ?? _text(m['model']) ?? id,
              ),
      ];
      final plugins = rankDiscoveryItems(
        catalog?.plugins ?? const <ComposerPlugin>[],
        query,
        (p) => [
          (value: p.name, weight: 0),
          (value: p.displayName, weight: 0),
          (value: p.shortDescription, weight: 200),
        ],
      );
      final servers = rankDiscoveryItems(
        catalog?.servers ?? const <ComposerServer>[],
        query,
        (s) => [
          (value: s.name, weight: 0),
          (value: s.host, weight: 200),
          for (final tag in s.tags) (value: tag, weight: 300),
        ],
      );
      final agents = rankDiscoveryItems(
        catalog?.agents ?? const <ComposerAgent>[],
        query,
        (a) => [(value: a.name, weight: 0), (value: a.displayName, weight: 0)],
      );
      return [
        ...handoffs,
        for (final p in plugins) ComposerPluginItem(p),
        for (final s in servers) ComposerServerItem(s),
        for (final f in files)
          if (_text(f['path']) case final path?)
            ComposerPathItem(
              path: path,
              isFolder: f['kind'] == 'directory',
              parent: path.contains('/')
                  ? path.substring(0, path.lastIndexOf('/'))
                  : '',
            ),
        for (final a in agents)
          ComposerAgentItem(
            alias: a.name,
            displayName: a.displayName,
            description: a.description,
          ),
      ];
  }
}

ComposerGroupId _groupOf(ComposerMenuItem item) => switch (item) {
  ComposerHandoffItem() => ComposerGroupId.agents,
  ComposerPluginItem(:final plugin) =>
    plugin.isMcp ? ComposerGroupId.mcp : ComposerGroupId.plugins,
  ComposerServerItem() => ComposerGroupId.servers,
  ComposerPathItem() => ComposerGroupId.files,
  ComposerAgentItem() => ComposerGroupId.subagents,
  ComposerCommandItem() ||
  ComposerNativeCommandItem() => ComposerGroupId.commands,
  ComposerModelItem() => ComposerGroupId.models,
  ComposerSkillItem(:final group) => group,
};

const _mentionOrder = [
  ComposerGroupId.agents,
  ComposerGroupId.plugins,
  ComposerGroupId.mcp,
  ComposerGroupId.servers,
  ComposerGroupId.files,
  ComposerGroupId.subagents,
];

List<ComposerMenuGroup> groupComposerMenuItems(
  List<ComposerMenuItem> items,
  ComposerTriggerKind kind,
) {
  if (kind == ComposerTriggerKind.mention) {
    return [
      for (final id in _mentionOrder)
        if (items.where((i) => _groupOf(i) == id).toList() case final group
            when group.isNotEmpty)
          ComposerMenuGroup(id, group),
    ];
  }
  // Consecutive runs, in the order the items already have.
  final groups = <ComposerMenuGroup>[];
  for (final item in items) {
    final id = _groupOf(item);
    if (groups.isNotEmpty && groups.last.id == id) {
      groups.last.items.add(item);
    } else {
      groups.add(ComposerMenuGroup(id, [item]));
    }
  }
  if (kind == ComposerTriggerKind.skill && groups.length == 1) {
    return [
      ComposerMenuGroup(
        groups.single.id,
        groups.single.items,
        showHeader: false,
      ),
    ];
  }
  return groups;
}

ComposerInsertion composerInsertion(
  ComposerMenuItem item, {
  required String provider,
}) {
  ComposerInsertion plain(String base) => (
    base: base,
    cursorOffset: 0,
    context: null,
    modelId: null,
    command: null,
  );
  switch (item) {
    case ComposerPathItem(:final path):
      return (
        base: '${formatComposerMentionToken(path)} ',
        cursorOffset: 0,
        context: DesktopComposerContext(
          kind: DesktopContextKind.file,
          id: path,
          name: item.label,
          path: path,
        ),
        modelId: null,
        command: null,
      );
    case ComposerSkillItem(:final skill):
      final prefix = skillMentionPrefix(provider);
      return (
        base: '$prefix${skill.name} ',
        cursorOffset: 0,
        context: DesktopComposerContext(
          kind: DesktopContextKind.skill,
          id: skill.name,
          name: skill.name,
          path: skill.path,
          skillPrefix: prefix,
        ),
        modelId: null,
        command: null,
      );
    case ComposerPluginItem(plugin: ComposerPlugin(:final mention)) ||
        ComposerServerItem(server: ComposerServer(:final mention)):
      return (
        base: '${formatComposerMentionToken(mention.name)} ',
        cursorOffset: 0,
        context: DesktopComposerContext(
          kind: DesktopContextKind.plugin,
          id: mention.path,
          name: mention.name,
          path: mention.path,
        ),
        modelId: null,
        command: null,
      );
    case ComposerNativeCommandItem(:final name):
      return plain('/$name ');
    case ComposerCommandItem(:final command):
      return command == PhoneSlashCommand.model
          ? plain('/model ')
          : (
              base: '',
              cursorOffset: 0,
              context: null,
              modelId: null,
              command: command,
            );
    case ComposerHandoffItem(:final modelId) ||
        ComposerModelItem(:final modelId):
      return (
        base: '',
        cursorOffset: 0,
        context: null,
        modelId: modelId,
        command: null,
      );
    case ComposerAgentItem(:final alias):
      return (
        base: '@$alias()',
        cursorOffset: -1,
        context: null,
        modelId: null,
        command: null,
      );
  }
}
