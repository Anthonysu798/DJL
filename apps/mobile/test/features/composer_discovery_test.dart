import 'package:djl_mobile/features/desktop/domain/composer_discovery.dart';
import 'package:flutter_test/flutter_test.dart';

typedef Skill = ({
  String name,
  String description,
  String path,
  String displayName,
  String shortDescription,
});

List<DiscoveryField> fields(Skill s) => [
  (value: s.name, weight: 0),
  (value: s.displayName, weight: 0),
  (value: s.shortDescription, weight: 200),
  (value: s.description, weight: 200),
  (value: s.path, weight: 400),
];

const skills = <Skill>[
  (
    name: 'swiftui-liquid-glass',
    description: 'Audit SwiftUI checks and platform UI behavior.',
    path: '/Users/tester/.codex/skills/swiftui-liquid-glass/SKILL.md',
    displayName: 'SwiftUI Liquid Glass',
    shortDescription: 'Build SwiftUI Liquid Glass features',
  ),
  (
    name: 'check-code',
    description: 'Review recent code changes to find bugs and risks.',
    path: '/Users/tester/.codex/skills/check-code/SKILL.md',
    displayName: 'Check Code',
    shortDescription: 'Review code changes for bugs and refactor ideas',
  ),
  (
    name: 'stripe-integration',
    description: 'Implement Stripe checkout, subscriptions, and webhooks.',
    path: '/Users/tester/.codex/skills/stripe-integration/SKILL.md',
    displayName: 'Stripe Integration',
    shortDescription: 'Implement Stripe checkout',
  ),
  (
    name: 'name-prospector',
    description: 'Generate names and map similar-name competitors.',
    path: '/Users/tester/.codex/skills/name-prospector/SKILL.md',
    displayName: 'Name Prospector',
    shortDescription: 'Generate names and check domains',
  ),
];

void main() {
  test(
    'prioritizes skill name and display-name matches over weaker field matches',
    () {
      expect(rankDiscoveryItems(skills, 'check', fields).map((s) => s.name), [
        'check-code',
        'swiftui-liquid-glass',
        'stripe-integration',
        'name-prospector',
      ]);
    },
  );

  test('matches compact queries across normalized separators', () {
    expect(rankDiscoveryItems(skills, 'checkcode', fields).map((s) => s.name), [
      'check-code',
    ]);
  });

  test('an empty query keeps the order', () {
    expect(rankDiscoveryItems(skills, '', fields), skills);
    expect(normalizeDiscoveryText('Foo:Bar/baz_qux-1'), 'foo bar baz qux 1');
  });
}
