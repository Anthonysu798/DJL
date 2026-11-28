import 'dart:async';

import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter_test/flutter_test.dart';

import '../desktop_reasoning_controller_test.dart'
    show ReasoningTransport, reasoningDesktop;

class UsageTransport extends ReasoningTransport {
  UsageTransport({this.djlUsage = true, this.capabilities = const {}});
  final bool djlUsage;
  final Map<String, dynamic> capabilities;
  Object? setActiveFailure;
  Map<String, dynamic> openScreenResult = {'opened': true};
  bool openScreenThrows = false;
  Map<String, dynamic>? usagePayload;

  @override
  Future<RemoteJson> requestNull(
    String method, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    calls.add({'method': method, 'params': null});
    return {};
  }

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'initialize') {
      calls.add({'method': method, 'params': params});
      return {
        'capabilities': {'djlUsage': djlUsage, ...capabilities},
      };
    }
    if (method == 'djl/usage/read') {
      calls.add({'method': method, 'params': params});
      if (usagePayload != null) return usagePayload!;
      return {
        'providerUsage': [
          {
            'provider': 'codex',
            'status': 'ok',
            'updatedAt': '2026-11-27T00:00:00Z',
            'limits': [
              {'window': 'Weekly', 'usedPercent': 40},
            ],
            'usageLines': <Object>[],
          },
        ],
        'errors': <String, Object>{},
      };
    }
    if (method == 'djl/accounts/setActive') {
      calls.add({'method': method, 'params': params});
      if (setActiveFailure != null) throw setActiveFailure!;
      return {'accounts': <Object>[]};
    }
    if (method == 'djl/desktop/openScreen') {
      calls.add({'method': method, 'params': params});
      if (openScreenThrows) throw RemoteRpcException(-32000, 'down', null);
      return openScreenResult;
    }
    if (method == 'account/rateLimits/read') {
      calls.add({'method': method, 'params': params});
      return {};
    }
    return super.request(method, params, timeout: timeout);
  }
}

List<String> usageCalls(UsageTransport t) => [
  for (final call in t.calls)
    if (const {
      'djl/usage/read',
      'account/rateLimits/read',
    }.contains(call['method']))
      call['method'] as String,
];

void main() {
  test('a desktop without djlUsage keeps the old rate-limit card', () async {
    final t = UsageTransport(djlUsage: false);
    final d = await reasoningDesktop(t);
    try {
      expect(d.supportsUsage, isFalse);
      expect(d.usage.accountsMode, isFalse);
      await d.usage.refresh();
      expect(usageCalls(t).toSet(), {'account/rateLimits/read'});
    } finally {
      d.dispose();
    }
  });

  test('a desktop with djlUsage switches the card to accounts', () async {
    final t = UsageTransport();
    final d = await reasoningDesktop(t);
    try {
      expect(d.supportsUsage, isTrue);
      expect(d.usage.accountsMode, isTrue);
      await d.usage.refresh();
      expect(usageCalls(t).toSet(), {'djl/usage/read'});
      expect(d.usage.entries.single.key, 'codex');
    } finally {
      d.dispose();
    }
  });

  test('setActiveAiAccount sends provider and id, then re-reads', () async {
    final t = UsageTransport();
    final d = await reasoningDesktop(t);
    try {
      await d.setActiveAiAccount('codex', 'work');
      final i = t.calls.indexWhere(
        (c) => c['method'] == 'djl/accounts/setActive',
      );
      expect(t.calls[i]['params'], {'provider': 'codex', 'id': 'work'});
      final reread = t.calls
          .skip(i + 1)
          .firstWhere((c) => c['method'] == 'djl/usage/read');
      expect(reread['params'], {'forceRefresh': true});
    } finally {
      d.dispose();
    }
  });

  test('setActiveAiAccount surfaces failure and re-reads', () async {
    final t = UsageTransport()
      ..setActiveFailure = RemoteRpcException(
        -32000,
        'That account no longer exists.',
        null,
      );
    final d = await reasoningDesktop(t);
    try {
      await d.usage.refresh();
      final before = d.usage.entries.length;
      final pending = d.setActiveAiAccount('codex', 'gone');
      await pending;
      expect(d.usage.error, appStrings.usageMakeActiveFailed);
      expect(d.usage.entries.length, before);
      expect(t.calls.last['method'], 'djl/usage/read');
    } finally {
      d.dispose();
    }
  });

  for (final failure in <Object>[
    TimeoutException('no answer'),
    StateError('Not connected to your computer'),
  ]) {
    test(
      'setActiveAiAccount reports a ${failure.runtimeType} instead of throwing',
      () async {
        final t = UsageTransport()..setActiveFailure = failure;
        final d = await reasoningDesktop(t);
        try {
          await d.usage.refresh();
          await d.setActiveAiAccount('codex', 'work');
          expect(d.usage.error, appStrings.usageMakeActiveFailed);
          expect(t.calls.last['method'], 'djl/usage/read');
        } finally {
          d.dispose();
        }
      },
    );
  }

  test(
    'openScreenOnComputer passes only the given keys and reads opened',
    () async {
      final t = UsageTransport();
      final d = await reasoningDesktop(t);
      try {
        expect(
          await d.openScreenOnComputer('aiAccountSignIn', provider: 'gemini'),
          isTrue,
        );
        expect(t.calls.last['params'], {
          'screen': 'aiAccountSignIn',
          'provider': 'gemini',
        });
        t.openScreenResult = {'opened': false};
        expect(
          await d.openScreenOnComputer('aiAccountSignIn', provider: 'gemini'),
          isFalse,
        );
        t.openScreenThrows = true;
        expect(
          await d.openScreenOnComputer('aiAccountSignIn', provider: 'gemini'),
          isFalse,
        );
      } finally {
        d.dispose();
      }
    },
  );

  test('initialize reads djlComposerCatalog', () async {
    final on = UsageTransport(capabilities: {'djlComposerCatalog': true});
    final d = await reasoningDesktop(on);
    expect(d.supportsComposerCatalog, isTrue);
    d.dispose();
    final off = UsageTransport();
    final e = await reasoningDesktop(off);
    expect(e.supportsComposerCatalog, isFalse);
    e.dispose();
  });
}
