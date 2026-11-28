import '../../pairing/data/pairing_repository.dart';
import '../domain/desktop_model_order.dart';

String desktopModelName(String identifier, {String? fallback}) {
  final name = identifier.trim();
  const titles = {
    'gpt-5.5': 'GPT-5.5',
    'gpt-5.4': 'GPT-5.4',
    'gpt-5.4-mini': 'GPT-5.4-Mini',
    'gpt-5.3-codex': 'GPT-5.3-Codex',
    'gpt-5.2-codex': 'GPT-5.2-Codex',
    'gpt-5.1-codex-max': 'GPT-5.1-Codex-Max',
    'gpt-5.2': 'GPT-5.2',
    'gpt-5.1-codex-mini': 'GPT-5.1-Codex-Mini',
  };
  if (titles[name.toLowerCase()] case final title?) return title;
  if (fallback?.trim().isNotEmpty == true) return fallback!.trim();
  return name.toLowerCase().startsWith('gpt-')
      ? 'GPT-${name.substring(4)}'
      : name;
}

String desktopModelTitle(RemoteJson model) {
  final display = (model['displayName'] ?? model['display_name']) as String?;
  // Claude's "Default (recommended)" carries the id of the model it runs,
  // such as `claude-opus-5-5`; name it after that model.
  if (display != null && display.trim().toLowerCase().startsWith('default')) {
    if (_claudeModel.firstMatch(desktopModelSortName(model).toLowerCase())
        case final m?) {
      final family = '${m[1]![0].toUpperCase()}${m[1]!.substring(1)}';
      return m[3] == null ? '$family ${m[2]}' : '$family ${m[2]}.${m[3]}';
    }
  }
  return desktopModelName(
    '${model['model'] ?? model['id'] ?? ''}',
    fallback: display,
  );
}

final _claudeModel = RegExp(
  r'^claude-(mythos|fable|opus|sonnet|haiku)-(\d+)(?:-(\d{1,2}))?(?![\d])',
);

String? desktopModelProvider(RemoteJson model) {
  final value =
      (model['providerDisplayName'] ?? model['provider_display_name'])
          as String?;
  return value?.trim().isNotEmpty == true ? value!.trim() : null;
}

List<RemoteJson> orderedDesktopModels(List<RemoteJson> models) {
  const preferred = [
    'gpt-5.5',
    'gpt-5.4',
    'gpt-5.3-codex',
    'gpt-5.2-codex',
    'gpt-5.1-codex-max',
    'gpt-5.2',
    'gpt-5.1-codex-mini',
  ];
  int rank(RemoteJson model) {
    final index = preferred.indexOf(
      '${model['model'] ?? model['id']}'.toLowerCase(),
    );
    return index < 0 ? preferred.length : index;
  }

  return List<RemoteJson>.of(models)..sort((a, b) {
    final order = rank(a).compareTo(rank(b));
    return order == 0
        ? desktopModelTitle(b).compareTo(desktopModelTitle(a))
        : order;
  });
}
