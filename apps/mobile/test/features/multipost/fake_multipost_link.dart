import 'dart:convert';
import 'dart:typed_data';

import 'package:djl_mobile/features/multipost/data/multipost_link.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:flutter/foundation.dart';

/// Records what the phone asks the computer and answers from a script.
class FakeMultiPostLink extends ChangeNotifier implements MultiPostLink {
  FakeMultiPostLink({this.online = true, this.supported = true});

  @override
  bool online;
  @override
  bool supported;
  final requests = <({String method, RemoteJson params})>[];
  final responses = <String, List<Object>>{};
  final uploads = <String, BytesBuilder>{};
  final openedAccounts = <String?>[];
  bool openResult = true;

  void respond(String method, Object value) =>
      (responses[method] ??= []).add(value);

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    requests.add((method: method, params: params));
    if (method == 'djl/multipost/upload' && params['cancel'] != true) {
      final id = params['uploadId'] as String;
      (uploads[id] ??= BytesBuilder()).add(
        base64Decode(params['data'] as String),
      );
    }
    final queue = responses[method];
    if (queue != null && queue.isNotEmpty) {
      final next = queue.removeAt(0);
      if (next is Exception || next is Error) throw next;
      return next as RemoteJson;
    }
    if (method == 'djl/multipost/upload') {
      if (params['cancel'] == true) return {'cancelled': true};
      if (params['final'] == true) {
        return {
          'file': {
            'name': params['name'],
            'url': 'Media/0f8fad5b-d9cb-469f-a165-70867728950e',
            'type': 'image/jpeg',
            'size': params['sizeBytes'],
          },
        };
      }
      return {
        'received':
            (params['offset'] as int) +
            base64Decode(params['data'] as String).length,
      };
    }
    return {};
  }

  @override
  Future<bool> openAccountsOnComputer(String? workspaceRoot) async {
    openedAccounts.add(workspaceRoot);
    return openResult;
  }
}
