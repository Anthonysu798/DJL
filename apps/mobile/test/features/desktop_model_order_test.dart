import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_model_order.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_runtime_labels.dart';

List<String> order(List<String> names) =>
    sortModelsNewestFirst(names, (name) => name);

void main() {
  test('higher versions come first', () {
    expect(order(['muse-wonder-1.0', 'muse-spark-1.3', 'kimi-k3']), [
      'kimi-k3',
      'muse-spark-1.3',
      'muse-wonder-1.0',
    ]);
    expect(order(['qwen2.5-coder:0.5b', 'qwen3.8-code:latest']), [
      'qwen3.8-code:latest',
      'qwen2.5-coder:0.5b',
    ]);
    expect(order(['gpt-5', 'gpt-5.5', 'gpt-4.1']), [
      'gpt-5.5',
      'gpt-5',
      'gpt-4.1',
    ]);
  });

  test('a parameter size is not a version', () {
    expect(order(['qwen3.8-27b:latest', 'qwen3.9:latest']), [
      'qwen3.9:latest',
      'qwen3.8-27b:latest',
    ]);
  });

  test('a date only orders models that share a version', () {
    expect(
      order(['claude-3-5-sonnet-20240620', 'claude-3-5-sonnet-20241022']),
      ['claude-3-5-sonnet-20241022', 'claude-3-5-sonnet-20240620'],
    );
    expect(order(['gpt-4.1-20250414', 'gpt-5']), ['gpt-5', 'gpt-4.1-20250414']);
  });

  test('Claude runs Mythos, Fable, Opus, Sonnet, Haiku, newest first', () {
    expect(
      order([
        'claude-haiku-4-5-20251001',
        'claude-sonnet-5-5',
        'claude-haiku-5-5',
        'claude-sonnet-5',
        'claude-opus-5',
        'claude-mythos-5-1',
        'claude-fable-5',
        'claude-mythos-5-2',
        'claude-fable-5-2',
        'claude-opus-4-8',
        'claude-sonnet-4-6',
        'default',
      ]),
      [
        'claude-mythos-5-2',
        'claude-mythos-5-1',
        'claude-fable-5-2',
        'claude-fable-5',
        'claude-opus-5',
        'claude-opus-4-8',
        'claude-sonnet-5-5',
        'claude-sonnet-5',
        'claude-sonnet-4-6',
        'claude-haiku-5-5',
        'claude-haiku-4-5-20251001',
        'default',
      ],
    );
  });

  test('long numbers after a hyphen are not minor versions', () {
    expect(order(['kimi-k2-0905', 'kimi-k2.5']), ['kimi-k2.5', 'kimi-k2-0905']);
  });

  test('unversioned names go last and ties keep desktop order', () {
    expect(order(['auto', 'lite', 'gpt-5', 'pro']), [
      'gpt-5',
      'auto',
      'lite',
      'pro',
    ]);
  });

  test('sort name prefers model, then the id after provider', () {
    expect(desktopModelSortName({'model': 'gpt-5.5', 'id': 'x::y'}), 'gpt-5.5');
    expect(desktopModelSortName({'id': 'codex::qa-model'}), 'qa-model');
    expect(desktopModelSortName({'id': 'plain'}), 'plain');
  });

  test("Claude's Default is named after the model it runs", () {
    expect(
      desktopModelTitle({
        'id': 'claude::claude-opus-5-5',
        'model': 'claude-opus-5-5',
        'displayName': 'Default (recommended)',
      }),
      'Opus 5.5',
    );
    expect(
      desktopModelTitle({
        'model': 'claude-sonnet-5',
        'displayName': 'Default (recommended)',
      }),
      'Sonnet 5',
    );
    // An alias that does not name a Claude model keeps its label.
    expect(
      desktopModelTitle({
        'model': 'default',
        'displayName': 'Default (recommended)',
      }),
      'Default (recommended)',
    );
    expect(
      desktopModelTitle({'model': 'claude-opus-5', 'displayName': 'Opus 5'}),
      'Opus 5',
    );
  });
}
