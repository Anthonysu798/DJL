import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../domain/group_models.dart';

/// Marks with their own brand colours, the only colour in the app. Every other
/// mark is drawn in one colour and follows the theme's ink.
const colourAgentMarks = {'claudeAgent', 'gemini'};

/// Every agent with a real mark in `assets/agents/`.
const knownAgentMarks = {
  'codex',
  'claudeAgent',
  'cursor',
  'grok',
  'kimi',
  'iflow',
  'qwen',
  'codebuddy',
  'pi',
  'gemini',
  'opencode',
  'droid',
  'kilo',
  'muse',
  'copilot',
  'djlCloud',
};

class AgentAvatar extends StatelessWidget {
  const AgentAvatar({super.key, required this.provider, this.size = 36});

  /// Null for a member that has since left the group.
  final String? provider;
  final double size;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final known = knownAgentMarks.contains(provider);
    final name = provider?.trim() ?? '';
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        // White in light, like the rest of the light theme.
        color: Theme.of(context).brightness == Brightness.dark
            ? colors.surfaceRaised
            : colors.surface,
        shape: BoxShape.circle,
        border: Border.all(color: colors.hairline),
      ),
      alignment: Alignment.center,
      child: known
          ? SvgPicture.asset(
              'assets/agents/$provider.svg',
              width: size * .54,
              height: size * .54,
              excludeFromSemantics: true,
              colorFilter: colourAgentMarks.contains(provider)
                  ? null
                  : ColorFilter.mode(colors.ink, BlendMode.srcIn),
            )
          // A neutral letter for an agent with no mark, never an invented logo.
          : name.isNotEmpty
          ? Text(
              name.characters.first.toUpperCase(),
              textScaler: TextScaler.noScaling,
              style: TextStyle(
                fontSize: size * .46,
                fontWeight: FontWeight.w600,
                height: 1,
                color: colors.inkMuted,
              ),
            )
          : Icon(DjlIcons.account, size: size * .56, color: colors.inkMuted),
    );
  }
}

/// Up to three overlapping avatars, for a group's identity.
class AgentAvatarStack extends StatelessWidget {
  const AgentAvatarStack({super.key, required this.members, this.size = 28});
  final List<GroupMember> members;
  final double size;

  @override
  Widget build(BuildContext context) => AgentMarkStack(
    providers: [for (final member in members) member.provider],
    size: size,
    max: 3,
  );
}

/// Overlapping agent marks, the first one at the back.
class AgentMarkStack extends StatelessWidget {
  const AgentMarkStack({
    super.key,
    required this.providers,
    this.size = 28,
    this.max = 6,
  });

  /// Null for a member that has since left the group.
  final List<String?> providers;
  final double size;
  final int max;

  @override
  Widget build(BuildContext context) {
    final shown = providers.take(max).toList();
    final step = size * .68;
    return SizedBox(
      width: shown.isEmpty ? size : size + step * (shown.length - 1),
      height: size,
      child: Stack(
        children: [
          for (final (index, provider) in shown.indexed)
            Positioned(
              left: step * index,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  // A ring in the page colour separates overlapping marks.
                  border: Border.all(
                    color: DjlColors.of(context).surface,
                    width: 1.5,
                    strokeAlign: BorderSide.strokeAlignOutside,
                  ),
                ),
                child: AgentAvatar(provider: provider, size: size),
              ),
            ),
        ],
      ),
    );
  }
}
