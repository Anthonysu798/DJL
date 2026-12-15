part of 'desktop_controller.dart';

/// The computer's servers: where the Device menu can send a chat's work.
extension DesktopServers on DesktopController {
  /// The server new chats run on, or null for the computer itself.
  ComposerServer? get targetServer => _server(targetServerId);

  /// The server a chat was started on, if it is still on the computer.
  ComposerServer? serverForThread(String? threadId) => threadId == null
      ? null
      : _server(threadList.data.runtimes[threadId]?['serverId'] as String?);

  ComposerServer? _server(String? id) => !supportsServers || id == null
      ? null
      : servers.where((server) => server.id == id).firstOrNull;

  void selectTargetServer(String? id) {
    if (targetServerId == id) return;
    targetServerId = id;
    _notify();
  }

  Future<void> loadServers({
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (!supportsServers) {
      servers = const [];
      _notify();
      return;
    }
    final mac = active?.macDeviceId;
    try {
      final result = await transport.request(
        'djl/servers/list',
        {},
        timeout: timeout,
      );
      if (_disposed || active?.macDeviceId != mac) return;
      servers = [
        for (final entry
            in result['data'] is List ? result['data'] as List : const [])
          if (entry is Map && entry['id'] is String && entry['name'] is String)
            ComposerServer(
              id: entry['id'] as String,
              name: entry['name'] as String,
              mention: ComposerMention(
                entry['name'] as String,
                'ssh://${entry['id']}',
              ),
              host: entry['host'] is String ? entry['host'] as String : '',
              username: entry['username'] is String
                  ? entry['username'] as String
                  : '',
              permissionTier: entry['permissionTier'] is String
                  ? entry['permissionTier'] as String
                  : '',
              port: entry['port'] is num ? (entry['port'] as num).toInt() : 22,
              tags: [
                for (final tag
                    in entry['tags'] is List ? entry['tags'] as List : const [])
                  if (tag is String) tag,
              ],
            ),
      ];
    } catch (_) {
      // The menu just shows the computer; sending still works without servers.
      if (_disposed || active?.macDeviceId != mac) return;
      servers = const [];
    }
    _notify();
  }
}
