import '../../../l10n/l10n.dart';

/// A bot template's name, one-liner and "Try asking" questions in the phone's
/// language (the desktop's `bots.presets.<id>.*`); null for a template this
/// phone has no words for yet, which it leaves out.
({String name, String description, List<String> starters})? botTemplateText(
  AppLocalizations l10n,
  String id,
) => switch (id) {
  'assistant' => (
    name: l10n.botsTemplateAssistantName,
    description: l10n.botsTemplateAssistantDescription,
    starters: [
      l10n.botsTemplateAssistantStarter1,
      l10n.botsTemplateAssistantStarter2,
      l10n.botsTemplateAssistantStarter3,
    ],
  ),
  'researcher' => (
    name: l10n.botsTemplateResearcherName,
    description: l10n.botsTemplateResearcherDescription,
    starters: [
      l10n.botsTemplateResearcherStarter1,
      l10n.botsTemplateResearcherStarter2,
      l10n.botsTemplateResearcherStarter3,
    ],
  ),
  'writer' => (
    name: l10n.botsTemplateWriterName,
    description: l10n.botsTemplateWriterDescription,
    starters: [
      l10n.botsTemplateWriterStarter1,
      l10n.botsTemplateWriterStarter2,
      l10n.botsTemplateWriterStarter3,
    ],
  ),
  'developer' => (
    name: l10n.botsTemplateDeveloperName,
    description: l10n.botsTemplateDeveloperDescription,
    starters: [
      l10n.botsTemplateDeveloperStarter1,
      l10n.botsTemplateDeveloperStarter2,
      l10n.botsTemplateDeveloperStarter3,
    ],
  ),
  'analyst' => (
    name: l10n.botsTemplateAnalystName,
    description: l10n.botsTemplateAnalystDescription,
    starters: [
      l10n.botsTemplateAnalystStarter1,
      l10n.botsTemplateAnalystStarter2,
      l10n.botsTemplateAnalystStarter3,
    ],
  ),
  'presenter' => (
    name: l10n.botsTemplatePresenterName,
    description: l10n.botsTemplatePresenterDescription,
    starters: [
      l10n.botsTemplatePresenterStarter1,
      l10n.botsTemplatePresenterStarter2,
      l10n.botsTemplatePresenterStarter3,
    ],
  ),
  'social' => (
    name: l10n.botsTemplateSocialName,
    description: l10n.botsTemplateSocialDescription,
    starters: [
      l10n.botsTemplateSocialStarter1,
      l10n.botsTemplateSocialStarter2,
      l10n.botsTemplateSocialStarter3,
    ],
  ),
  'computer' => (
    name: l10n.botsTemplateComputerName,
    description: l10n.botsTemplateComputerDescription,
    starters: [
      l10n.botsTemplateComputerStarter1,
      l10n.botsTemplateComputerStarter2,
      l10n.botsTemplateComputerStarter3,
    ],
  ),
  'translator' => (
    name: l10n.botsTemplateTranslatorName,
    description: l10n.botsTemplateTranslatorDescription,
    starters: [
      l10n.botsTemplateTranslatorStarter1,
      l10n.botsTemplateTranslatorStarter2,
      l10n.botsTemplateTranslatorStarter3,
    ],
  ),
  'seo' => (
    name: l10n.botsTemplateSeoName,
    description: l10n.botsTemplateSeoDescription,
    starters: [
      l10n.botsTemplateSeoStarter1,
      l10n.botsTemplateSeoStarter2,
      l10n.botsTemplateSeoStarter3,
    ],
  ),
  'growth' => (
    name: l10n.botsTemplateGrowthName,
    description: l10n.botsTemplateGrowthDescription,
    starters: [
      l10n.botsTemplateGrowthStarter1,
      l10n.botsTemplateGrowthStarter2,
      l10n.botsTemplateGrowthStarter3,
    ],
  ),
  'sales' => (
    name: l10n.botsTemplateSalesName,
    description: l10n.botsTemplateSalesDescription,
    starters: [
      l10n.botsTemplateSalesStarter1,
      l10n.botsTemplateSalesStarter2,
      l10n.botsTemplateSalesStarter3,
    ],
  ),
  'money' => (
    name: l10n.botsTemplateMoneyName,
    description: l10n.botsTemplateMoneyDescription,
    starters: [
      l10n.botsTemplateMoneyStarter1,
      l10n.botsTemplateMoneyStarter2,
      l10n.botsTemplateMoneyStarter3,
    ],
  ),
  _ => null,
};

/// A template routine's label (what it does and when) and the short name the
/// routine gets; null for one this phone has no words for.
({String label, String name})? botTemplateRoutineText(
  AppLocalizations l10n,
  String templateId,
  String routineId,
) => switch ('$templateId.$routineId') {
  'analyst.weeklyMetrics' => (
    label: l10n.botsTemplateAnalystRoutineWeeklyMetrics,
    name: l10n.botsTemplateAnalystRoutineNameWeeklyMetrics,
  ),
  'seo.weeklyAudit' => (
    label: l10n.botsTemplateSeoRoutineWeeklyAudit,
    name: l10n.botsTemplateSeoRoutineNameWeeklyAudit,
  ),
  'seo.weeklyBriefs' => (
    label: l10n.botsTemplateSeoRoutineWeeklyBriefs,
    name: l10n.botsTemplateSeoRoutineNameWeeklyBriefs,
  ),
  'growth.weeklyPlan' => (
    label: l10n.botsTemplateGrowthRoutineWeeklyPlan,
    name: l10n.botsTemplateGrowthRoutineNameWeeklyPlan,
  ),
  'growth.weeklyResults' => (
    label: l10n.botsTemplateGrowthRoutineWeeklyResults,
    name: l10n.botsTemplateGrowthRoutineNameWeeklyResults,
  ),
  'sales.dailyFollowUps' => (
    label: l10n.botsTemplateSalesRoutineDailyFollowUps,
    name: l10n.botsTemplateSalesRoutineNameDailyFollowUps,
  ),
  'money.dailyDigest' => (
    label: l10n.botsTemplateMoneyRoutineDailyDigest,
    name: l10n.botsTemplateMoneyRoutineNameDailyDigest,
  ),
  'money.weeklyUnpaid' => (
    label: l10n.botsTemplateMoneyRoutineWeeklyUnpaid,
    name: l10n.botsTemplateMoneyRoutineNameWeeklyUnpaid,
  ),
  _ => null,
};
