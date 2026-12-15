import 'package:flutter/material.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/design/djl_icons.dart';
import '../../../core/presentation/djl_glass.dart';
import '../../../l10n/l10n.dart';
import '../domain/appearance.dart';
import '../../../core/design/djl_tokens.dart';

/// Opens a link; returns whether something opened it.
typedef SettingsLinkLauncher = Future<bool> Function(Uri uri);

Future<bool> launchSettingsLink(Uri uri) async {
  try {
    return await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}

/// Opens [uri], and tells the person when nothing could open it.
Future<void> openSettingsLink(
  BuildContext context,
  Uri uri, {
  SettingsLinkLauncher launch = launchSettingsLink,
}) async {
  final opened = await launch(uri);
  if (!opened && context.mounted) {
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(context.l10n.settingsLinkFailed)));
  }
}

Color _surface(ColorScheme colors, double opacity) {
  final fill = colors.surfaceContainerLow;
  return fill.withValues(alpha: fill.a * opacity);
}

/// A long, readable Settings document: About, Privacy, Terms, Support.
class SettingsDocumentPage extends StatelessWidget {
  const SettingsDocumentPage({
    super.key,
    required this.title,
    required this.sections,
    this.footer = const [],
  });

  final String title;
  final List<Widget> sections;
  final List<Widget> footer;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context), colors = theme.colorScheme;
    final background = colors.brightness == Brightness.dark
        ? Colors.black
        : Colors.white;
    return Scaffold(
      backgroundColor: background,
      appBar: AppBar(
        toolbarHeight: 44,
        backgroundColor: background,
        surfaceTintColor: Colors.transparent,
        centerTitle: true,
        leadingWidth: 76,
        leading: Padding(
          padding: const EdgeInsets.only(left: 16),
          child: Align(
            alignment: Alignment.centerLeft,
            child: SizedBox.square(
              dimension: 44,
              child: DjlGlassSurface(
                radius: 999,
                child: IconButton(
                  tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                  onPressed: () => Navigator.maybePop(context),
                  style: IconButton.styleFrom(
                    backgroundColor: Colors.transparent,
                    fixedSize: const Size.square(44),
                    padding: EdgeInsets.zero,
                    shape: const CircleBorder(),
                  ),
                  icon: Icon(DjlIcons.back, size: 22, color: colors.onSurface),
                ),
              ),
            ),
          ),
        ),
        title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        titleTextStyle: theme.textTheme.titleMedium?.copyWith(
          fontSize: 17,
          fontWeight: FontWeight.w600,
          height: 1.2,
        ),
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 40),
          children: [
            for (var i = 0; i < sections.length; i++) ...[
              if (i > 0) ...[
                const SizedBox(height: 36),
                if (i > 1) ...[
                  Divider(
                    height: 1,
                    thickness: .5,
                    color: DjlColors.of(context).line(.06),
                  ),
                  const SizedBox(height: 36),
                ],
              ],
              sections[i],
            ],
            if (footer.isNotEmpty) ...[const SizedBox(height: 44), ...footer],
          ],
        ),
      ),
    );
  }
}

class SettingsDocStack extends StatelessWidget {
  const SettingsDocStack(this.children, {super.key, this.spacing = 14});
  final List<Widget> children;
  final double spacing;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      for (var i = 0; i < children.length; i++) ...[
        if (i > 0) SizedBox(height: spacing),
        children[i],
      ],
    ],
  );
}

class SettingsDocHeading extends StatelessWidget {
  const SettingsDocHeading(this.text, {super.key, this.bold = false});
  final String text;
  final bool bold;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    header: true,
    child: Text(
      text,
      style: TextStyle(
        fontSize: 15.5,
        fontWeight: bold ? FontWeight.bold : FontWeight.w600,
        color: Theme.of(context).colorScheme.onSurface,
      ),
    ),
  );
}

class SettingsDocProse extends StatelessWidget {
  const SettingsDocProse(this.markdown, {super.key, this.size = 14});
  final String markdown;
  final double size;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final appearance = DjlAppearance.of(context);
    return Semantics(
      container: true,
      child: MarkdownBody(
        data: markdown,
        fitContent: false,
        styleSheet: appearance
            .markdown(context)
            .copyWith(
              p: TextStyle(
                fontSize: size,
                color: colors.onSurfaceVariant,
                height: 1.2,
              ),
              code: TextStyle(
                fontFamily: appearance.font.codeFamily,
                fontSize: size,
                color: colors.onSurface,
              ),
            ),
      ),
    );
  }
}

class SettingsDocSection extends StatelessWidget {
  const SettingsDocSection(this.title, this.children, {super.key});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) =>
      SettingsDocStack([SettingsDocHeading(title), ...children]);
}

class SettingsDocBullets extends StatelessWidget {
  const SettingsDocBullets(this.items, {super.key});
  final List<String> items;

  @override
  Widget build(BuildContext context) {
    final tertiary = Theme.of(
      context,
    ).colorScheme.onSurface.withValues(alpha: .3);
    return SettingsDocStack([
      for (final item in items)
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ExcludeSemantics(
              child: SizedBox(
                width: 18,
                // The same dot the Privacy and Terms lists use.
                child: Text(
                  '•',
                  style: TextStyle(
                    fontSize: 13,
                    height: 1.3,
                    fontWeight: FontWeight.bold,
                    color: tertiary,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(child: SettingsDocProse(item)),
          ],
        ),
    ], spacing: 8);
  }
}

class SettingsDocCallout extends StatelessWidget {
  const SettingsDocCallout(this.asset, this.text, {super.key});
  final String asset;
  final String text;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final color = colors.onSurface;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: _surface(colors, .4),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              color: color.withValues(alpha: .1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: SizedBox.square(
              dimension: 28,
              child: Center(
                child: SvgPicture.asset(
                  'assets/icons/guide/$asset.svg',
                  width: 13,
                  height: 13,
                  excludeFromSemantics: true,
                  colorFilter: ColorFilter.mode(color, BlendMode.srcIn),
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(child: SettingsDocProse(text, size: 11)),
        ],
      ),
    );
  }
}

class SettingsDocIconRow extends StatelessWidget {
  const SettingsDocIconRow(this.icon, this.text, {super.key});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ExcludeSemantics(
          child: Container(
            width: 22,
            height: 22,
            decoration: BoxDecoration(
              color: DjlColors.of(context).tint(.05),
              borderRadius: BorderRadius.circular(6),
            ),
            child: Icon(icon, size: 12, color: colors.onSurfaceVariant),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(child: SettingsDocProse(text)),
      ],
    );
  }
}

class SettingsDocSpecRow extends StatelessWidget {
  const SettingsDocSpecRow(this.label, this.value, {super.key});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.baseline,
      textBaseline: TextBaseline.alphabetic,
      children: [
        SizedBox(
          width: 120,
          child: Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: colors.onSurfaceVariant,
            ),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            value,
            style: TextStyle(
              fontFamily: DjlAppearance.of(context).font.codeFamily,
              fontSize: 11,
              color: colors.onSurface,
            ),
          ),
        ),
      ],
    );
  }
}

/// A tinted panel matching the document callouts.
class SettingsDocPanel extends StatelessWidget {
  const SettingsDocPanel({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: _surface(Theme.of(context).colorScheme, .5),
      borderRadius: BorderRadius.circular(16),
    ),
    child: child,
  );
}

/// The GitHub source link and licence lines at the foot of About.
class SettingsDocSourceFooter extends StatelessWidget {
  const SettingsDocSourceFooter({
    super.key,
    required this.source,
    required this.lines,
  });
  final Uri source;
  final List<String> lines;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final secondary = colors.onSurfaceVariant;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: TextButton.icon(
            onPressed: () => openSettingsLink(context, source),
            style: TextButton.styleFrom(
              foregroundColor: secondary,
              backgroundColor: _surface(colors, .5),
              side: BorderSide(color: DjlColors.of(context).line(.06)),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
            ),
            icon: SvgPicture.asset(
              'assets/icons/command/GitHub_Invertocat_Black.svg',
              width: 14,
              height: 14,
              colorFilter: ColorFilter.mode(secondary, BlendMode.srcIn),
            ),
            label: Text(
              context.l10n.settingsOpenSource,
              style: const TextStyle(fontSize: 11),
            ),
          ),
        ),
        for (final line in lines) ...[
          const SizedBox(height: 10),
          Text(
            line,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 11, color: secondary),
          ),
        ],
      ],
    );
  }
}
