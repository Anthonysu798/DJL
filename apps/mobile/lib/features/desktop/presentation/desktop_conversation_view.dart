import 'package:flutter/material.dart';
import '../../../core/design/djl_tokens.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:markdown/markdown.dart' as md;
import '../../pairing/data/pairing_repository.dart';
import '../../chat/presentation/assistant_code_block.dart';
import '../../settings/domain/appearance.dart';
import '../domain/desktop_bot_handoff.dart';
import '../domain/desktop_composer.dart';
import 'desktop_composer_widgets.dart';
import '../../../l10n/l10n.dart';
export '../domain/desktop_overview.dart'
    show
        desktopConversationPath,
        desktopConversationFolder,
        desktopConversationPathLabel;

class DesktopConversationTitle extends StatelessWidget {
  const DesktopConversationTitle({
    super.key,
    required this.title,
    this.subtitle,
    this.onTap,
    this.accessibilityHint,
  });
  final String title;
  final String? subtitle;
  final VoidCallback? onTap;
  final String? accessibilityHint;
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final titleStyle = theme.textTheme.bodyMedium!.copyWith(
      fontSize: 17,
      fontWeight: FontWeight.w600,
      height: 1.2,
      letterSpacing: -.2,
    );
    final subtitleStyle = theme.textTheme.bodyMedium!.copyWith(
      fontSize: 12,
      fontWeight: FontWeight.w400,
      height: 1.2,
      color: theme.colorScheme.onSurfaceVariant,
    );
    return Align(
      alignment: AlignmentDirectional.centerStart,
      // Hug the words, so the title's own box is exactly what can be tapped.
      widthFactor: 1,
      heightFactor: 1,
      child: Semantics(
        label: [title, ?subtitle].join(', '),
        hint: accessibilityHint,
        button: onTap != null,
        onTap: onTap,
        excludeSemantics: true,
        // Plain words, no pill: the page fades out under the header (see
        // the chat page's app bar), which keeps them legible over the
        // conversation scrolling behind.
        child: GestureDetector(
          onTap: onTap,
          excludeFromSemantics: true,
          behavior: HitTestBehavior.opaque,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: titleStyle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: 1),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final scaler = MediaQuery.textScalerOf(context);
                      bool fits(String value) =>
                          (TextPainter(
                            text: TextSpan(text: value, style: subtitleStyle),
                            textDirection: Directionality.of(context),
                            textScaler: scaler,
                          )..layout()).width <=
                          constraints.maxWidth;
                      var displayed = subtitle!;
                      if (!fits(displayed)) {
                        final chars = displayed.characters.toList();
                        var low = 0, high = chars.length;
                        while (low < high) {
                          final count = (low + high + 1) ~/ 2;
                          final candidate =
                              '${chars.take((count + 1) ~/ 2).join()}…${chars.skip(chars.length - count ~/ 2).join()}';
                          if (fits(candidate)) {
                            low = count;
                          } else {
                            high = count - 1;
                          }
                        }
                        displayed =
                            '${chars.take((low + 1) ~/ 2).join()}…${chars.skip(chars.length - low ~/ 2).join()}';
                      }
                      return Text(
                        displayed,
                        style: subtitleStyle,
                        maxLines: 1,
                        overflow: TextOverflow.clip,
                      );
                    },
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class DesktopConversationHero extends StatelessWidget {
  const DesktopConversationHero({
    super.key,
    required this.draft,
    this.generalDraft = false,
    this.folder,
    this.folderPicker,
    this.newThread = false,
    this.onTry,
  });
  final bool draft, generalDraft;
  final String? folder;
  final Widget? folderPicker;

  /// A new thread before its first message: the tile, the question, who
  /// answers it and one prompt to try.
  final bool newThread;

  /// Puts a suggested prompt in the composer.
  final ValueChanged<String>? onTry;

  Widget _newThread(BuildContext context) {
    final colors = DjlColors.of(context), l10n = context.l10n;
    final prompt = l10n.chatsStarterTests;
    final titleStyle = TextStyle(
      fontSize: 26,
      height: 1.15,
      letterSpacing: -.8,
      fontWeight: FontWeight.w600,
      color: colors.ink,
    );
    final hintStyle = TextStyle(
      fontSize: 14.5,
      height: 1.45,
      color: colors.inkMuted,
    );
    final tryStyle = TextStyle(
      fontSize: 13.5,
      height: 1.3,
      color: colors.inkMuted,
    );
    final content = Padding(
      padding: const EdgeInsets.fromLTRB(28, 16, 28, 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 60,
            height: 60,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: colors.ink,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Image.asset(
              'assets/djl-logo.png',
              cacheWidth: 256,
              color: colors.onInk,
              colorBlendMode: BlendMode.srcIn,
              excludeFromSemantics: true,
            ),
          ),
          const SizedBox(height: 18),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 240),
            child: Text(
              l10n.chatUiEmptyGeneralTitle,
              textAlign: TextAlign.center,
              style: titleStyle,
            ),
          ),
          const SizedBox(height: 10),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 290),
            child: Text(
              l10n.chatUiNewThreadHint,
              textAlign: TextAlign.center,
              style: hintStyle,
            ),
          ),
          if (onTry != null) ...[
            const SizedBox(height: 18),
            Semantics(
              button: true,
              child: InkWell(
                key: const Key('composer.try'),
                customBorder: const StadiumBorder(),
                onTap: () => onTry!(prompt),
                child: CustomPaint(
                  painter: _DashedPill(colors.inkFaint),
                  child: ConstrainedBox(
                    // A full 44 point target around the 36 point pill text.
                    constraints: const BoxConstraints(minHeight: 44),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 9,
                      ),
                      child: Center(
                        widthFactor: 1,
                        heightFactor: 1,
                        child: Text(
                          l10n.chatUiTryPrompt(prompt),
                          textAlign: TextAlign.center,
                          style: tryStyle,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
    return LayoutBuilder(
      builder: (context, box) {
        double textHeight(String text, TextStyle style, double width) =>
            (TextPainter(
              text: TextSpan(text: text, style: style),
              textDirection: Directionality.of(context),
              textScaler: MediaQuery.textScalerOf(context),
            )..layout(maxWidth: width)).height;
        final width = (box.maxWidth - 56).clamp(0.0, double.infinity);
        final height =
            32 +
            60 +
            18 +
            textHeight(l10n.chatUiEmptyGeneralTitle, titleStyle, 240) +
            10 +
            textHeight(l10n.chatUiNewThreadHint, hintStyle, 290) +
            (onTry == null
                ? 0
                : 18 +
                      (18 +
                              textHeight(
                                l10n.chatUiTryPrompt(prompt),
                                tryStyle,
                                width - 32,
                              ))
                          .clamp(44.0, double.infinity));
        // Scrolls only when it does not fit, as on a short screen with
        // large text.
        return height > box.maxHeight
            ? SingleChildScrollView(child: content)
            : Center(child: content);
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (newThread) return _newThread(context);
    final theme = Theme.of(context),
        secondary = theme.colorScheme.onSurfaceVariant;
    final iosSystem =
        theme.platform == TargetPlatform.iOS &&
        DjlAppearance.of(context).font == AppFontStyle.system;
    List<FontVariation>? axes(double size) {
      if (!iosSystem) return null;
      final scaled = MediaQuery.textScalerOf(context).scale(size);
      return [FontVariation.opticalSize(scaled < 17 ? 17 : scaled)];
    }

    final titleStyle = theme.textTheme.bodyMedium!.copyWith(
      fontSize: 20,
      fontWeight: FontWeight.w400,
      height: 1.2,
      fontVariations: axes(20),
      letterSpacing: iosSystem ? -.45 : null,
    );
    final captionStyle = theme.textTheme.bodyMedium!.copyWith(
      fontSize: 11,
      fontWeight: FontWeight.w400,
      height: 1.2,
      fontVariations: axes(11),
      letterSpacing: iosSystem ? .06 : null,
      color: secondary,
    );
    final title = TextSpan(
      style: titleStyle,
      children: [
        if (generalDraft)
          TextSpan(text: context.l10n.chatUiEmptyGeneralTitle)
        else if (folder != null) ...[
          TextSpan(text: context.l10n.chatUiEmptyFolderPrefix),
          TextSpan(
            text: folder,
            style: TextStyle(color: secondary),
          ),
          TextSpan(text: context.l10n.chatUiEmptyFolderSuffix),
        ] else
          TextSpan(text: context.l10n.chatUiEmptyGreeting),
      ],
    );
    final caption = context.l10n.chatUiEncryptedCaption;
    final size = draft ? 50.0 : 56.0;
    final gap = generalDraft ? 8.0 : 12.0;
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = (constraints.maxWidth - 88).clamp(0.0, double.infinity);
        double textHeight(InlineSpan span) => (TextPainter(
          text: span,
          textDirection: Directionality.of(context),
          textScaler: MediaQuery.textScalerOf(context),
        )..layout(maxWidth: width)).height;
        final height =
            32 +
            size +
            12 +
            gap +
            textHeight(title) +
            (folderPicker == null
                ? 0
                : MediaQuery.textScalerOf(context).scale(22) * 1.2 + 16) +
            textHeight(TextSpan(text: caption, style: captionStyle));
        final content = Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: size,
                height: size,
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: theme.colorScheme.onSurface,
                  borderRadius: BorderRadius.circular(draft ? 16 : 18),
                ),
                child: Image.asset(
                  'assets/djl-logo.png',
                  // Decoded at 256 px, enough for 76 pt at 3x, not the 1024 px source.
                  cacheWidth: 256,
                  color: theme.colorScheme.surface,
                  colorBlendMode: BlendMode.srcIn,
                  excludeFromSemantics: true,
                ),
              ),
              const SizedBox(height: 12),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: Text.rich(title, textAlign: TextAlign.center),
              ),
              if (folderPicker != null)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: IconTheme.merge(
                    data: IconThemeData(color: secondary),
                    child: DefaultTextStyle.merge(
                      style: TextStyle(color: secondary),
                      child: folderPicker!,
                    ),
                  ),
                ),
              SizedBox(height: gap),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: Text(
                  caption,
                  style: captionStyle,
                  textAlign: TextAlign.center,
                ),
              ),
            ],
          ),
        );
        return height > constraints.maxHeight
            ? SingleChildScrollView(child: content)
            : Center(child: content);
      },
    );
  }
}

/// A dashed stadium outline.
class _DashedPill extends CustomPainter {
  const _DashedPill(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = (Offset.zero & size).deflate(.75);
    final path = Path()
      ..addRRect(
        RRect.fromRectAndRadius(rect, Radius.circular(rect.height / 2)),
      );
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    for (final metric in path.computeMetrics()) {
      for (var d = 0.0; d < metric.length; d += 9) {
        canvas.drawPath(metric.extractPath(d, d + 5), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_DashedPill old) => old.color != color;
}

({Color background, Color foreground}) desktopConversationPalette(
  BuildContext context,
) {
  final colors = DjlColors.of(context);
  // Soft grey in light, raised charcoal in dark.
  final dark = Theme.of(context).brightness == Brightness.dark;
  return (
    background: dark ? colors.surfaceRaised : colors.accentSoft,
    foreground: colors.ink,
  );
}

// Port only MarkdownTextFormatter's heading normalization. Keep fence lines,
// fenced contents, destinations and literal user paths untouched.
String desktopAssistantHeadings(String text) {
  String? fence;
  final heading = RegExp(r'^#{1,6}\s+(.+)$');
  return text
      .split('\n')
      .map((line) {
        final trimmed = line.trim();
        if (fence != null) {
          if (trimmed.startsWith(fence!)) fence = null;
          return line;
        }
        for (final marker in ['```', '~~~']) {
          if (trimmed.startsWith(marker)) {
            fence = marker;
            return line;
          }
        }
        return line.replaceFirstMapped(heading, (match) => '**${match[1]}**');
      })
      .join('\n');
}

final _orderedListLine = RegExp(r'^\s*\d+[.)]\s', multiLine: true);
final _lastListMarkers = <String, int?>{};

/// The largest number an ordered list in [markdown] counts to, used to size
/// the list gutter. Most messages have no numbered list, so the extra parse is
/// skipped for them, and settled messages are answered from a small cache
/// instead of being parsed again on every rebuild.
int? _lastListMarker(String markdown) {
  if (!_orderedListLine.hasMatch(markdown)) return null;
  if (_lastListMarkers.containsKey(markdown)) return _lastListMarkers[markdown];
  int? last;
  void inspect(md.Node node) {
    if (node is! md.Element) return;
    final children = node.children ?? const <md.Node>[];
    if (node.tag == 'ol') {
      final count = children
          .whereType<md.Element>()
          .where((n) => n.tag == 'li')
          .length;
      if (count > 0) {
        final end =
            (int.tryParse(node.attributes['start'] ?? '1') ?? 1) + count - 1;
        if (last == null || end > last!) last = end;
      }
    }
    for (final child in children) {
      inspect(child);
    }
  }

  for (final node in md.Document(
    extensionSet: md.ExtensionSet.gitHubFlavored,
  ).parseLines(markdown.split('\n'))) {
    inspect(node);
  }
  if (_lastListMarkers.length >= 64) {
    _lastListMarkers.remove(_lastListMarkers.keys.first);
  }
  return _lastListMarkers[markdown] = last;
}

/// The largest ordered-list number in [markdown], read from the lines alone:
/// for an answer still streaming, where a full parse on every word cost more
/// than the frame. It may count a numbered line in a code block, which only
/// widens the gutter a little.
int? _streamingListMarker(String markdown) {
  int? last;
  for (final match in RegExp(
    r'^\s*(\d+)[.)]\s',
    multiLine: true,
  ).allMatches(markdown)) {
    final number = int.tryParse(match[1]!);
    if (number != null && (last == null || number > last)) last = number;
  }
  return last;
}

final _fenceLine = RegExp(r'^\s{0,3}(`{3,}|~{3,})');
final _continuesBlock = RegExp(r'^(\s|[-*+>|]|\d+[.)]\s)');

/// Where a streaming answer can split between finished blocks: after each
/// blank line, outside code blocks, that is followed by a block which can't
/// continue the one before it (not a list item, quote, table row or indented
/// line). The last one divides the finished part from the part still being
/// written.
///
/// Earlier text never moves a split, so the finished part is drawn in fixed
/// groups of [_streamingGroupBlocks] blocks whose text stays the same while
/// words arrive: only the newest group and the short tail are parsed again.
@visibleForTesting
List<int> desktopStreamingSplits(String markdown) {
  final lines = markdown.split('\n');
  String? fence;
  final splits = <int>[];
  var offset = 0;
  for (var i = 0; i < lines.length; i++) {
    final line = lines[i];
    final marker = _fenceLine.firstMatch(line)?[1];
    if (fence == null && marker != null) {
      if (i > 0 && lines[i - 1].trim().isEmpty) splits.add(offset);
      fence = marker;
    } else if (fence != null) {
      if (marker != null &&
          marker.startsWith(fence[0]) &&
          marker.length >= fence.length) {
        fence = null;
      }
    } else if (i > 0 &&
        lines[i - 1].trim().isEmpty &&
        line.trim().isNotEmpty &&
        !_continuesBlock.hasMatch(line)) {
      splits.add(offset);
    }
    offset += line.length + 1;
  }
  return splits;
}

const _streamingGroupBlocks = 8;

class DesktopConversationMessage extends StatelessWidget {
  const DesktopConversationMessage({
    super.key,
    required this.item,
    required this.text,
    required this.user,
    required this.onTapLink,
    this.accessories = const [],
    this.codeScope,
    this.imageBuilder,
    this.trailingImages = const [],
  });
  final RemoteJson item;
  final String text;
  final bool user;
  final MarkdownTapLinkCallback onTapLink;
  final List<Widget> accessories;
  final AssistantCodeScope? codeScope;
  final MarkdownImageBuilder? imageBuilder;
  final List<Widget> trailingImages;
  @override
  Widget build(BuildContext context) {
    final appearance = DjlAppearance.of(context), theme = Theme.of(context);
    final palette = desktopConversationPalette(context);
    final foreground = user ? palette.foreground : theme.colorScheme.onSurface;
    // A task another bot handed over shows who it is from instead of its
    // header line.
    final handoff = user ? desktopBotHandoff(item, text) : null;
    final markdownText = desktopAssistantHeadings(handoff?.task ?? text);
    final markdownStyle = appearance.markdown(context, foreground: foreground);
    final streaming = !user && item['isStreaming'] == true;
    final lastMarker = streaming
        ? _streamingListMarker(markdownText)
        : _lastListMarker(markdownText);
    var listIndent = markdownStyle.listIndent!;
    if (lastMarker != null) {
      final painter = TextPainter(
        text: TextSpan(text: '$lastMarker.', style: markdownStyle.listBullet),
        textDirection: Directionality.of(context),
        textScaler: MediaQuery.textScalerOf(context),
      )..layout();
      if (painter.width > listIndent) listIndent = painter.width.ceilToDouble();
      painter.dispose();
    }
    final hasAttachments =
        (item['content'] as List? ?? []).whereType<Map>().any(
          (part) =>
              desktopIsImage(part) ||
              {'skill', 'mention'}.contains(part['type']),
        ) ||
        (item['fileMentions'] as List? ?? []).isNotEmpty;
    MarkdownBody body(String data) => MarkdownBody(
      data: data,
      // One SelectionArea around the message selects its text: a selectable
      // body made every paragraph its own text field, the slowest part of
      // drawing a streaming answer.
      selectable: false,
      sizedImageBuilder: imageBuilder == null
          ? null
          : (image) => imageBuilder!(image.uri, image.title, image.alt),
      builders: {
        'pre': AssistantCodeBlockBuilder(
          scope:
              codeScope ??
              AssistantCodeScope(
                mac: null,
                pin: null,
                thread: null,
                item: item['id'],
              ),
        ),
      },
      styleSheet: markdownStyle.copyWith(
        listIndent: listIndent,
        codeblockDecoration: const BoxDecoration(),
        // Setext headings retain the source text kit's hierarchy. ATX
        // headings use the compact normalization above for both roles.
        h1: theme.textTheme.bodyMedium!.copyWith(
          fontSize: 15 * 2.353,
          fontWeight: FontWeight.w600,
          height: 1.22,
          color: foreground,
        ),
        h2: theme.textTheme.bodyMedium!.copyWith(
          fontSize: 15 * 1.882,
          fontWeight: FontWeight.w600,
          height: 1.3,
          color: foreground,
        ),
        p: theme.textTheme.bodyMedium!.copyWith(
          fontSize: 15,
          color: foreground,
        ),
        a: TextStyle(
          color: foreground,
          decoration: TextDecoration.underline,
          decorationStyle: TextDecorationStyle.dotted,
        ),
      ),
      onTapLink: onTapLink,
    );
    final splits = streaming
        ? desktopStreamingSplits(markdownText)
        : const <int>[];
    final bounds = [
      0,
      for (
        var i = _streamingGroupBlocks - 1;
        i < splits.length - 1;
        i += _streamingGroupBlocks
      )
        splits[i],
      ?splits.lastOrNull,
      markdownText.length,
    ];
    final markdown = SelectionArea(
      child: bounds.length == 2
          ? body(markdownText)
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (var i = 0; i < bounds.length - 1; i++) ...[
                  // The space MarkdownBody puts between two blocks, so nothing
                  // moves when the answer completes as one body.
                  if (i > 0) SizedBox(height: markdownStyle.blockSpacing ?? 8),
                  body(
                    markdownText
                        .substring(bounds[i], bounds[i + 1])
                        .trimRight(),
                  ),
                ],
              ],
            ),
    );
    return Semantics(
      container: true,
      label: user
          ? context.l10n.chatUiUserMessage
          : context.l10n.chatUiAssistantMessage,
      child: Padding(
        padding: EdgeInsets.only(left: user ? 60 : 0),
        child: Column(
          crossAxisAlignment: user
              ? CrossAxisAlignment.end
              : CrossAxisAlignment.start,
          children: [
            if (hasAttachments) DesktopMessageAttachments(item: item),
            if (handoff != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 4, right: 4),
                child: Text(
                  context.l10n.desktopBotHandoffFrom(handoff.fromBotName),
                  style: theme.textTheme.bodySmall?.copyWith(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
            if (hasAttachments && text.trim().isNotEmpty)
              const SizedBox(height: 4),
            if (text.trim().isNotEmpty)
              if (user)
                Container(
                  key: const ValueKey('desktop-user-bubble'),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: palette.background,
                    borderRadius: BorderRadius.circular(22),
                  ),
                  child: markdown,
                )
              else
                markdown,
            if (trailingImages.isNotEmpty) ...[
              if (text.trim().isNotEmpty) const SizedBox(height: 6),
              for (var i = 0; i < trailingImages.length; i++) ...[
                if (i > 0) const SizedBox(height: 6),
                trailingImages[i],
              ],
            ],
            ...accessories,
          ],
        ),
      ),
    );
  }
}
