import '../../../l10n/app_localizations.dart';

/// The computer writes its usage lines in English ("Credits", "2M tokens",
/// "$5.00 remaining"). This reads the known ones in the phone's language and
/// passes anything else through as the computer wrote it.
String usageLineText(AppLocalizations l10n, String text) {
  final value = text.trim();
  switch (value) {
    case 'Credits':
      return l10n.usageLineCredits;
    case 'On-demand':
      return l10n.usageLineOnDemand;
    case 'Extra usage':
      return l10n.usageLineExtraUsage;
    case '1 recent session':
      return l10n.usageLineOneSession;
  }
  for (final (pattern, read) in <(RegExp, String Function(RegExpMatch))>[
    (RegExp(r'^(\d+)h$'), (m) => l10n.usageLineHours(m[1]!)),
    (RegExp(r'^(\d+)d$'), (m) => l10n.usageLineDays(m[1]!)),
    (
      RegExp(r'^(.+) of (.+) remaining$'),
      (m) => l10n.usageLineOfRemaining(m[1]!, m[2]!),
    ),
    (RegExp(r'^(.+) remaining$'), (m) => l10n.usageLineRemaining(m[1]!)),
    (RegExp(r'^(\S+) tokens$'), (m) => l10n.usageLineTokens(m[1]!)),
    (RegExp(r'^(\S+) recent sessions$'), (m) => l10n.usageLineSessions(m[1]!)),
  ]) {
    if (pattern.firstMatch(value) case final match?) return read(match);
  }
  return text;
}
