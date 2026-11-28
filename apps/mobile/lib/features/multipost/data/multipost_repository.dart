import 'dart:convert';
import 'dart:typed_data';

import '../../pairing/data/pairing_repository.dart';
import '../domain/multipost_models.dart';
import 'multipost_link.dart';
import 'multipost_media.dart';

const _chunkBytes = 384 * 1024;

class MultiPostUploadCancel {
  bool _cancelled = false;
  bool get cancelled => _cancelled;
  void cancel() => _cancelled = true;
}

class MultiPostUploadCancelled implements Exception {
  const MultiPostUploadCancelled();
}

/// Typed calls to the computer's MultiPost through the bridge.
class MultiPostRepository {
  MultiPostRepository(this.link);
  final MultiPostLink link;
  int _uploads = 0;

  Future<RemoteJson> _call(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) => link.request('djl/multipost/$method', params, timeout: timeout);

  Future<List<MultiPostWorkspace>> workspaces({String? currentThreadId}) async {
    final result = await _call('workspaces', {'threadId': ?currentThreadId});
    final list = result['workspaces'];
    return [
      if (list is List)
        for (final w in list.whereType<Map>())
          MultiPostWorkspace.fromJson(w.cast<String, dynamic>()),
    ];
  }

  Future<MultiPostState> state(String threadId) async =>
      MultiPostState.fromJson(await _call('state', {'threadId': threadId}));

  Future<MultiPostQuickPostResult> quickPost(
    String threadId, {
    required String text,
    List<MultiPostFile> media = const [],
    List<String> accountIds = const [],
    DateTime? scheduledAt,
  }) async => MultiPostQuickPostResult.fromJson(
    await _call('quickPost', {
      'threadId': threadId,
      'text': text,
      if (media.isNotEmpty) 'media': [for (final m in media) m.toJson()],
      if (accountIds.isNotEmpty) 'accountIds': accountIds,
      // UTC with a Z, so the desktop's own time zone applies.
      'scheduledAt': ?scheduledAt?.toUtc().toIso8601String(),
    }),
  );

  /// Approves the revision shown, then posts it.
  Future<List<MultiPostJob>> post(String threadId, MultiPostDraft draft) async {
    final params = {
      'threadId': threadId,
      'draftId': draft.id,
      'revision': draft.revision,
    };
    await _call('approveDraft', params);
    final result = await _call('submitDraft', params);
    final jobs = result['value'];
    return [
      if (jobs is List)
        for (final j in jobs.whereType<Map>())
          MultiPostJob.fromJson(j.cast<String, dynamic>()),
    ];
  }

  Future<MultiPostAccount> setAutopilot(
    String threadId,
    String accountId,
    bool enabled,
  ) async => MultiPostAccount.fromJson(
    await _call('setAutopilot', {
      'threadId': threadId,
      'accountId': accountId,
      'enabled': enabled,
    }),
  );

  Future<void> connectAccount(String threadId, String accountId) =>
      _call('connectAccount', {'threadId': threadId, 'accountId': accountId});

  Future<void> openJob(String threadId, String jobId) =>
      _call('openJob', {'threadId': threadId, 'jobId': jobId});

  Future<MultiPostJob> verifyJob(String threadId, String jobId) async =>
      MultiPostJob.fromJson(
        await _call('verifyJob', {'threadId': threadId, 'jobId': jobId}),
      );

  Future<void> cancelJob(String threadId, String jobId) =>
      _call('cancelJob', {'threadId': threadId, 'jobId': jobId});

  Future<void> retryJob(String threadId, String jobId) =>
      _call('retryJob', {'threadId': threadId, 'jobId': jobId});

  /// Sends [media] in 384 KiB pieces, reading each piece from disk.
  Future<MultiPostFile> upload(
    String threadId,
    MultiPostMedia media, {
    required void Function(int sentBytes) onProgress,
    required MultiPostUploadCancel cancel,
  }) async {
    final uploadId =
        'mp_${DateTime.now().microsecondsSinceEpoch}_${_uploads++}';
    var offset = 0;
    while (true) {
      if (cancel.cancelled) {
        await _call('upload', {'uploadId': uploadId, 'cancel': true});
        throw const MultiPostUploadCancelled();
      }
      final end = (offset + _chunkBytes).clamp(0, media.sizeBytes);
      final last = end >= media.sizeBytes;
      final builder = BytesBuilder(copy: false);
      await for (final part in media.file.openRead(offset, end)) {
        builder.add(part);
      }
      final result = await _call(
        'upload',
        {
          'threadId': threadId,
          'uploadId': uploadId,
          'name': media.name,
          'sizeBytes': media.sizeBytes,
          'offset': offset,
          'data': base64Encode(builder.takeBytes()),
          'final': last,
        },
        timeout: last
            ? const Duration(seconds: 120)
            : const Duration(seconds: 30),
      );
      offset = end;
      onProgress(offset);
      if (last) {
        final file = result['file'];
        if (file is! Map) {
          throw StateError('The computer did not keep the file.');
        }
        return MultiPostFile.fromJson(file.cast<String, dynamic>());
      }
    }
  }

  /// A photo preview, paged from the computer.
  Future<Uint8List> previewBytes(String threadId, String url) async {
    final builder = BytesBuilder(copy: false);
    var offset = 0;
    while (true) {
      final page = await _call('media', {
        'threadId': threadId,
        'url': url,
        'offset': offset,
      });
      final bytes = base64Decode(page['data'] as String? ?? '');
      builder.add(bytes);
      offset += bytes.length;
      if (page['done'] == true || bytes.isEmpty) return builder.takeBytes();
    }
  }
}
