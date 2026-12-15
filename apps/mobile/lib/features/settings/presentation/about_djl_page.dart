import 'package:flutter/material.dart';
import '../domain/legal_fill.dart';
import 'legal_pages.dart';
import 'settings_document_page.dart';
import 'settings_group.dart';
import 'support_page.dart';

import '../../../core/design/djl_icons.dart';
import '../../../l10n/l10n.dart';
import '../../../core/design/djl_tokens.dart';

final _source = Uri.parse('https://github.com/Anthonysu798/DJL');

class LocalAboutCard extends StatelessWidget {
  const LocalAboutCard({super.key});
  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    Widget row(String title, IconData icon, Widget Function() page) =>
        SettingsLinkRow(
          title: title,
          leading: Icon(icon),
          onTap: () => Navigator.of(
            context,
          ).push(MaterialPageRoute<void>(builder: (_) => page())),
        );
    return SettingsGroup(
      title: l10n.settingsAbout,
      footer: l10n.settingsAboutFooter,
      children: [
        row(
          l10n.settingsHowDjlWorks,
          DjlIcons.info,
          () => const AboutDjlPage(),
        ),
        row(l10n.settingsChatSupport, DjlIcons.mail, () => const SupportPage()),
        row(
          l10n.settingsPrivacyPolicy,
          DjlIcons.hand,
          () => const PrivacyPolicyPage(),
        ),
        row(
          l10n.settingsTermsOfUse,
          DjlIcons.document,
          () => const TermsOfUsePage(),
        ),
      ],
    );
  }
}

const _copyright = '© 2026 Emanuele Di Pietro · © 2026 Anthony Su';

class AboutDjlPage extends StatelessWidget {
  const AboutDjlPage({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return SettingsDocumentPage(
      title: l10n.settingsAboutDjl,
      sections: [
        SettingsDocStack([
          const SettingsDocHeading('DJL', bold: true),
          SettingsDocProse(l10n.aboutIntro),
          SettingsDocCallout('central-imac', l10n.aboutIntroNote),
        ]),
        SettingsDocSection(l10n.aboutRouteTitle, [
          const _RouteDiagram(),
          SettingsDocProse(l10n.aboutRouteNote),
        ]),
        SettingsDocSection(l10n.aboutPairingTitle, [
          SettingsDocBullets([
            l10n.aboutPairingQr,
            l10n.aboutPairingSecret,
            l10n.aboutPairingCode,
            l10n.aboutPairingTrust,
          ]),
        ]),
        SettingsDocSection(l10n.aboutEncryptionTitle, [
          SettingsDocSpecRow(
            l10n.aboutSpecKeyExchange,
            l10n.aboutSpecKeyExchangeValue,
          ),
          SettingsDocSpecRow(
            l10n.aboutSpecIdentity,
            l10n.aboutSpecIdentityValue,
          ),
          SettingsDocSpecRow(l10n.aboutSpecKeys, l10n.aboutSpecKeysValue),
          SettingsDocSpecRow(l10n.aboutSpecCipher, 'AES-256-GCM'),
          SettingsDocSpecRow(l10n.aboutSpecReplay, l10n.aboutSpecReplayValue),
        ]),
        SettingsDocSection(l10n.aboutRelayTitle, [
          SettingsDocProse(l10n.aboutRelayIntro),
          SettingsDocBullets([
            l10n.aboutRelaySeesDevices,
            l10n.aboutRelaySeesName,
            l10n.aboutRelaySeesIp,
            l10n.aboutRelaySeesTraffic,
            l10n.aboutRelaySeesPresence,
            l10n.aboutRelaySeesPushTokens,
            l10n.aboutRelaySeesPushRouting,
            l10n.aboutRelaySeesRateLimits,
          ]),
          SettingsDocProse(l10n.aboutRelayHosting(LegalFill.relayHosting)),
        ]),
        SettingsDocSection(l10n.aboutNotificationsTitle, [
          SettingsDocProse(l10n.aboutNotificationsBody),
        ]),
        SettingsDocSection(l10n.aboutCloudTitle, [
          SettingsDocCallout('central-shield-check', l10n.aboutCloudBody),
        ]),
        SettingsDocSection(l10n.aboutReportsTitle, [
          SettingsDocProse(l10n.aboutReportsBody),
        ]),
        SettingsDocSection(l10n.aboutPhoneTitle, [
          SettingsDocIconRow(DjlIcons.lock, l10n.aboutPhoneKeys),
          SettingsDocIconRow(DjlIcons.hiddenFill, l10n.aboutPhoneCache),
          SettingsDocIconRow(DjlIcons.mic, l10n.aboutPhoneVoice),
          SettingsDocIconRow(DjlIcons.hand, l10n.aboutPhoneNoAnalytics),
        ]),
        SettingsDocSection(l10n.aboutGroupsTitle, [
          SettingsDocCallout('central-devices-2', l10n.aboutGroupsBody),
        ]),
      ],
      footer: [
        SettingsDocSourceFooter(
          source: _source,
          lines: [l10n.settingsMitLicense, _copyright],
        ),
      ],
    );
  }
}

/// Phone → relay → bridge → server → agents, one row per hop.
class _RouteDiagram extends StatelessWidget {
  const _RouteDiagram();

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final l10n = context.l10n;
    final secondary = colors.onSurfaceVariant;
    final tertiary = colors.onSurface.withValues(alpha: .3);
    final largeText = MediaQuery.textScalerOf(context).scale(11) > 16.5;
    Widget endpoint(String text, TextAlign align) => Text(
      text,
      textAlign: align,
      style: TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w600,
        color: colors.onSurface,
      ),
    );
    Widget connection(String via) => Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(DjlIcons.arrowRight, size: 9, color: tertiary),
        const SizedBox(height: 2),
        Text(
          via,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 10,
            fontStyle: FontStyle.italic,
            color: secondary,
          ),
        ),
      ],
    );
    final encrypted = l10n.aboutRouteViaEncrypted,
        local = l10n.aboutRouteViaLocal;
    final routes = [
      (l10n.aboutRoutePhone, encrypted, l10n.aboutRouteRelay),
      (l10n.aboutRouteRelay, encrypted, l10n.aboutRouteBridge),
      (l10n.aboutRouteBridge, local, l10n.aboutRouteServer),
      (l10n.aboutRouteServer, local, l10n.aboutRouteAgents),
    ];
    return SettingsDocPanel(
      child: Column(
        children: [
          for (var i = 0; i < routes.length; i++) ...[
            Semantics(
              container: true,
              label: l10n.aboutRouteHopLabel(
                routes[i].$1,
                routes[i].$3,
                routes[i].$2,
              ),
              excludeSemantics: true,
              child: largeText
                  ? SettingsDocStack([
                      endpoint(routes[i].$1, TextAlign.center),
                      connection(routes[i].$2),
                      endpoint(routes[i].$3, TextAlign.center),
                    ], spacing: 6)
                  : Row(
                      children: [
                        Expanded(
                          child: endpoint(routes[i].$1, TextAlign.right),
                        ),
                        const SizedBox(width: 10),
                        SizedBox(width: 90, child: connection(routes[i].$2)),
                        const SizedBox(width: 10),
                        Expanded(child: endpoint(routes[i].$3, TextAlign.left)),
                      ],
                    ),
            ),
            if (i < routes.length - 1)
              ExcludeSemantics(
                child: Container(
                  width: 1,
                  height: 14,
                  color: DjlColors.of(context).line(.06),
                ),
              ),
          ],
        ],
      ),
    );
  }
}
