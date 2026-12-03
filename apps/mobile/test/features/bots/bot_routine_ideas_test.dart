import 'package:djl_mobile/features/bots/data/bots_repository.dart';
import 'package:djl_mobile/features/bots/presentation/bot_routines.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_bots_link.dart';

List<String> ideas(String? presetId) => [
  for (final idea in botRoutineIdeasFor(presetId)) idea.id,
];

void main() {
  test('a bot row carries its template', () {
    expect(
      Bot.fromJson(fakeBot('a', 'A')..['presetId'] = 'seo').presetId,
      'seo',
    );
    // An older computer sends none.
    expect(Bot.fromJson(fakeBot('a', 'A')).presetId, isNull);
  });

  test("the ideas that match a bot's template come first", () {
    expect(ideas('seo').take(2), ['seoCheck', 'competitors']);
    expect(ideas('sales').first, 'followUps');
    expect(ideas('money').first, 'salesDigest');
    expect(ideas('growth').first, 'weeklyPosts');
    expect(ideas('social').first, 'weeklyPosts');
    // Every idea is still there, once.
    expect(ideas('seo').toSet(), ideas(null).toSet());
    expect(ideas('seo'), hasLength(ideas(null).length));
  });

  test('other bots keep the usual order', () {
    final usual = [for (final idea in botRoutineIdeas) idea.id];
    expect(ideas(null), usual);
    expect(ideas('writer'), usual);
  });
}
