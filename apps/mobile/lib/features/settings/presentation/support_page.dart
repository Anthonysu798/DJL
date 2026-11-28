import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../../core/design/djl_icons.dart';
import '../../../l10n/l10n.dart';
import 'settings_document_page.dart';
import 'settings_group.dart';

const supportEmail = 'support@slcor.com';
final supportMailUri = Uri(scheme: 'mailto', path: supportEmail);
final supportIssuesUri = Uri.parse(
  'https://github.com/Anthonysu798/DJL/issues',
);
final supportSecurityUri = Uri.parse(
  'https://github.com/Anthonysu798/DJL/security/advisories/new',
);

class SupportPage extends StatelessWidget {
  const SupportPage({super.key, this.launch = launchSettingsLink});

  final SettingsLinkLauncher launch;

  Future<void> _email(BuildContext context) async {
    if (await launch(supportMailUri)) return;
    await Clipboard.setData(const ClipboardData(text: supportEmail));
    if (!context.mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(context.l10n.supportEmailCopied)));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final ink = Theme.of(context).colorScheme.onSurface;
    return SettingsDocumentPage(
      title: l10n.settingsChatSupport,
      sections: [
        SettingsDocProse(l10n.supportIntro),
        SettingsGroup(
          children: [
            SettingsLinkRow(
              title: l10n.supportEmailTitle,
              subtitle: supportEmail,
              leading: const Icon(DjlIcons.mail),
              onTap: () => _email(context),
            ),
            SettingsLinkRow(
              title: l10n.supportIssuesTitle,
              subtitle: l10n.supportIssuesSubtitle,
              leading: SvgPicture.asset(
                'assets/icons/command/GitHub_Invertocat_Black.svg',
                width: 20,
                height: 20,
                colorFilter: ColorFilter.mode(ink, BlendMode.srcIn),
              ),
              onTap: () =>
                  openSettingsLink(context, supportIssuesUri, launch: launch),
            ),
            SettingsLinkRow(
              title: l10n.supportSecurityTitle,
              subtitle: l10n.supportSecuritySubtitle,
              leading: const Icon(DjlIcons.shieldCheck),
              onTap: () =>
                  openSettingsLink(context, supportSecurityUri, launch: launch),
            ),
          ],
        ),
      ],
    );
  }
}
