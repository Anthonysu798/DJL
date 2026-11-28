// What the computer's `djl/composer/catalog` returns for the `$`, `@` and `/`
// pop-up. One malformed row is skipped; it never fails the whole catalog.
import 'skill_origin.dart';

Map<String, dynamic>? _record(Object? value) =>
    value is Map ? value.cast<String, dynamic>() : null;

Iterable<Map<String, dynamic>> _records(Object? value) => value is List
    ? value.map(_record).whereType<Map<String, dynamic>>()
    : const [];

String? _text(Object? value) =>
    value is String && value.trim().isNotEmpty ? value : null;

class ComposerMention {
  const ComposerMention(this.name, this.path);
  final String name, path;

  static ComposerMention? fromJson(Object? value) {
    final json = _record(value);
    final name = _text(json?['name']), path = _text(json?['path']);
    return name == null || path == null ? null : ComposerMention(name, path);
  }
}

class ComposerSkill {
  const ComposerSkill({
    required this.name,
    required this.path,
    this.enabled = true,
    this.scope,
    this.plugin,
    this.description,
    this.displayName,
    this.shortDescription,
  });
  final String name, path;
  final bool enabled;
  final String? scope, plugin, description, displayName, shortDescription;
}

class ComposerPlugin {
  const ComposerPlugin({
    required this.id,
    required this.name,
    required this.mention,
    this.displayName,
    this.shortDescription,
    this.mcpOf,
  });
  final String id, name;
  final String? displayName, shortDescription, mcpOf;
  final ComposerMention mention;
  bool get isMcp => mention.path.startsWith('plugin://djl-mcp/');
}

class ComposerServer {
  const ComposerServer({
    required this.id,
    required this.name,
    required this.mention,
    this.host = '',
    this.username = '',
    this.permissionTier = '',
    this.port = 22,
    this.tags = const [],
  });
  final String id, name, host, username, permissionTier;
  final int port;
  final List<String> tags;
  final ComposerMention mention;
}

class ComposerAgent {
  const ComposerAgent({
    required this.name,
    required this.displayName,
    this.description,
  });
  final String name, displayName;
  final String? description;
}

class ComposerNativeCommand {
  const ComposerNativeCommand(this.name, [this.description]);
  final String name;
  final String? description;
}

class ComposerCatalog {
  const ComposerCatalog({
    required this.provider,
    this.cwd,
    this.skillsSource = 'catalog',
    this.skills = const [],
    this.disabledSkillNames = const [],
    this.commands = const [],
    this.plugins = const [],
    this.servers = const [],
    this.agents = const [],
    this.errors = const [],
  });

  factory ComposerCatalog.fromJson(
    Map<String, dynamic> json,
  ) => ComposerCatalog(
    provider: _text(json['provider']) ?? '',
    cwd: _text(json['cwd']),
    skillsSource: json['skillsSource'] == 'provider' ? 'provider' : 'catalog',
    disabledSkillNames: [
      for (final name
          in json['disabledSkillNames'] is List
              ? json['disabledSkillNames'] as List
              : const [])
        ?_text(name),
    ],
    skills: [
      for (final skill in _records(json['skills']))
        if (_text(skill['name']) case final name?)
          if (_text(skill['path']) case final path?)
            ComposerSkill(
              name: name,
              path: path,
              enabled: skill['enabled'] != false,
              scope: _text(skill['scope']),
              plugin: _text(skill['plugin']),
              description: _text(skill['description']),
              displayName: _text(skill['displayName']),
              shortDescription: _text(skill['shortDescription']),
            ),
    ],
    commands: [
      for (final command in _records(json['commands']))
        if (_text(command['name']) case final name?)
          ComposerNativeCommand(name, _text(command['description'])),
    ],
    plugins: [
      for (final plugin in _records(json['plugins']))
        if (ComposerMention.fromJson(plugin['mention']) case final mention?)
          ComposerPlugin(
            id: _text(plugin['id']) ?? mention.path,
            name: _text(plugin['name']) ?? mention.name,
            mention: mention,
            displayName: _text(plugin['displayName']),
            shortDescription: _text(plugin['shortDescription']),
            mcpOf: _text(plugin['mcpOf']),
          ),
    ],
    servers: [
      for (final server in _records(json['servers']))
        if (_text(server['id']) case final id?)
          if (ComposerMention.fromJson(server['mention']) case final mention?)
            ComposerServer(
              id: id,
              name: _text(server['name']) ?? id,
              mention: mention,
              host: _text(server['host']) ?? '',
              username: _text(server['username']) ?? '',
              permissionTier: _text(server['permissionTier']) ?? '',
              port: server['port'] is num
                  ? (server['port'] as num).toInt()
                  : 22,
              tags: [
                for (final tag
                    in server['tags'] is List
                        ? server['tags'] as List
                        : const [])
                  ?_text(tag),
              ],
            ),
    ],
    agents: [
      for (final agent in _records(json['agents']))
        if (_text(agent['name']) case final name?)
          ComposerAgent(
            name: name,
            displayName: _text(agent['displayName']) ?? name,
            description: _text(agent['description']),
          ),
    ],
    errors: [
      for (final error in _records(json['errors']))
        (
          source: _text(error['source']) ?? 'unknown',
          message: _text(error['message']) ?? '',
        ),
    ],
  );

  final String provider;
  final String? cwd;

  /// `provider` when the agent listed its own skills, else `catalog`.
  final String skillsSource;
  final List<ComposerSkill> skills;
  final List<String> disabledSkillNames;
  final List<ComposerNativeCommand> commands;
  final List<ComposerPlugin> plugins;
  final List<ComposerServer> servers;
  final List<ComposerAgent> agents;
  final List<({String source, String message})> errors;

  /// The desktop's `providerSkills` memo: a cross-provider catalog drops
  /// disabled names and keeps one skill per name, the provider's own first.
  List<ComposerSkill> visibleSkills() {
    if (skillsSource == 'provider') return skills;
    final disabled = {
      for (final name in disabledSkillNames) name.toLowerCase(),
    };
    final byName = <String, ComposerSkill>{};
    for (final skill in skills) {
      final key = skill.name.toLowerCase();
      if (disabled.contains(key)) continue;
      final existing = byName[key];
      if (existing == null) {
        byName[key] = skill;
        continue;
      }
      bool native(ComposerSkill s) => isSkillNativeTo(
        resolveSkillOrigin(scope: s.scope, path: s.path, plugin: s.plugin),
        provider,
      );
      if (!native(existing) && native(skill)) byName[key] = skill;
    }
    return byName.values.toList();
  }
}
