import 'package:flutter/material.dart';

import '../../../l10n/l10n.dart';
import '../domain/legal_fill.dart';
import 'settings_document_page.dart';

Widget _header(AppLocalizations l10n) => SettingsDocStack([
  const SettingsDocHeading('DJL', bold: true),
  SettingsDocProse(l10n.legalEffective(LegalFill.effectiveDate)),
  SettingsDocProse(
    l10n.legalOperator(LegalFill.operatorName, LegalFill.operatorAddress),
  ),
]);

Widget _section(String title, String body) =>
    SettingsDocSection(title, [SettingsDocProse(body)]);

class PrivacyPolicyPage extends StatelessWidget {
  const PrivacyPolicyPage({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return SettingsDocumentPage(
      title: l10n.settingsPrivacyPolicy,
      sections: [
        _header(l10n),
        _section(l10n.legalPrivacyScopeTitle, l10n.legalPrivacyScopeBody),
        _section(l10n.legalPrivacyComputerTitle, l10n.legalPrivacyComputerBody),
        _section(
          l10n.legalPrivacyRelayTitle,
          l10n.legalPrivacyRelayBody(LegalFill.relayHosting),
        ),
        _section(
          l10n.legalPrivacyNotificationsTitle,
          l10n.legalPrivacyNotificationsBody,
        ),
        _section(l10n.legalPrivacyCloudTitle, l10n.legalPrivacyCloudBody),
        _section(
          l10n.legalPrivacyReviewTitle,
          l10n.legalPrivacyReviewBody(LegalFill.humanReviewAndTraining),
        ),
        _section(
          l10n.legalPrivacySharingTitle,
          l10n.legalPrivacySharingBody(
            LegalFill.subprocessors,
            LegalFill.processingCountries,
          ),
        ),
        _section(l10n.legalPrivacyReportsTitle, l10n.legalPrivacyReportsBody),
        _section(
          l10n.legalPrivacyRetentionTitle,
          l10n.legalPrivacyRetentionBody(LegalFill.retention),
        ),
        _section(
          l10n.legalPrivacyChoicesTitle,
          l10n.legalPrivacyChoicesBody(LegalFill.privacyRequests),
        ),
        _section(l10n.legalPrivacyChildrenTitle, l10n.legalPrivacyChildrenBody),
        _section(l10n.legalPrivacyChangesTitle, l10n.legalPrivacyChangesBody),
      ],
    );
  }
}

class TermsOfUsePage extends StatelessWidget {
  const TermsOfUsePage({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return SettingsDocumentPage(
      title: l10n.settingsTermsOfUse,
      sections: [
        _header(l10n),
        _section(l10n.legalTermsScopeTitle, l10n.legalTermsScopeBody),
        _section(l10n.legalTermsAgentsTitle, l10n.legalTermsAgentsBody),
        _section(l10n.legalTermsRelayTitle, l10n.legalTermsRelayBody),
        _section(l10n.legalTermsAccountTitle, l10n.legalTermsAccountBody),
        _section(l10n.legalTermsContentTitle, l10n.legalTermsContentBody),
        _section(
          l10n.legalTermsBillingTitle,
          l10n.legalTermsBillingBody(LegalFill.billingTerms),
        ),
        _section(l10n.legalTermsClosureTitle, l10n.legalTermsClosureBody),
        _section(
          l10n.legalTermsDisputesTitle,
          l10n.legalTermsDisputesBody(LegalFill.governingLaw),
        ),
        _section(l10n.legalTermsChangesTitle, l10n.legalTermsChangesBody),
      ],
    );
  }
}
