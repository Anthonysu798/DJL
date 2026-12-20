import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_es.dart';
import 'app_localizations_fr.dart';
import 'app_localizations_ja.dart';
import 'app_localizations_ko.dart';
import 'app_localizations_zh.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('es'),
    Locale('fr'),
    Locale('ja'),
    Locale('ko'),
    Locale('zh'),
    Locale.fromSubtags(languageCode: 'zh', scriptCode: 'Hant'),
  ];

  /// The product name. Never translated.
  ///
  /// In en, this message translates to:
  /// **'DJL'**
  String get appName;

  /// No description provided for @commonCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get commonCancel;

  /// No description provided for @commonTryAgain.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get commonTryAgain;

  /// No description provided for @chatUiAccessAskTitle.
  ///
  /// In en, this message translates to:
  /// **'Ask for approval'**
  String get chatUiAccessAskTitle;

  /// No description provided for @chatUiAccessAskDetail.
  ///
  /// In en, this message translates to:
  /// **'Always ask to edit external files and use the internet'**
  String get chatUiAccessAskDetail;

  /// No description provided for @chatUiAccessAutoTitle.
  ///
  /// In en, this message translates to:
  /// **'Approve for me'**
  String get chatUiAccessAutoTitle;

  /// No description provided for @chatUiAccessAutoDetail.
  ///
  /// In en, this message translates to:
  /// **'Only ask for actions detected as potentially unsafe'**
  String get chatUiAccessAutoDetail;

  /// No description provided for @chatUiAccessFullTitle.
  ///
  /// In en, this message translates to:
  /// **'Full access'**
  String get chatUiAccessFullTitle;

  /// No description provided for @chatUiAccessFullDetail.
  ///
  /// In en, this message translates to:
  /// **'Full computer access (elevated risk)'**
  String get chatUiAccessFullDetail;

  /// No description provided for @chatUiAccessHint.
  ///
  /// In en, this message translates to:
  /// **'Changes how Codex requests permission'**
  String get chatUiAccessHint;

  /// No description provided for @chatUiAccessFullConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Allow full desktop access?'**
  String get chatUiAccessFullConfirmTitle;

  /// No description provided for @chatUiAccessFullConfirmBody.
  ///
  /// In en, this message translates to:
  /// **'The agent can change files and run commands outside the workspace without asking for approval.'**
  String get chatUiAccessFullConfirmBody;

  /// No description provided for @chatUiAccessFullConfirm.
  ///
  /// In en, this message translates to:
  /// **'Allow full access'**
  String get chatUiAccessFullConfirm;

  /// No description provided for @chatUiAttentionNoMatches.
  ///
  /// In en, this message translates to:
  /// **'No matching attention items'**
  String get chatUiAttentionNoMatches;

  /// No description provided for @chatUiAttentionAllCaughtUp.
  ///
  /// In en, this message translates to:
  /// **'You\'re all caught up'**
  String get chatUiAttentionAllCaughtUp;

  /// No description provided for @chatUiAttentionNoMatchesHint.
  ///
  /// In en, this message translates to:
  /// **'Try a different project, chat, or status.'**
  String get chatUiAttentionNoMatchesHint;

  /// No description provided for @chatUiAttentionEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Approvals, agent questions, failed runs, and completed work will appear here.'**
  String get chatUiAttentionEmptyHint;

  /// No description provided for @chatUiAttentionNeedsYou.
  ///
  /// In en, this message translates to:
  /// **'NEEDS YOU'**
  String get chatUiAttentionNeedsYou;

  /// No description provided for @chatUiAttentionReadyToReview.
  ///
  /// In en, this message translates to:
  /// **'READY TO REVIEW'**
  String get chatUiAttentionReadyToReview;

  /// No description provided for @chatUiAgoNow.
  ///
  /// In en, this message translates to:
  /// **'now'**
  String get chatUiAgoNow;

  /// No description provided for @chatUiAgoMinutes.
  ///
  /// In en, this message translates to:
  /// **'{minutes}m ago'**
  String chatUiAgoMinutes(int minutes);

  /// No description provided for @chatUiAgoHours.
  ///
  /// In en, this message translates to:
  /// **'{hours}h ago'**
  String chatUiAgoHours(int hours);

  /// No description provided for @chatUiAgoDays.
  ///
  /// In en, this message translates to:
  /// **'{days}d ago'**
  String chatUiAgoDays(int days);

  /// No description provided for @chatUiAttentionTitle.
  ///
  /// In en, this message translates to:
  /// **'Attention'**
  String get chatUiAttentionTitle;

  /// No description provided for @chatUiAttentionConnectionChanged.
  ///
  /// In en, this message translates to:
  /// **'Connection changed. Go back to reopen Attention.'**
  String get chatUiAttentionConnectionChanged;

  /// No description provided for @chatUiAttentionSearch.
  ///
  /// In en, this message translates to:
  /// **'Search attention'**
  String get chatUiAttentionSearch;

  /// No description provided for @appSavedConnectionsUnreadable.
  ///
  /// In en, this message translates to:
  /// **'Saved desktop connection details could not be read. Your saved connections have been kept.'**
  String get appSavedConnectionsUnreadable;

  /// No description provided for @appRestoreMacsFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not restore saved computers. Unlock your device and retry.'**
  String get appRestoreMacsFailed;

  /// No description provided for @appLinkedConversationFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open the linked conversation. Check your connection and retry.'**
  String get appLinkedConversationFailed;

  /// No description provided for @appLinkedAccountUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Account details are still unavailable. Retry the linked conversation when they load.'**
  String get appLinkedAccountUnavailable;

  /// No description provided for @appAccountStillLoading.
  ///
  /// In en, this message translates to:
  /// **'Account details are still loading. Please try again.'**
  String get appAccountStillLoading;

  /// No description provided for @appRenameChat.
  ///
  /// In en, this message translates to:
  /// **'Rename chat'**
  String get appRenameChat;

  /// No description provided for @appRenameChatPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get appRenameChatPlaceholder;

  /// No description provided for @appSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get appSave;

  /// No description provided for @appOpenNavigation.
  ///
  /// In en, this message translates to:
  /// **'Open navigation'**
  String get appOpenNavigation;

  /// No description provided for @appAccountUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Account details are unavailable.'**
  String get appAccountUnavailable;

  /// No description provided for @appRetryAccount.
  ///
  /// In en, this message translates to:
  /// **'Retry account'**
  String get appRetryAccount;

  /// No description provided for @appImages.
  ///
  /// In en, this message translates to:
  /// **'Images'**
  String get appImages;

  /// No description provided for @appNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get appNotifications;

  /// No description provided for @appRetryLinkedConversation.
  ///
  /// In en, this message translates to:
  /// **'Retry linked conversation'**
  String get appRetryLinkedConversation;

  /// No description provided for @coreBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get coreBack;

  /// No description provided for @coreMenu.
  ///
  /// In en, this message translates to:
  /// **'Menu'**
  String get coreMenu;

  /// No description provided for @coreChatActions.
  ///
  /// In en, this message translates to:
  /// **'Chat actions'**
  String get coreChatActions;

  /// No description provided for @coreSessionEnded.
  ///
  /// In en, this message translates to:
  /// **'Your session has ended. Please sign in again.'**
  String get coreSessionEnded;

  /// No description provided for @coreCloudRequestFailed.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud request failed ({status}).'**
  String coreCloudRequestFailed(int status);

  /// No description provided for @coreAccountChanged.
  ///
  /// In en, this message translates to:
  /// **'The account changed.'**
  String get coreAccountChanged;

  /// No description provided for @corePleaseSignIn.
  ///
  /// In en, this message translates to:
  /// **'Please sign in.'**
  String get corePleaseSignIn;

  /// No description provided for @coreNoAccessToken.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud returned no access token.'**
  String get coreNoAccessToken;

  /// No description provided for @coreCloudTimeout.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud took too long to respond.'**
  String get coreCloudTimeout;

  /// No description provided for @coreCloudUnreachable.
  ///
  /// In en, this message translates to:
  /// **'Could not reach DJL Cloud. Check your connection.'**
  String get coreCloudUnreachable;

  /// No description provided for @corePleaseSignInAgain.
  ///
  /// In en, this message translates to:
  /// **'Please sign in again.'**
  String get corePleaseSignInAgain;

  /// No description provided for @coreInvalidPushRegistration.
  ///
  /// In en, this message translates to:
  /// **'Invalid notification registration.'**
  String get coreInvalidPushRegistration;

  /// No description provided for @corePushNotAcknowledged.
  ///
  /// In en, this message translates to:
  /// **'Registration was not acknowledged.'**
  String get corePushNotAcknowledged;

  /// No description provided for @coreCloudResponseUnreadable.
  ///
  /// In en, this message translates to:
  /// **'This version could not read the DJL Cloud response.'**
  String get coreCloudResponseUnreadable;

  /// No description provided for @coreInvalidDesktopEnvelope.
  ///
  /// In en, this message translates to:
  /// **'Invalid or replayed desktop envelope.'**
  String get coreInvalidDesktopEnvelope;

  /// No description provided for @coreDesktopMessageUnauthenticated.
  ///
  /// In en, this message translates to:
  /// **'Could not authenticate the desktop message.'**
  String get coreDesktopMessageUnauthenticated;

  /// No description provided for @gitThreadChangedReopenAction.
  ///
  /// In en, this message translates to:
  /// **'Thread activity changed. Reopen this branch or worktree action.'**
  String get gitThreadChangedReopenAction;

  /// No description provided for @gitWaitForThread.
  ///
  /// In en, this message translates to:
  /// **'Wait until this thread finishes before changing branches or worktrees.'**
  String get gitWaitForThread;

  /// No description provided for @gitWaitForOperation.
  ///
  /// In en, this message translates to:
  /// **'Wait for the current Git operation to finish before changing branches or worktrees.'**
  String get gitWaitForOperation;

  /// No description provided for @gitNotRepositorySentence.
  ///
  /// In en, this message translates to:
  /// **'This folder is not a Git repository.'**
  String get gitNotRepositorySentence;

  /// No description provided for @gitNotRepository.
  ///
  /// In en, this message translates to:
  /// **'This folder is not a Git repository'**
  String get gitNotRepository;

  /// No description provided for @gitNoLongerRepository.
  ///
  /// In en, this message translates to:
  /// **'This folder is no longer a Git repository. Refresh before creating a branch or worktree.'**
  String get gitNoLongerRepository;

  /// No description provided for @gitContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get gitContinue;

  /// No description provided for @gitOk.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get gitOk;

  /// No description provided for @gitCreate.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get gitCreate;

  /// No description provided for @gitClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get gitClose;

  /// No description provided for @gitDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get gitDone;

  /// No description provided for @gitGenerating.
  ///
  /// In en, this message translates to:
  /// **'Generating…'**
  String get gitGenerating;

  /// No description provided for @gitGenerateMessage.
  ///
  /// In en, this message translates to:
  /// **'Generate message'**
  String get gitGenerateMessage;

  /// No description provided for @gitCommitAllTitle.
  ///
  /// In en, this message translates to:
  /// **'Commit all current changes'**
  String get gitCommitAllTitle;

  /// No description provided for @gitCommitPublishTitle.
  ///
  /// In en, this message translates to:
  /// **'Commit and publish changes'**
  String get gitCommitPublishTitle;

  /// No description provided for @gitCommitMessageLabel.
  ///
  /// In en, this message translates to:
  /// **'Commit message'**
  String get gitCommitMessageLabel;

  /// No description provided for @gitPublishBranchTitle.
  ///
  /// In en, this message translates to:
  /// **'Publish this branch?'**
  String get gitPublishBranchTitle;

  /// No description provided for @gitPublishCommitPushBody.
  ///
  /// In en, this message translates to:
  /// **'Commit all current changes and push this branch to its remote.'**
  String get gitPublishCommitPushBody;

  /// No description provided for @gitPublishFeatureBranchPrBody.
  ///
  /// In en, this message translates to:
  /// **'Prepare a feature branch, commit all changes, push the branch, and create a pull request on GitHub.'**
  String get gitPublishFeatureBranchPrBody;

  /// No description provided for @gitPublishCommitPrBody.
  ///
  /// In en, this message translates to:
  /// **'Commit all changes, push the branch, and create a pull request on GitHub.'**
  String get gitPublishCommitPrBody;

  /// No description provided for @gitCommitCreateSwitch.
  ///
  /// In en, this message translates to:
  /// **'Commit, Create & Switch'**
  String get gitCommitCreateSwitch;

  /// No description provided for @gitCreateManagedWorktree.
  ///
  /// In en, this message translates to:
  /// **'Create managed worktree'**
  String get gitCreateManagedWorktree;

  /// No description provided for @gitCreateWorktree.
  ///
  /// In en, this message translates to:
  /// **'Create worktree'**
  String get gitCreateWorktree;

  /// No description provided for @gitBranchName.
  ///
  /// In en, this message translates to:
  /// **'Branch name'**
  String get gitBranchName;

  /// No description provided for @gitBaseBranch.
  ///
  /// In en, this message translates to:
  /// **'Base branch'**
  String get gitBaseBranch;

  /// No description provided for @gitMoveCurrentChanges.
  ///
  /// In en, this message translates to:
  /// **'Move current changes'**
  String get gitMoveCurrentChanges;

  /// No description provided for @gitCopyCurrentChanges.
  ///
  /// In en, this message translates to:
  /// **'Copy current changes'**
  String get gitCopyCurrentChanges;

  /// No description provided for @gitLeaveChangesHere.
  ///
  /// In en, this message translates to:
  /// **'Leave changes here'**
  String get gitLeaveChangesHere;

  /// No description provided for @gitInitializeTitle.
  ///
  /// In en, this message translates to:
  /// **'Initialize Git?'**
  String get gitInitializeTitle;

  /// No description provided for @gitInitializeBody.
  ///
  /// In en, this message translates to:
  /// **'Create a Git repository in this workspace.'**
  String get gitInitializeBody;

  /// No description provided for @gitPushTitle.
  ///
  /// In en, this message translates to:
  /// **'Push branch?'**
  String get gitPushTitle;

  /// No description provided for @gitPushBody.
  ///
  /// In en, this message translates to:
  /// **'Push the committed changes to the configured remote.'**
  String get gitPushBody;

  /// No description provided for @gitLocalChangesNeedAttention.
  ///
  /// In en, this message translates to:
  /// **'Local changes need attention'**
  String get gitLocalChangesNeedAttention;

  /// No description provided for @gitUpdateRepositoryTitle.
  ///
  /// In en, this message translates to:
  /// **'Update repository?'**
  String get gitUpdateRepositoryTitle;

  /// No description provided for @gitDirtyAndBehindBody.
  ///
  /// In en, this message translates to:
  /// **'You have local changes and the remote branch moved ahead. Pull with rebase only if you\'re ready to reconcile those changes.'**
  String get gitDirtyAndBehindBody;

  /// No description provided for @gitPullBody.
  ///
  /// In en, this message translates to:
  /// **'Pull remote commits into this branch.'**
  String get gitPullBody;

  /// No description provided for @gitPullAndRebase.
  ///
  /// In en, this message translates to:
  /// **'Pull & Rebase'**
  String get gitPullAndRebase;

  /// No description provided for @gitUpdate.
  ///
  /// In en, this message translates to:
  /// **'Update'**
  String get gitUpdate;

  /// No description provided for @gitTransferChangesTitle.
  ///
  /// In en, this message translates to:
  /// **'Transfer changes'**
  String get gitTransferChangesTitle;

  /// No description provided for @gitTargetWorkspacePath.
  ///
  /// In en, this message translates to:
  /// **'Target workspace path'**
  String get gitTargetWorkspacePath;

  /// No description provided for @gitRemoveWorktreeTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove this worktree?'**
  String get gitRemoveWorktreeTitle;

  /// No description provided for @gitRemoveWorktreeBody.
  ///
  /// In en, this message translates to:
  /// **'Remove the managed worktree for this branch. The desktop will refuse to remove the main checkout.'**
  String get gitRemoveWorktreeBody;

  /// No description provided for @gitDiscardTitle.
  ///
  /// In en, this message translates to:
  /// **'Discard local changes?'**
  String get gitDiscardTitle;

  /// No description provided for @gitDiscardBody.
  ///
  /// In en, this message translates to:
  /// **'Discard local file changes and reset this branch to its remote.'**
  String get gitDiscardBody;

  /// No description provided for @gitPrDraftTitle.
  ///
  /// In en, this message translates to:
  /// **'Pull request draft'**
  String get gitPrDraftTitle;

  /// No description provided for @gitCopyDraft.
  ///
  /// In en, this message translates to:
  /// **'Copy draft'**
  String get gitCopyDraft;

  /// No description provided for @gitCreatePrTitle.
  ///
  /// In en, this message translates to:
  /// **'Create pull request?'**
  String get gitCreatePrTitle;

  /// No description provided for @gitCreatePrBody.
  ///
  /// In en, this message translates to:
  /// **'The desktop will push this branch if needed, generate a title and description from the committed changes, and create the pull request on GitHub.'**
  String get gitCreatePrBody;

  /// No description provided for @gitNoChangesToShow.
  ///
  /// In en, this message translates to:
  /// **'There are no repository changes to show.'**
  String get gitNoChangesToShow;

  /// No description provided for @gitBranchSwitchFailed.
  ///
  /// In en, this message translates to:
  /// **'Branch Switch Failed'**
  String get gitBranchSwitchFailed;

  /// No description provided for @gitBranchOpenElsewhere.
  ///
  /// In en, this message translates to:
  /// **'Cannot switch branches: this branch is already open in another worktree.'**
  String get gitBranchOpenElsewhere;

  /// No description provided for @gitErrorTitle.
  ///
  /// In en, this message translates to:
  /// **'Git Error'**
  String get gitErrorTitle;

  /// No description provided for @gitOpenPr.
  ///
  /// In en, this message translates to:
  /// **'Open PR'**
  String get gitOpenPr;

  /// No description provided for @gitLoadingChanges.
  ///
  /// In en, this message translates to:
  /// **'Loading changes'**
  String get gitLoadingChanges;

  /// No description provided for @gitLoadingChangesEllipsis.
  ///
  /// In en, this message translates to:
  /// **'Loading changes…'**
  String get gitLoadingChangesEllipsis;

  /// No description provided for @gitChangesUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Changes unavailable'**
  String get gitChangesUnavailable;

  /// No description provided for @gitNoChanges.
  ///
  /// In en, this message translates to:
  /// **'No changes'**
  String get gitNoChanges;

  /// No description provided for @gitDesktopChanged.
  ///
  /// In en, this message translates to:
  /// **'Connected desktop changed. Reopen Git from its workspace.'**
  String get gitDesktopChanged;

  /// No description provided for @gitChooseWorkspace.
  ///
  /// In en, this message translates to:
  /// **'Choose a desktop workspace before using Git.'**
  String get gitChooseWorkspace;

  /// No description provided for @gitWorking.
  ///
  /// In en, this message translates to:
  /// **'Working…'**
  String get gitWorking;

  /// No description provided for @gitRetryStatus.
  ///
  /// In en, this message translates to:
  /// **'Retry Git status'**
  String get gitRetryStatus;

  /// No description provided for @gitWorktreeUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Worktree unavailable'**
  String get gitWorktreeUnavailable;

  /// No description provided for @gitActionsLabel.
  ///
  /// In en, this message translates to:
  /// **'Git actions'**
  String get gitActionsLabel;

  /// No description provided for @gitRefreshStatus.
  ///
  /// In en, this message translates to:
  /// **'Refresh Git status'**
  String get gitRefreshStatus;

  /// No description provided for @gitShowMenu.
  ///
  /// In en, this message translates to:
  /// **'Show menu'**
  String get gitShowMenu;

  /// No description provided for @gitInitializeRepository.
  ///
  /// In en, this message translates to:
  /// **'Initialize repository'**
  String get gitInitializeRepository;

  /// No description provided for @gitCreateBranch.
  ///
  /// In en, this message translates to:
  /// **'Create branch'**
  String get gitCreateBranch;

  /// No description provided for @gitTransferToWorkspace.
  ///
  /// In en, this message translates to:
  /// **'Transfer changes to workspace'**
  String get gitTransferToWorkspace;

  /// No description provided for @gitRemoveManagedWorktree.
  ///
  /// In en, this message translates to:
  /// **'Remove managed worktree'**
  String get gitRemoveManagedWorktree;

  /// No description provided for @gitGeneratePrDraft.
  ///
  /// In en, this message translates to:
  /// **'Generate PR draft'**
  String get gitGeneratePrDraft;

  /// No description provided for @gitCreatePullRequest.
  ///
  /// In en, this message translates to:
  /// **'Create pull request'**
  String get gitCreatePullRequest;

  /// No description provided for @gitCommitAndPushMenu.
  ///
  /// In en, this message translates to:
  /// **'Commit and push'**
  String get gitCommitAndPushMenu;

  /// No description provided for @gitCommitPushCreatePrMenu.
  ///
  /// In en, this message translates to:
  /// **'Commit, push and create PR'**
  String get gitCommitPushCreatePrMenu;

  /// No description provided for @gitDiscardAndReset.
  ///
  /// In en, this message translates to:
  /// **'Discard and reset to remote'**
  String get gitDiscardAndReset;

  /// No description provided for @gitWorktreeReady.
  ///
  /// In en, this message translates to:
  /// **'Worktree ready'**
  String get gitWorktreeReady;

  /// No description provided for @gitOpenChat.
  ///
  /// In en, this message translates to:
  /// **'Open chat'**
  String get gitOpenChat;

  /// No description provided for @gitOpenPullRequest.
  ///
  /// In en, this message translates to:
  /// **'Open pull request'**
  String get gitOpenPullRequest;

  /// No description provided for @gitDetachedHead.
  ///
  /// In en, this message translates to:
  /// **'Detached HEAD'**
  String get gitDetachedHead;

  /// No description provided for @gitNoUpstream.
  ///
  /// In en, this message translates to:
  /// **'No upstream branch'**
  String get gitNoUpstream;

  /// No description provided for @gitAheadBehind.
  ///
  /// In en, this message translates to:
  /// **'{ahead} ahead · {behind} behind'**
  String gitAheadBehind(int ahead, int behind);

  /// No description provided for @gitCommitChanges.
  ///
  /// In en, this message translates to:
  /// **'Commit changes'**
  String get gitCommitChanges;

  /// No description provided for @gitPush.
  ///
  /// In en, this message translates to:
  /// **'Push'**
  String get gitPush;

  /// No description provided for @gitPullTitle.
  ///
  /// In en, this message translates to:
  /// **'Pull changes?'**
  String get gitPullTitle;

  /// No description provided for @gitPull.
  ///
  /// In en, this message translates to:
  /// **'Pull'**
  String get gitPull;

  /// No description provided for @gitViewDiff.
  ///
  /// In en, this message translates to:
  /// **'View diff'**
  String get gitViewDiff;

  /// No description provided for @gitCurrentBranch.
  ///
  /// In en, this message translates to:
  /// **'Current Branch'**
  String get gitCurrentBranch;

  /// No description provided for @gitBranchFallback.
  ///
  /// In en, this message translates to:
  /// **'Branch'**
  String get gitBranchFallback;

  /// No description provided for @gitWriterModel.
  ///
  /// In en, this message translates to:
  /// **'Git writer model'**
  String get gitWriterModel;

  /// No description provided for @gitConnectCodexModel.
  ///
  /// In en, this message translates to:
  /// **'Connect a Codex model on your computer to generate commit messages and PR drafts.'**
  String get gitConnectCodexModel;

  /// No description provided for @gitChangedFilesCount.
  ///
  /// In en, this message translates to:
  /// **'{count} changed files'**
  String gitChangedFilesCount(int count);

  /// No description provided for @gitActionInitialize.
  ///
  /// In en, this message translates to:
  /// **'Initialize Git'**
  String get gitActionInitialize;

  /// No description provided for @gitActionChanges.
  ///
  /// In en, this message translates to:
  /// **'Changes'**
  String get gitActionChanges;

  /// No description provided for @gitActionCommit.
  ///
  /// In en, this message translates to:
  /// **'Commit'**
  String get gitActionCommit;

  /// No description provided for @gitActionCommitAndPush.
  ///
  /// In en, this message translates to:
  /// **'Commit & Push'**
  String get gitActionCommitAndPush;

  /// No description provided for @gitActionCommitPushPr.
  ///
  /// In en, this message translates to:
  /// **'Commit, Push & PR'**
  String get gitActionCommitPushPr;

  /// No description provided for @gitActionCreatePr.
  ///
  /// In en, this message translates to:
  /// **'Create PR'**
  String get gitActionCreatePr;

  /// No description provided for @gitSectionSetup.
  ///
  /// In en, this message translates to:
  /// **'Setup'**
  String get gitSectionSetup;

  /// No description provided for @gitSectionWrite.
  ///
  /// In en, this message translates to:
  /// **'Write'**
  String get gitSectionWrite;

  /// No description provided for @gitStatusNotInitialized.
  ///
  /// In en, this message translates to:
  /// **'Git is not initialized'**
  String get gitStatusNotInitialized;

  /// No description provided for @gitStatusUpToDate.
  ///
  /// In en, this message translates to:
  /// **'Repository up to date'**
  String get gitStatusUpToDate;

  /// No description provided for @gitStatusAheadOnly.
  ///
  /// In en, this message translates to:
  /// **'Local branch ahead of remote'**
  String get gitStatusAheadOnly;

  /// No description provided for @gitStatusBehindOnly.
  ///
  /// In en, this message translates to:
  /// **'Remote branch ahead of local branch'**
  String get gitStatusBehindOnly;

  /// No description provided for @gitStatusDiverged.
  ///
  /// In en, this message translates to:
  /// **'Local and remote branches diverged'**
  String get gitStatusDiverged;

  /// No description provided for @gitStatusDirty.
  ///
  /// In en, this message translates to:
  /// **'Local repository has uncommitted changes'**
  String get gitStatusDirty;

  /// No description provided for @gitStatusDirtyAndBehind.
  ///
  /// In en, this message translates to:
  /// **'Local changes exist and remote branch moved ahead'**
  String get gitStatusDirtyAndBehind;

  /// No description provided for @gitStatusNoUpstream.
  ///
  /// In en, this message translates to:
  /// **'Branch not published yet'**
  String get gitStatusNoUpstream;

  /// No description provided for @gitStatusDetachedHead.
  ///
  /// In en, this message translates to:
  /// **'Current branch unavailable'**
  String get gitStatusDetachedHead;

  /// No description provided for @gitStatusUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Repository status unavailable'**
  String get gitStatusUnavailable;

  /// No description provided for @gitReviewLocalCommits.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 local commit} other{{count} local commits}}'**
  String gitReviewLocalCommits(int count);

  /// No description provided for @gitReviewTheCurrentBranch.
  ///
  /// In en, this message translates to:
  /// **'the current branch'**
  String get gitReviewTheCurrentBranch;

  /// No description provided for @gitReviewCreatingFrom.
  ///
  /// In en, this message translates to:
  /// **'You\'re creating \'{name}\' from {source}. Carry your local changes onto the new branch, or commit first and then create + switch.'**
  String gitReviewCreatingFrom(String name, String source);

  /// No description provided for @gitReviewCommitsStayPrefix.
  ///
  /// In en, this message translates to:
  /// **'{base} already has {commits} that are not on the remote. Those commits stay on {base}\'s history. {message}'**
  String gitReviewCommitsStayPrefix(
    String base,
    String commits,
    String message,
  );

  /// No description provided for @gitReviewFilesWithChanges.
  ///
  /// In en, this message translates to:
  /// **'Files with local changes:'**
  String get gitReviewFilesWithChanges;

  /// No description provided for @gitReviewMoreFiles.
  ///
  /// In en, this message translates to:
  /// **'+{count} more files'**
  String gitReviewMoreFiles(int count);

  /// No description provided for @gitReviewBringChangesTitle.
  ///
  /// In en, this message translates to:
  /// **'Bring local changes to \'{name}\'?'**
  String gitReviewBringChangesTitle(String name);

  /// No description provided for @gitReviewCarryToNewBranch.
  ///
  /// In en, this message translates to:
  /// **'Carry to New Branch'**
  String get gitReviewCarryToNewBranch;

  /// No description provided for @gitReviewCommitsStayTitle.
  ///
  /// In en, this message translates to:
  /// **'Local commits stay on {base}'**
  String gitReviewCommitsStayTitle(String base);

  /// No description provided for @gitReviewBranchCommitsStay.
  ///
  /// In en, this message translates to:
  /// **'{base} already has {commits} that are not on the remote. Creating \'{name}\' now starts the new branch from the current HEAD, but those commits stay in {base}\'s history.'**
  String gitReviewBranchCommitsStay(String base, String commits, String name);

  /// No description provided for @gitReviewCreateAnyway.
  ///
  /// In en, this message translates to:
  /// **'Create Anyway'**
  String get gitReviewCreateAnyway;

  /// No description provided for @gitReviewManagedWorktreeNoun.
  ///
  /// In en, this message translates to:
  /// **'a managed worktree'**
  String get gitReviewManagedWorktreeNoun;

  /// No description provided for @gitReviewQuotedName.
  ///
  /// In en, this message translates to:
  /// **'\'{name}\''**
  String gitReviewQuotedName(String name);

  /// No description provided for @gitReviewCopyTitle.
  ///
  /// In en, this message translates to:
  /// **'Copy local changes from the current branch'**
  String get gitReviewCopyTitle;

  /// No description provided for @gitReviewMoveTitle.
  ///
  /// In en, this message translates to:
  /// **'Move local changes from the current branch'**
  String get gitReviewMoveTitle;

  /// No description provided for @gitReviewVerbCopy.
  ///
  /// In en, this message translates to:
  /// **'copy'**
  String get gitReviewVerbCopy;

  /// No description provided for @gitReviewVerbMove.
  ///
  /// In en, this message translates to:
  /// **'move'**
  String get gitReviewVerbMove;

  /// No description provided for @gitReviewOnlyCurrentBranch.
  ///
  /// In en, this message translates to:
  /// **'Creating {target} can {verb} local changes only from the current branch. Switch the base branch to \'{current}\' or clean up local changes before creating the worktree.'**
  String gitReviewOnlyCurrentBranch(String target, String verb, String current);

  /// No description provided for @gitReviewCopiedInto.
  ///
  /// In en, this message translates to:
  /// **' Local changes will also be copied into {worktree}; ignored files stay here.'**
  String gitReviewCopiedInto(String worktree);

  /// No description provided for @gitReviewMovedInto.
  ///
  /// In en, this message translates to:
  /// **' Local changes will move into {worktree}; ignored files stay here.'**
  String gitReviewMovedInto(String worktree);

  /// No description provided for @gitReviewTheManagedWorktree.
  ///
  /// In en, this message translates to:
  /// **'the managed worktree'**
  String get gitReviewTheManagedWorktree;

  /// No description provided for @gitReviewTheNewWorktree.
  ///
  /// In en, this message translates to:
  /// **'the new worktree'**
  String get gitReviewTheNewWorktree;

  /// No description provided for @gitReviewWorktreeCommitsStay.
  ///
  /// In en, this message translates to:
  /// **'{base} already has {commits} that are not on the remote. Creating {target} from {from} starts from the current HEAD, but those commits stay in {base}\'s history too.{suffix}'**
  String gitReviewWorktreeCommitsStay(
    String base,
    String commits,
    String target,
    String from,
    String suffix,
  );

  /// No description provided for @gitBadgeOpenWorktree.
  ///
  /// In en, this message translates to:
  /// **'Open worktree'**
  String get gitBadgeOpenWorktree;

  /// No description provided for @gitBadgeOpenElsewhere.
  ///
  /// In en, this message translates to:
  /// **'Open elsewhere'**
  String get gitBadgeOpenElsewhere;

  /// No description provided for @gitActionCompleted.
  ///
  /// In en, this message translates to:
  /// **'Git action completed.'**
  String get gitActionCompleted;

  /// No description provided for @gitActionFailed.
  ///
  /// In en, this message translates to:
  /// **'{error} Refresh before retrying an action whose result is unknown.'**
  String gitActionFailed(String error);

  /// No description provided for @gitDismissMenu.
  ///
  /// In en, this message translates to:
  /// **'Dismiss menu'**
  String get gitDismissMenu;

  /// No description provided for @gitDiffPatch.
  ///
  /// In en, this message translates to:
  /// **'Patch'**
  String get gitDiffPatch;

  /// No description provided for @gitDiffLine.
  ///
  /// In en, this message translates to:
  /// **'Line {line}'**
  String gitDiffLine(int line);

  /// No description provided for @gitDiffLines.
  ///
  /// In en, this message translates to:
  /// **'Lines {first}-{last}'**
  String gitDiffLines(int first, int last);

  /// No description provided for @gitDismissBranchPicker.
  ///
  /// In en, this message translates to:
  /// **'Dismiss branch picker'**
  String get gitDismissBranchPicker;

  /// No description provided for @gitBadgeCurrent.
  ///
  /// In en, this message translates to:
  /// **'Current'**
  String get gitBadgeCurrent;

  /// No description provided for @gitBadgeDefault.
  ///
  /// In en, this message translates to:
  /// **'Default'**
  String get gitBadgeDefault;

  /// No description provided for @gitCloseBranchPicker.
  ///
  /// In en, this message translates to:
  /// **'Close branch picker'**
  String get gitCloseBranchPicker;

  /// No description provided for @gitBranchPickerStale.
  ///
  /// In en, this message translates to:
  /// **'Thread or desktop changed. Close and reopen the branch picker.'**
  String get gitBranchPickerStale;

  /// No description provided for @gitSearchBranches.
  ///
  /// In en, this message translates to:
  /// **'Search branches'**
  String get gitSearchBranches;

  /// No description provided for @gitClearBranchSearch.
  ///
  /// In en, this message translates to:
  /// **'Clear branch search'**
  String get gitClearBranchSearch;

  /// No description provided for @gitBranches.
  ///
  /// In en, this message translates to:
  /// **'Branches'**
  String get gitBranches;

  /// No description provided for @gitNoBranchesFound.
  ///
  /// In en, this message translates to:
  /// **'No branches found'**
  String get gitNoBranchesFound;

  /// No description provided for @gitNoBranchesHint.
  ///
  /// In en, this message translates to:
  /// **'Try a different search or refresh the branch list.'**
  String get gitNoBranchesHint;

  /// No description provided for @gitCreateAndCheckout.
  ///
  /// In en, this message translates to:
  /// **'Create and checkout \'{name}\''**
  String gitCreateAndCheckout(String name);

  /// No description provided for @gitNewBranchEllipsis.
  ///
  /// In en, this message translates to:
  /// **'New branch...'**
  String get gitNewBranchEllipsis;

  /// No description provided for @gitSwitching.
  ///
  /// In en, this message translates to:
  /// **'Switching...'**
  String get gitSwitching;

  /// No description provided for @gitRefreshing.
  ///
  /// In en, this message translates to:
  /// **'Refreshing...'**
  String get gitRefreshing;

  /// No description provided for @gitReloadBranchList.
  ///
  /// In en, this message translates to:
  /// **'Reload branch list'**
  String get gitReloadBranchList;

  /// No description provided for @gitCloseWorktreeReview.
  ///
  /// In en, this message translates to:
  /// **'Close worktree review'**
  String get gitCloseWorktreeReview;

  /// No description provided for @gitHandoffTitle.
  ///
  /// In en, this message translates to:
  /// **'Hand off thread to worktree'**
  String get gitHandoffTitle;

  /// No description provided for @gitForkTitle.
  ///
  /// In en, this message translates to:
  /// **'Fork thread into new worktree'**
  String get gitForkTitle;

  /// No description provided for @gitHandoff.
  ///
  /// In en, this message translates to:
  /// **'Hand off'**
  String get gitHandoff;

  /// No description provided for @gitFork.
  ///
  /// In en, this message translates to:
  /// **'Fork'**
  String get gitFork;

  /// No description provided for @gitHandoffMessage.
  ///
  /// In en, this message translates to:
  /// **'Create and check out a branch in a new worktree to continue in parallel. The branch is normalized with the djl/ prefix.'**
  String get gitHandoffMessage;

  /// No description provided for @gitForkMessage.
  ///
  /// In en, this message translates to:
  /// **'Create and check out a branch in a new worktree, then fork this conversation into that checkout as a new chat.'**
  String get gitForkMessage;

  /// No description provided for @gitStartsFromBase.
  ///
  /// In en, this message translates to:
  /// **'Starts from this base branch.'**
  String get gitStartsFromBase;

  /// No description provided for @gitLoadingWorktreeBranches.
  ///
  /// In en, this message translates to:
  /// **'Loading worktree branches'**
  String get gitLoadingWorktreeBranches;

  /// No description provided for @gitPreparingWorktree.
  ///
  /// In en, this message translates to:
  /// **'Preparing worktree'**
  String get gitPreparingWorktree;

  /// No description provided for @gitNewBranch.
  ///
  /// In en, this message translates to:
  /// **'New branch'**
  String get gitNewBranch;

  /// No description provided for @gitNewBranchBody.
  ///
  /// In en, this message translates to:
  /// **'Branch will be created locally and checked out. Uncommitted changes stay with this working copy.'**
  String get gitNewBranchBody;

  /// No description provided for @gitThreadChangedReopenGit.
  ///
  /// In en, this message translates to:
  /// **'Thread activity changed. Close and reopen this Git action.'**
  String get gitThreadChangedReopenGit;

  /// No description provided for @gitRepositoryChanges.
  ///
  /// In en, this message translates to:
  /// **'Repository Changes'**
  String get gitRepositoryChanges;

  /// No description provided for @gitFilesChanged.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 file changed} other{{count} files changed}}'**
  String gitFilesChanged(int count);

  /// No description provided for @gitExpandAll.
  ///
  /// In en, this message translates to:
  /// **'Expand All'**
  String get gitExpandAll;

  /// No description provided for @gitCollapseAll.
  ///
  /// In en, this message translates to:
  /// **'Collapse All'**
  String get gitCollapseAll;

  /// No description provided for @gitPatchIndex.
  ///
  /// In en, this message translates to:
  /// **'Patch {index} of {total}'**
  String gitPatchIndex(int index, int total);

  /// No description provided for @chatUiComposerOptions.
  ///
  /// In en, this message translates to:
  /// **'Composer options'**
  String get chatUiComposerOptions;

  /// No description provided for @chatUiStopDictation.
  ///
  /// In en, this message translates to:
  /// **'Stop dictation'**
  String get chatUiStopDictation;

  /// No description provided for @chatUiStartDictation.
  ///
  /// In en, this message translates to:
  /// **'Start dictation'**
  String get chatUiStartDictation;

  /// No description provided for @chatUiResumeQueued.
  ///
  /// In en, this message translates to:
  /// **'Resume queued messages'**
  String get chatUiResumeQueued;

  /// No description provided for @chatUiStopTurn.
  ///
  /// In en, this message translates to:
  /// **'Stop turn'**
  String get chatUiStopTurn;

  /// No description provided for @chatUiSendToDesktop.
  ///
  /// In en, this message translates to:
  /// **'Send to desktop'**
  String get chatUiSendToDesktop;

  /// No description provided for @chatUiStartingRun.
  ///
  /// In en, this message translates to:
  /// **'Starting run'**
  String get chatUiStartingRun;

  /// No description provided for @chatUiRemoveImage.
  ///
  /// In en, this message translates to:
  /// **'Remove image'**
  String get chatUiRemoveImage;

  /// No description provided for @chatUiAttachedImage.
  ///
  /// In en, this message translates to:
  /// **'Attached image'**
  String get chatUiAttachedImage;

  /// No description provided for @chatUiDesktopImage.
  ///
  /// In en, this message translates to:
  /// **'Desktop image: {source}'**
  String chatUiDesktopImage(String source);

  /// No description provided for @chatUiImagePreviewUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Image preview unavailable'**
  String get chatUiImagePreviewUnavailable;

  /// No description provided for @chatUiAddDesktopContext.
  ///
  /// In en, this message translates to:
  /// **'Add desktop context'**
  String get chatUiAddDesktopContext;

  /// No description provided for @chatUiEmptyGeneralTitle.
  ///
  /// In en, this message translates to:
  /// **'What should we work on?'**
  String get chatUiEmptyGeneralTitle;

  /// Text before the folder name in 'What should we do in <folder>?'
  ///
  /// In en, this message translates to:
  /// **'What should we do in '**
  String get chatUiEmptyFolderPrefix;

  /// Text after the folder name in 'What should we do in <folder>?'
  ///
  /// In en, this message translates to:
  /// **'?'**
  String get chatUiEmptyFolderSuffix;

  /// No description provided for @chatUiEmptyGreeting.
  ///
  /// In en, this message translates to:
  /// **'Hi! How can I help you?'**
  String get chatUiEmptyGreeting;

  /// No description provided for @chatUiEncryptedCaption.
  ///
  /// In en, this message translates to:
  /// **'Chats with your computer are end-to-end encrypted'**
  String get chatUiEncryptedCaption;

  /// No description provided for @chatUiUserMessage.
  ///
  /// In en, this message translates to:
  /// **'User message'**
  String get chatUiUserMessage;

  /// No description provided for @chatUiAssistantMessage.
  ///
  /// In en, this message translates to:
  /// **'Assistant message'**
  String get chatUiAssistantMessage;

  /// No description provided for @chatUiThreadActions.
  ///
  /// In en, this message translates to:
  /// **'Thread actions'**
  String get chatUiThreadActions;

  /// No description provided for @chatUiBranchesAndWorktrees.
  ///
  /// In en, this message translates to:
  /// **'Branches & worktrees'**
  String get chatUiBranchesAndWorktrees;

  /// No description provided for @chatUiGitActions.
  ///
  /// In en, this message translates to:
  /// **'Git actions'**
  String get chatUiGitActions;

  /// No description provided for @chatUiWorking.
  ///
  /// In en, this message translates to:
  /// **'Working…'**
  String get chatUiWorking;

  /// No description provided for @chatUiThinking.
  ///
  /// In en, this message translates to:
  /// **'Thinking…'**
  String get chatUiThinking;

  /// No description provided for @chatUiScrollToLatest.
  ///
  /// In en, this message translates to:
  /// **'Scroll to latest message'**
  String get chatUiScrollToLatest;

  /// No description provided for @chatUiSavedToPhotos.
  ///
  /// In en, this message translates to:
  /// **'Saved to Photos.'**
  String get chatUiSavedToPhotos;

  /// No description provided for @chatUiShareImageFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not share this image. Please try again.'**
  String get chatUiShareImageFailed;

  /// No description provided for @chatUiSaveImageFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not save this image. Please try again.'**
  String get chatUiSaveImageFailed;

  /// No description provided for @chatUiLoadImageFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load this image.'**
  String get chatUiLoadImageFailed;

  /// No description provided for @chatUiRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get chatUiRetry;

  /// No description provided for @chatUiImageReopenWorkspace.
  ///
  /// In en, this message translates to:
  /// **'Reconnect or reopen this image from its workspace.'**
  String get chatUiImageReopenWorkspace;

  /// No description provided for @chatUiImageReopenChat.
  ///
  /// In en, this message translates to:
  /// **'Reopen this image from its paired chat.'**
  String get chatUiImageReopenChat;

  /// No description provided for @chatUiOpenImage.
  ///
  /// In en, this message translates to:
  /// **'Open image {name}'**
  String chatUiOpenImage(String name);

  /// No description provided for @chatUiClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get chatUiClose;

  /// No description provided for @chatUiShare.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get chatUiShare;

  /// No description provided for @chatUiSaveToPhotos.
  ///
  /// In en, this message translates to:
  /// **'Save to Photos'**
  String get chatUiSaveToPhotos;

  /// Group heading for models with no provider
  ///
  /// In en, this message translates to:
  /// **'Models'**
  String get chatUiModelsGroup;

  /// No description provided for @chatUiRefreshModels.
  ///
  /// In en, this message translates to:
  /// **'Refresh models'**
  String get chatUiRefreshModels;

  /// No description provided for @chatUiDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get chatUiDone;

  /// No description provided for @chatUiLoadingModels.
  ///
  /// In en, this message translates to:
  /// **'Loading models'**
  String get chatUiLoadingModels;

  /// No description provided for @chatUiNoModels.
  ///
  /// In en, this message translates to:
  /// **'No models available'**
  String get chatUiNoModels;

  /// No description provided for @chatUiNoModelsHint.
  ///
  /// In en, this message translates to:
  /// **'Connect a provider in DJL on your computer, then refresh the model list.'**
  String get chatUiNoModelsHint;

  /// No description provided for @chatUiNoMatchingModels.
  ///
  /// In en, this message translates to:
  /// **'No matching models'**
  String get chatUiNoMatchingModels;

  /// No description provided for @chatUiSearchModels.
  ///
  /// In en, this message translates to:
  /// **'Search providers or models'**
  String get chatUiSearchModels;

  /// No description provided for @chatUiClearModelSearch.
  ///
  /// In en, this message translates to:
  /// **'Clear model search'**
  String get chatUiClearModelSearch;

  /// No description provided for @chatUiNavCloudChat.
  ///
  /// In en, this message translates to:
  /// **'Cloud chat'**
  String get chatUiNavCloudChat;

  /// No description provided for @chatUiNavRemote.
  ///
  /// In en, this message translates to:
  /// **'Remote'**
  String get chatUiNavRemote;

  /// No description provided for @chatUiNavSearchFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not search chats.'**
  String get chatUiNavSearchFailed;

  /// No description provided for @chatUiNavRetrySearch.
  ///
  /// In en, this message translates to:
  /// **'Retry search'**
  String get chatUiNavRetrySearch;

  /// No description provided for @chatUiNavSearching.
  ///
  /// In en, this message translates to:
  /// **'Searching chats…'**
  String get chatUiNavSearching;

  /// No description provided for @chatUiNavPinned.
  ///
  /// In en, this message translates to:
  /// **'Pinned'**
  String get chatUiNavPinned;

  /// No description provided for @chatUiNavPinnedEmpty.
  ///
  /// In en, this message translates to:
  /// **'Keep favorite chats close.\nTouch and hold a chat to pin it.'**
  String get chatUiNavPinnedEmpty;

  /// No description provided for @chatUiNavRecent.
  ///
  /// In en, this message translates to:
  /// **'Recent chats'**
  String get chatUiNavRecent;

  /// No description provided for @chatUiNavRecentEmpty.
  ///
  /// In en, this message translates to:
  /// **'Your chats will appear here.'**
  String get chatUiNavRecentEmpty;

  /// No description provided for @chatUiNoMatchingChats.
  ///
  /// In en, this message translates to:
  /// **'No matching chats'**
  String get chatUiNoMatchingChats;

  /// No description provided for @chatUiCloseSearch.
  ///
  /// In en, this message translates to:
  /// **'Close search'**
  String get chatUiCloseSearch;

  /// No description provided for @chatUiSearchChats.
  ///
  /// In en, this message translates to:
  /// **'Search chats'**
  String get chatUiSearchChats;

  /// Short label on the new-chat button
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get chatUiChatButton;

  /// No description provided for @chatUiNewChat.
  ///
  /// In en, this message translates to:
  /// **'New chat'**
  String get chatUiNewChat;

  /// No description provided for @chatUiSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get chatUiSettings;

  /// No description provided for @chatUiMoreActions.
  ///
  /// In en, this message translates to:
  /// **'More actions'**
  String get chatUiMoreActions;

  /// No description provided for @chatUiMenuNewChat.
  ///
  /// In en, this message translates to:
  /// **'New Chat'**
  String get chatUiMenuNewChat;

  /// No description provided for @chatUiMenuQuickChat.
  ///
  /// In en, this message translates to:
  /// **'Quick Chat'**
  String get chatUiMenuQuickChat;

  /// No description provided for @chatUiMenuNewProject.
  ///
  /// In en, this message translates to:
  /// **'New Project'**
  String get chatUiMenuNewProject;

  /// No description provided for @chatUiMenuConnections.
  ///
  /// In en, this message translates to:
  /// **'Connections'**
  String get chatUiMenuConnections;

  /// No description provided for @chatUiMenuSecurePairing.
  ///
  /// In en, this message translates to:
  /// **'Secure pairing details'**
  String get chatUiMenuSecurePairing;

  /// No description provided for @chatUiMenuYourMac.
  ///
  /// In en, this message translates to:
  /// **'Your computer'**
  String get chatUiMenuYourMac;

  /// No description provided for @chatUiMenuActiveChats.
  ///
  /// In en, this message translates to:
  /// **'Active chats'**
  String get chatUiMenuActiveChats;

  /// No description provided for @chatUiArchivedChats.
  ///
  /// In en, this message translates to:
  /// **'Archived chats'**
  String get chatUiArchivedChats;

  /// No description provided for @chatUiMenuRefresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh'**
  String get chatUiMenuRefresh;

  /// No description provided for @chatUiMenuDisconnect.
  ///
  /// In en, this message translates to:
  /// **'Disconnect'**
  String get chatUiMenuDisconnect;

  /// No description provided for @chatUiOpenNavigation.
  ///
  /// In en, this message translates to:
  /// **'Open navigation'**
  String get chatUiOpenNavigation;

  /// No description provided for @chatUiSearchConversations.
  ///
  /// In en, this message translates to:
  /// **'Search conversations'**
  String get chatUiSearchConversations;

  /// No description provided for @chatUiDismissSearch.
  ///
  /// In en, this message translates to:
  /// **'Dismiss search'**
  String get chatUiDismissSearch;

  /// No description provided for @chatUiStatusConnecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting'**
  String get chatUiStatusConnecting;

  /// No description provided for @chatUiStatusDeviceOffline.
  ///
  /// In en, this message translates to:
  /// **'Device offline'**
  String get chatUiStatusDeviceOffline;

  /// No description provided for @chatUiStatusDeviceOfflineSince.
  ///
  /// In en, this message translates to:
  /// **'Asleep or offline since {time}'**
  String chatUiStatusDeviceOfflineSince(String time);

  /// No description provided for @chatUiStatusOffline.
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get chatUiStatusOffline;

  /// No description provided for @chatUiConnectionStatus.
  ///
  /// In en, this message translates to:
  /// **'Connection status: {status}'**
  String chatUiConnectionStatus(String status);

  /// No description provided for @chatUiGroups.
  ///
  /// In en, this message translates to:
  /// **'Groups'**
  String get chatUiGroups;

  /// No description provided for @homeTabChats.
  ///
  /// In en, this message translates to:
  /// **'Chats'**
  String get homeTabChats;

  /// No description provided for @homeGreetingMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get homeGreetingMorning;

  /// No description provided for @homeGreetingAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get homeGreetingAfternoon;

  /// No description provided for @homeGreetingEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get homeGreetingEvening;

  /// No description provided for @chatUiExpandAll.
  ///
  /// In en, this message translates to:
  /// **'Expand all'**
  String get chatUiExpandAll;

  /// No description provided for @chatUiCollapseAll.
  ///
  /// In en, this message translates to:
  /// **'Collapse all'**
  String get chatUiCollapseAll;

  /// No description provided for @chatUiCollapseChildChats.
  ///
  /// In en, this message translates to:
  /// **'Collapse child chats for {title}'**
  String chatUiCollapseChildChats(String title);

  /// No description provided for @chatUiExpandChildChats.
  ///
  /// In en, this message translates to:
  /// **'Expand child chats for {title}'**
  String chatUiExpandChildChats(String title);

  /// No description provided for @chatUiDesktopChatActions.
  ///
  /// In en, this message translates to:
  /// **'Desktop chat actions'**
  String get chatUiDesktopChatActions;

  /// No description provided for @chatUiArchiveProject.
  ///
  /// In en, this message translates to:
  /// **'Archive Project'**
  String get chatUiArchiveProject;

  /// No description provided for @chatUiRemoveFromPhone.
  ///
  /// In en, this message translates to:
  /// **'Remove from Phone'**
  String get chatUiRemoveFromPhone;

  /// No description provided for @chatUiArchiveProjectTitle.
  ///
  /// In en, this message translates to:
  /// **'Archive \"{name}\"?'**
  String chatUiArchiveProjectTitle(String name);

  /// No description provided for @chatUiArchiveProjectBody.
  ///
  /// In en, this message translates to:
  /// **'All active chats in this project will be archived.'**
  String get chatUiArchiveProjectBody;

  /// No description provided for @chatUiRemoveProjectTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove \"{name}\" from this phone?'**
  String chatUiRemoveProjectTitle(String name);

  /// No description provided for @chatUiRemoveProjectBody.
  ///
  /// In en, this message translates to:
  /// **'Chats for this project will be deleted only from DJL on this phone. Nothing is removed from your device or Codex observer.'**
  String get chatUiRemoveProjectBody;

  /// No description provided for @chatUiExpandProject.
  ///
  /// In en, this message translates to:
  /// **'Expand project {name}'**
  String chatUiExpandProject(String name);

  /// No description provided for @chatUiCollapseProject.
  ///
  /// In en, this message translates to:
  /// **'Collapse project {name}'**
  String chatUiCollapseProject(String name);

  /// No description provided for @chatUiNewChatIn.
  ///
  /// In en, this message translates to:
  /// **'New chat in {name}'**
  String chatUiNewChatIn(String name);

  /// No description provided for @chatUiNewGroup.
  ///
  /// In en, this message translates to:
  /// **'New group'**
  String get chatUiNewGroup;

  /// Short label on the new-group button
  ///
  /// In en, this message translates to:
  /// **'Group'**
  String get chatUiGroupButton;

  /// No description provided for @chatUiOfflineSavedChats.
  ///
  /// In en, this message translates to:
  /// **'Offline · showing saved chats'**
  String get chatUiOfflineSavedChats;

  /// No description provided for @chatUiReconnect.
  ///
  /// In en, this message translates to:
  /// **'Reconnect'**
  String get chatUiReconnect;

  /// No description provided for @chatUiNoMatchingChatsPeriod.
  ///
  /// In en, this message translates to:
  /// **'No matching chats.'**
  String get chatUiNoMatchingChatsPeriod;

  /// No description provided for @chatUiNoStudioThreads.
  ///
  /// In en, this message translates to:
  /// **'No Work chats yet'**
  String get chatUiNoStudioThreads;

  /// No description provided for @chatUiNoProjectChats.
  ///
  /// In en, this message translates to:
  /// **'No Code chats yet'**
  String get chatUiNoProjectChats;

  /// No description provided for @desktopAttentionApproval.
  ///
  /// In en, this message translates to:
  /// **'Approval needed'**
  String get desktopAttentionApproval;

  /// No description provided for @desktopAttentionQuestion.
  ///
  /// In en, this message translates to:
  /// **'Agent has a question'**
  String get desktopAttentionQuestion;

  /// No description provided for @desktopAttentionFailedRun.
  ///
  /// In en, this message translates to:
  /// **'Run failed'**
  String get desktopAttentionFailedRun;

  /// No description provided for @desktopAttentionBlockedGoal.
  ///
  /// In en, this message translates to:
  /// **'Goal needs attention'**
  String get desktopAttentionBlockedGoal;

  /// No description provided for @desktopAttentionCompletedRun.
  ///
  /// In en, this message translates to:
  /// **'Ready to review'**
  String get desktopAttentionCompletedRun;

  /// No description provided for @desktopFailurePermission.
  ///
  /// In en, this message translates to:
  /// **'Review the requested access or change this chat\'s access mode, then retry the run.'**
  String get desktopFailurePermission;

  /// No description provided for @desktopFailureSignIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in again on your computer, then retry the run.'**
  String get desktopFailureSignIn;

  /// No description provided for @desktopFailureTimeout.
  ///
  /// In en, this message translates to:
  /// **'Check the computer connection, then retry the run.'**
  String get desktopFailureTimeout;

  /// No description provided for @desktopFailureNetwork.
  ///
  /// In en, this message translates to:
  /// **'Check that the computer and relay are online, then retry the run.'**
  String get desktopFailureNetwork;

  /// No description provided for @desktopFailureCheck.
  ///
  /// In en, this message translates to:
  /// **'Open the chat to inspect the failing check, fix it, and retry.'**
  String get desktopFailureCheck;

  /// No description provided for @desktopFailureGeneric.
  ///
  /// In en, this message translates to:
  /// **'Open the chat to review the last step, correct the issue, and retry.'**
  String get desktopFailureGeneric;

  /// No description provided for @desktopAttentionAllowCommand.
  ///
  /// In en, this message translates to:
  /// **'Allow Codex to run “{command}”?'**
  String desktopAttentionAllowCommand(String command);

  /// No description provided for @desktopAttentionAwaitingPermission.
  ///
  /// In en, this message translates to:
  /// **'Codex is waiting for permission to continue.'**
  String get desktopAttentionAwaitingPermission;

  /// No description provided for @desktopAttentionAnswerAgent.
  ///
  /// In en, this message translates to:
  /// **'Open the chat to answer the agent.'**
  String get desktopAttentionAnswerAgent;

  /// No description provided for @desktopGoalBlocked.
  ///
  /// In en, this message translates to:
  /// **'The goal is blocked. Open the chat to review what the agent needs.'**
  String get desktopGoalBlocked;

  /// No description provided for @desktopGoalUsageLimited.
  ///
  /// In en, this message translates to:
  /// **'Usage limits paused this goal. Review the chat before resuming it.'**
  String get desktopGoalUsageLimited;

  /// No description provided for @desktopGoalBudgetLimited.
  ///
  /// In en, this message translates to:
  /// **'The goal reached its budget. Review the result before deciding what to do next.'**
  String get desktopGoalBudgetLimited;

  /// No description provided for @desktopRunFinishedReview.
  ///
  /// In en, this message translates to:
  /// **'The run finished. Review the result and any file changes before continuing.'**
  String get desktopRunFinishedReview;

  /// No description provided for @desktopScopeStudio.
  ///
  /// In en, this message translates to:
  /// **'Work'**
  String get desktopScopeStudio;

  /// No description provided for @desktopScopeProjects.
  ///
  /// In en, this message translates to:
  /// **'Code'**
  String get desktopScopeProjects;

  /// No description provided for @desktopNoProject.
  ///
  /// In en, this message translates to:
  /// **'No Project'**
  String get desktopNoProject;

  /// No description provided for @desktopGroupPinned.
  ///
  /// In en, this message translates to:
  /// **'Pinned'**
  String get desktopGroupPinned;

  /// No description provided for @desktopUntitledChat.
  ///
  /// In en, this message translates to:
  /// **'Untitled chat'**
  String get desktopUntitledChat;

  /// No description provided for @desktopComposerTooManyImages.
  ///
  /// In en, this message translates to:
  /// **'Choose at most four images.'**
  String get desktopComposerTooManyImages;

  /// No description provided for @desktopContextIncomplete.
  ///
  /// In en, this message translates to:
  /// **'A selected context is incomplete. Remove it and select it again.'**
  String get desktopContextIncomplete;

  /// No description provided for @desktopApproveForMeUnsupported.
  ///
  /// In en, this message translates to:
  /// **'Approve for me is not supported by this runtime. Update Codex on your computer and retry.'**
  String get desktopApproveForMeUnsupported;

  /// No description provided for @desktopEnterChatName.
  ///
  /// In en, this message translates to:
  /// **'Enter a chat name.'**
  String get desktopEnterChatName;

  /// No description provided for @desktopContextPickerStale.
  ///
  /// In en, this message translates to:
  /// **'Connected desktop changed. Reopen the context picker.'**
  String get desktopContextPickerStale;

  /// No description provided for @desktopNoSkillList.
  ///
  /// In en, this message translates to:
  /// **'The desktop returned no skill list.'**
  String get desktopNoSkillList;

  /// No description provided for @desktopNoPluginList.
  ///
  /// In en, this message translates to:
  /// **'The desktop returned no plugin list.'**
  String get desktopNoPluginList;

  /// No description provided for @desktopNoFileMatches.
  ///
  /// In en, this message translates to:
  /// **'The desktop returned no file matches.'**
  String get desktopNoFileMatches;

  /// No description provided for @desktopPairedDisconnectedOrChanged.
  ///
  /// In en, this message translates to:
  /// **'The paired desktop is disconnected or changed.'**
  String get desktopPairedDisconnectedOrChanged;

  /// No description provided for @desktopPairedChangedRefreshOverview.
  ///
  /// In en, this message translates to:
  /// **'The paired desktop changed. Refresh its overview.'**
  String get desktopPairedChangedRefreshOverview;

  /// No description provided for @desktopPairedChangedRefreshChats.
  ///
  /// In en, this message translates to:
  /// **'The paired desktop changed. Refresh its chats.'**
  String get desktopPairedChangedRefreshChats;

  /// No description provided for @desktopIdentityMismatch.
  ///
  /// In en, this message translates to:
  /// **'The desktop identity or secure protocol does not match the pairing.'**
  String get desktopIdentityMismatch;

  /// No description provided for @desktopHandshakeUnverified.
  ///
  /// In en, this message translates to:
  /// **'The desktop handshake signature could not be verified.'**
  String get desktopHandshakeUnverified;

  /// No description provided for @desktopHandshakeTimedOut.
  ///
  /// In en, this message translates to:
  /// **'Desktop secure handshake timed out.'**
  String get desktopHandshakeTimedOut;

  /// No description provided for @desktopSecureConnectionRefused.
  ///
  /// In en, this message translates to:
  /// **'Desktop refused the secure connection.'**
  String get desktopSecureConnectionRefused;

  /// No description provided for @desktopHandshakeInterrupted.
  ///
  /// In en, this message translates to:
  /// **'Desktop connection interrupted during secure handshake.'**
  String get desktopHandshakeInterrupted;

  /// No description provided for @desktopSecureConnectionRejected.
  ///
  /// In en, this message translates to:
  /// **'Secure desktop connection refused.'**
  String get desktopSecureConnectionRejected;

  /// No description provided for @desktopInvalidFrame.
  ///
  /// In en, this message translates to:
  /// **'Invalid desktop frame.'**
  String get desktopInvalidFrame;

  /// No description provided for @desktopSecureTransportFailed.
  ///
  /// In en, this message translates to:
  /// **'Desktop secure transport failed.'**
  String get desktopSecureTransportFailed;

  /// No description provided for @desktopUnencryptedRejected.
  ///
  /// In en, this message translates to:
  /// **'Unencrypted desktop application traffic was rejected.'**
  String get desktopUnencryptedRejected;

  /// No description provided for @desktopPayloadDecodeFailed.
  ///
  /// In en, this message translates to:
  /// **'Unable to decode part of the desktop payload.'**
  String get desktopPayloadDecodeFailed;

  /// No description provided for @desktopRequestFailed.
  ///
  /// In en, this message translates to:
  /// **'Desktop request failed.'**
  String get desktopRequestFailed;

  /// No description provided for @desktopIsDisconnected.
  ///
  /// In en, this message translates to:
  /// **'Desktop is disconnected.'**
  String get desktopIsDisconnected;

  /// No description provided for @desktopConnectionChanged.
  ///
  /// In en, this message translates to:
  /// **'Desktop connection changed.'**
  String get desktopConnectionChanged;

  /// No description provided for @desktopRequestTimedOut.
  ///
  /// In en, this message translates to:
  /// **'Desktop request timed out. Its result is unknown; refresh before retrying.'**
  String get desktopRequestTimedOut;

  /// No description provided for @desktopDisconnectedRefresh.
  ///
  /// In en, this message translates to:
  /// **'Desktop disconnected; refresh before retrying an action.'**
  String get desktopDisconnectedRefresh;

  /// No description provided for @desktopVerifiedHostRequired.
  ///
  /// In en, this message translates to:
  /// **'A saved verified host is required.'**
  String get desktopVerifiedHostRequired;

  /// No description provided for @desktopResponseFailed.
  ///
  /// In en, this message translates to:
  /// **'The desktop could not complete this response. Check its provider settings and retry.'**
  String get desktopResponseFailed;

  /// No description provided for @desktopWaitBeforeMovingProject.
  ///
  /// In en, this message translates to:
  /// **'Wait for the current chat operation before moving its project.'**
  String get desktopWaitBeforeMovingProject;

  /// No description provided for @desktopProviderUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The provider for this conversation is unavailable. Connect it on your desktop or choose another provider.'**
  String get desktopProviderUnavailable;

  /// No description provided for @desktopReopenBeforeRestore.
  ///
  /// In en, this message translates to:
  /// **'Reopen this chat to verify the turn before restoring changes.'**
  String get desktopReopenBeforeRestore;

  /// No description provided for @desktopSwitchCancelled.
  ///
  /// In en, this message translates to:
  /// **'Switch cancelled. Choose a device to reconnect.'**
  String get desktopSwitchCancelled;

  /// No description provided for @desktopSelectionClearUnconfirmed.
  ///
  /// In en, this message translates to:
  /// **'Could not confirm the saved selection was cleared. Unlock your device and choose a saved computer to recover.'**
  String get desktopSelectionClearUnconfirmed;

  /// No description provided for @desktopLinkIdentityUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The saved computer identity for this link is unavailable. Open the chat from a verified computer.'**
  String get desktopLinkIdentityUnavailable;

  /// No description provided for @desktopChooseMatchingMac.
  ///
  /// In en, this message translates to:
  /// **'Choose the saved computer matching this link. Its verified identity must match.'**
  String get desktopChooseMatchingMac;

  /// No description provided for @desktopWaitingForMac.
  ///
  /// In en, this message translates to:
  /// **'Waiting for the selected computer. Retry when it is available.'**
  String get desktopWaitingForMac;

  /// No description provided for @desktopLinkedConversationUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The linked desktop conversation is unavailable.'**
  String get desktopLinkedConversationUnavailable;

  /// No description provided for @desktopLinkedConversationLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load the linked conversation. Retry on the selected computer.'**
  String get desktopLinkedConversationLoadFailed;

  /// No description provided for @desktopDevicePreferencesLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load local device preferences. Unlock your device and retry.'**
  String get desktopDevicePreferencesLoadFailed;

  /// No description provided for @desktopSavedDesktopsOpenFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open saved desktops. Unlock your device and try again.'**
  String get desktopSavedDesktopsOpenFailed;

  /// No description provided for @desktopModelUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The selected desktop model is unavailable. Choose an available model.'**
  String get desktopModelUnavailable;

  /// No description provided for @desktopStopRunsUnconfirmed.
  ///
  /// In en, this message translates to:
  /// **'Stopping runs could not be confirmed; they may still be running on the other computer.'**
  String get desktopStopRunsUnconfirmed;

  /// No description provided for @desktopPairingIdentityReadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not read your secure pairing identity. Unlock your device, then choose Reconnect.'**
  String get desktopPairingIdentityReadFailed;

  /// No description provided for @desktopRuntimeOtherHistory.
  ///
  /// In en, this message translates to:
  /// **'The runtime returned another chat’s history.'**
  String get desktopRuntimeOtherHistory;

  /// No description provided for @desktopLinkedHistoryUnverified.
  ///
  /// In en, this message translates to:
  /// **'Could not verify the linked conversation history.'**
  String get desktopLinkedHistoryUnverified;

  /// No description provided for @desktopIdleChatAndProjectRequired.
  ///
  /// In en, this message translates to:
  /// **'The current idle chat and a valid project are required.'**
  String get desktopIdleChatAndProjectRequired;

  /// No description provided for @desktopProjectChangeUnverified.
  ///
  /// In en, this message translates to:
  /// **'The runtime did not verify this chat’s project change.'**
  String get desktopProjectChangeUnverified;

  /// No description provided for @desktopForkUnidentified.
  ///
  /// In en, this message translates to:
  /// **'The runtime did not identify the created fork. Refresh before trying again.'**
  String get desktopForkUnidentified;

  /// No description provided for @desktopForkNotSeparate.
  ///
  /// In en, this message translates to:
  /// **'The runtime did not create a separate conversation.'**
  String get desktopForkNotSeparate;

  /// No description provided for @desktopForkUnsupported.
  ///
  /// In en, this message translates to:
  /// **'This runtime does not support conversation forks. Update DJL on your desktop and retry.'**
  String get desktopForkUnsupported;

  /// No description provided for @desktopReadSettingsFirst.
  ///
  /// In en, this message translates to:
  /// **'Read saved settings before creating a new chat.'**
  String get desktopReadSettingsFirst;

  /// No description provided for @desktopConnectMacWithModels.
  ///
  /// In en, this message translates to:
  /// **'Connect a computer with available models before creating a new chat.'**
  String get desktopConnectMacWithModels;

  /// No description provided for @desktopChatCreatedElsewhere.
  ///
  /// In en, this message translates to:
  /// **'The desktop created the chat in another project folder. Your local draft was retained.'**
  String get desktopChatCreatedElsewhere;

  /// No description provided for @desktopDraftContextOtherFolder.
  ///
  /// In en, this message translates to:
  /// **'The draft context belongs to another project folder. Remove it and select context again.'**
  String get desktopDraftContextOtherFolder;

  /// No description provided for @desktopQueuedPlanModelRequired.
  ///
  /// In en, this message translates to:
  /// **'Choose an available model that supports Plan mode before sending this queued draft.'**
  String get desktopQueuedPlanModelRequired;

  /// No description provided for @desktopChooseModelFirst.
  ///
  /// In en, this message translates to:
  /// **'Choose an available desktop model first.'**
  String get desktopChooseModelFirst;

  /// No description provided for @desktopRunChangedBeforeQueue.
  ///
  /// In en, this message translates to:
  /// **'The active run changed before queued delivery. Refresh before resuming.'**
  String get desktopRunChangedBeforeQueue;

  /// No description provided for @desktopRunChangedBeforeSteer.
  ///
  /// In en, this message translates to:
  /// **'The active run changed. Refresh before steering again.'**
  String get desktopRunChangedBeforeSteer;

  /// No description provided for @desktopModelBeforeLeavingPlan.
  ///
  /// In en, this message translates to:
  /// **'Choose an available model before leaving Plan mode.'**
  String get desktopModelBeforeLeavingPlan;

  /// No description provided for @desktopPlanModeUnsupported.
  ///
  /// In en, this message translates to:
  /// **'Plan mode is not supported by this runtime. Sent as a normal turn instead.'**
  String get desktopPlanModeUnsupported;

  /// No description provided for @desktopRunIdPending.
  ///
  /// In en, this message translates to:
  /// **'The active run has not published its ID yet. Try again in a moment.'**
  String get desktopRunIdPending;

  /// No description provided for @desktopRuntimeOtherTurnPage.
  ///
  /// In en, this message translates to:
  /// **'The runtime returned another chat’s turn page.'**
  String get desktopRuntimeOtherTurnPage;

  /// No description provided for @desktopRuntimeNoTurnState.
  ///
  /// In en, this message translates to:
  /// **'The runtime did not return this chat’s turn state.'**
  String get desktopRuntimeNoTurnState;

  /// No description provided for @desktopRuntimeInvalidTurnState.
  ///
  /// In en, this message translates to:
  /// **'The runtime returned an invalid turn state.'**
  String get desktopRuntimeInvalidTurnState;

  /// No description provided for @desktopRetryApprovalUnacknowledged.
  ///
  /// In en, this message translates to:
  /// **'Desktop did not acknowledge retry approval.'**
  String get desktopRetryApprovalUnacknowledged;

  /// No description provided for @desktopDeviceFallbackName.
  ///
  /// In en, this message translates to:
  /// **'Device'**
  String get desktopDeviceFallbackName;

  /// No description provided for @desktopServerThisComputer.
  ///
  /// In en, this message translates to:
  /// **'This computer'**
  String get desktopServerThisComputer;

  /// No description provided for @desktopServerReadOnly.
  ///
  /// In en, this message translates to:
  /// **'Read only'**
  String get desktopServerReadOnly;

  /// No description provided for @desktopServerApproveOnComputer.
  ///
  /// In en, this message translates to:
  /// **'Approve on computer'**
  String get desktopServerApproveOnComputer;

  /// No description provided for @desktopWorkOnMenu.
  ///
  /// In en, this message translates to:
  /// **'Where to work'**
  String get desktopWorkOnMenu;

  /// No description provided for @desktopMachineAdd.
  ///
  /// In en, this message translates to:
  /// **'Add {name}'**
  String desktopMachineAdd(String name);

  /// No description provided for @desktopMachineAddDetail.
  ///
  /// In en, this message translates to:
  /// **'No code needed'**
  String get desktopMachineAddDetail;

  /// No description provided for @desktopDeviceChangeUnconfirmed.
  ///
  /// In en, this message translates to:
  /// **'Could not confirm the change. Review the saved name and retry. If this device was forgotten or replaced, close and reopen the editor.'**
  String get desktopDeviceChangeUnconfirmed;

  /// No description provided for @desktopPreferencesReloadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not confirm or reload local preferences. Unlock your device and retry before saving again.'**
  String get desktopPreferencesReloadFailed;

  /// No description provided for @desktopRunChangedBeforePlan.
  ///
  /// In en, this message translates to:
  /// **'The active run changed. Refresh before implementing this plan.'**
  String get desktopRunChangedBeforePlan;

  /// No description provided for @desktopQueueMessageArrived.
  ///
  /// In en, this message translates to:
  /// **'The message arrived. Review its result before resuming queued messages.'**
  String get desktopQueueMessageArrived;

  /// No description provided for @desktopQueueDeliveryUnconfirmed.
  ///
  /// In en, this message translates to:
  /// **'Queued delivery was not confirmed. Reopen this chat before retrying.'**
  String get desktopQueueDeliveryUnconfirmed;

  /// No description provided for @desktopRequestFromEarlierSession.
  ///
  /// In en, this message translates to:
  /// **'This request belongs to an earlier desktop session. Refresh the chat.'**
  String get desktopRequestFromEarlierSession;

  /// No description provided for @desktopUndoReconnect.
  ///
  /// In en, this message translates to:
  /// **'Reconnect to your desktop before reviewing undo.'**
  String get desktopUndoReconnect;

  /// No description provided for @desktopUndoReopen.
  ///
  /// In en, this message translates to:
  /// **'Reopen this chat to verify the response before undoing changes.'**
  String get desktopUndoReopen;

  /// No description provided for @desktopUndoRepoBusy.
  ///
  /// In en, this message translates to:
  /// **'A chat in this repository is running. Wait before undoing a response.'**
  String get desktopUndoRepoBusy;

  /// No description provided for @desktopUndoWaitResponse.
  ///
  /// In en, this message translates to:
  /// **'Wait for the active response before undoing changes.'**
  String get desktopUndoWaitResponse;

  /// No description provided for @desktopUndoPersistFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not persist the undo result.'**
  String get desktopUndoPersistFailed;

  /// No description provided for @desktopUndoRepoUnverified.
  ///
  /// In en, this message translates to:
  /// **'Could not verify the response repository. Reconnect and review it again.'**
  String get desktopUndoRepoUnverified;

  /// No description provided for @desktopReconnectToRefreshModels.
  ///
  /// In en, this message translates to:
  /// **'Reconnect the desktop to refresh models.'**
  String get desktopReconnectToRefreshModels;

  /// No description provided for @desktopAccessModeNotApplied.
  ///
  /// In en, this message translates to:
  /// **'Desktop did not apply the requested access mode.'**
  String get desktopAccessModeNotApplied;

  /// No description provided for @desktopSubagentOfflineCached.
  ///
  /// In en, this message translates to:
  /// **'Offline · cached details'**
  String get desktopSubagentOfflineCached;

  /// No description provided for @desktopSubagentLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading agent details'**
  String get desktopSubagentLoading;

  /// No description provided for @desktopSubagentLoaded.
  ///
  /// In en, this message translates to:
  /// **'Details loaded'**
  String get desktopSubagentLoaded;

  /// No description provided for @desktopSubagentIdentityUnknown.
  ///
  /// In en, this message translates to:
  /// **'Agent identity unknown'**
  String get desktopSubagentIdentityUnknown;

  /// No description provided for @desktopSubagentLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load agent details'**
  String get desktopSubagentLoadFailed;

  /// No description provided for @desktopSavedDeviceChanged.
  ///
  /// In en, this message translates to:
  /// **'This saved device changed. Choose it again.'**
  String get desktopSavedDeviceChanged;

  /// No description provided for @desktopMacIdentityMismatch.
  ///
  /// In en, this message translates to:
  /// **'The selected computer identity did not match.'**
  String get desktopMacIdentityMismatch;

  /// No description provided for @desktopOfflineChatsOpenFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open offline chats. Unlock your device or reconnect to load them.'**
  String get desktopOfflineChatsOpenFailed;

  /// No description provided for @desktopOfflineChatsSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not save offline chats. Unlock your device and try again.'**
  String get desktopOfflineChatsSaveFailed;

  /// No description provided for @desktopChoosePairedDesktop.
  ///
  /// In en, this message translates to:
  /// **'Choose a paired desktop.'**
  String get desktopChoosePairedDesktop;

  /// No description provided for @desktopSavedLocallyUnconfirmed.
  ///
  /// In en, this message translates to:
  /// **'Saved on this device. The change on your desktop could not be confirmed; refresh before retrying.'**
  String get desktopSavedLocallyUnconfirmed;

  /// No description provided for @desktopImageEmptyOrTooLarge.
  ///
  /// In en, this message translates to:
  /// **'The selected image is empty or too large. Choose a smaller image.'**
  String get desktopImageEmptyOrTooLarge;

  /// No description provided for @desktopImageUnsupported.
  ///
  /// In en, this message translates to:
  /// **'The selected file is not a supported image.'**
  String get desktopImageUnsupported;

  /// No description provided for @desktopImageResizeFailed.
  ///
  /// In en, this message translates to:
  /// **'This device could not resize the image. Choose an image no larger than 1600 pixels.'**
  String get desktopImageResizeFailed;

  /// No description provided for @desktopImageTooLarge.
  ///
  /// In en, this message translates to:
  /// **'The selected image is too large. Choose a smaller image.'**
  String get desktopImageTooLarge;

  /// No description provided for @desktopContextFolderChanged.
  ///
  /// In en, this message translates to:
  /// **'The project folder changed. Remove existing context or return to its original folder.'**
  String get desktopContextFolderChanged;

  /// No description provided for @desktopPickerOpenFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open the picker. Please try again.'**
  String get desktopPickerOpenFailed;

  /// No description provided for @desktopWorktreeStale.
  ///
  /// In en, this message translates to:
  /// **'The connected desktop or chat changed. Reopen this worktree action.'**
  String get desktopWorktreeStale;

  /// No description provided for @desktopNotGitRepository.
  ///
  /// In en, this message translates to:
  /// **'This folder is no longer a Git repository.'**
  String get desktopNotGitRepository;

  /// No description provided for @desktopBranchAlreadyExists.
  ///
  /// In en, this message translates to:
  /// **'Branch Already Exists'**
  String get desktopBranchAlreadyExists;

  /// No description provided for @desktopWorktreeUnidentified.
  ///
  /// In en, this message translates to:
  /// **'The desktop did not identify a new worktree. Refresh before trying again.'**
  String get desktopWorktreeUnidentified;

  /// No description provided for @desktopForkUnverified.
  ///
  /// In en, this message translates to:
  /// **'The fork result could not be verified.'**
  String get desktopForkUnverified;

  /// No description provided for @desktopHandoffUnverified.
  ///
  /// In en, this message translates to:
  /// **'The desktop did not verify the handoff destination. Check both folders before retrying.'**
  String get desktopHandoffUnverified;

  /// No description provided for @desktopWorktreePathUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The worktree path is unavailable.'**
  String get desktopWorktreePathUnavailable;

  /// No description provided for @desktopLocalCheckoutUnresolved.
  ///
  /// In en, this message translates to:
  /// **'Could not resolve the paired Local checkout for this worktree.'**
  String get desktopLocalCheckoutUnresolved;

  /// No description provided for @desktopWorktreeHandoffFailed.
  ///
  /// In en, this message translates to:
  /// **'Worktree Handoff Failed'**
  String get desktopWorktreeHandoffFailed;

  /// No description provided for @desktopWorktreeForkFailed.
  ///
  /// In en, this message translates to:
  /// **'Worktree Fork Failed'**
  String get desktopWorktreeForkFailed;

  /// No description provided for @desktopAccessModeNotAppliedBy.
  ///
  /// In en, this message translates to:
  /// **'{method} did not apply the selected access mode.'**
  String desktopAccessModeNotAppliedBy(String method);

  /// No description provided for @desktopApprovalReviewerNotApplied.
  ///
  /// In en, this message translates to:
  /// **'{method} did not apply the selected approval reviewer.'**
  String desktopApprovalReviewerNotApplied(String method);

  /// No description provided for @desktopApprovalPolicyNotApplied.
  ///
  /// In en, this message translates to:
  /// **'{method} did not apply the selected approval policy.'**
  String desktopApprovalPolicyNotApplied(String method);

  /// No description provided for @desktopSandboxNotApplied.
  ///
  /// In en, this message translates to:
  /// **'{method} did not apply the selected sandbox permissions.'**
  String desktopSandboxNotApplied(String method);

  /// No description provided for @desktopForkResultUnknown.
  ///
  /// In en, this message translates to:
  /// **'{error} The fork result may be unknown. Refresh before trying again.'**
  String desktopForkResultUnknown(String error);

  /// No description provided for @desktopSendResultUnknown.
  ///
  /// In en, this message translates to:
  /// **'{error} The send result may be unknown. Refresh the conversation before trying again.'**
  String desktopSendResultUnknown(String error);

  /// No description provided for @desktopQueuePaused.
  ///
  /// In en, this message translates to:
  /// **'Queue paused: {reason}'**
  String desktopQueuePaused(String reason);

  /// No description provided for @desktopWorktreeExists.
  ///
  /// In en, this message translates to:
  /// **'A worktree for \'{branch}\' already exists. Choose a different name.'**
  String desktopWorktreeExists(String branch);

  /// No description provided for @desktopRollbackFailed.
  ///
  /// In en, this message translates to:
  /// **'Tracked changes could not be moved back automatically: {reason}. Check both folders before retrying.'**
  String desktopRollbackFailed(String reason);

  /// No description provided for @desktopWorktreeKeptAt.
  ///
  /// In en, this message translates to:
  /// **'The new worktree was kept at {path}. Check it before trying again.'**
  String desktopWorktreeKeptAt(String path);

  /// No description provided for @desktopWorktreeMayExist.
  ///
  /// In en, this message translates to:
  /// **'A worktree may have been created. It was kept; refresh and inspect it before trying again.'**
  String get desktopWorktreeMayExist;

  /// No description provided for @pairingEnterTenCharCode.
  ///
  /// In en, this message translates to:
  /// **'Enter the ten-character code shown in desktop Remote settings.'**
  String get pairingEnterTenCharCode;

  /// No description provided for @pairingSecureRelayRequired.
  ///
  /// In en, this message translates to:
  /// **'Pairing requires a secure relay URL.'**
  String get pairingSecureRelayRequired;

  /// No description provided for @pairingPairedMac.
  ///
  /// In en, this message translates to:
  /// **'Paired computer'**
  String get pairingPairedMac;

  /// No description provided for @pairingDeviceLimit.
  ///
  /// In en, this message translates to:
  /// **'You can pair up to {count} computers. Remove one in {connections} to add another.'**
  String pairingDeviceLimit(int count, String connections);

  /// No description provided for @pairingNotAPairingCode.
  ///
  /// In en, this message translates to:
  /// **'This is not a DJL pairing QR or pasteable code.'**
  String get pairingNotAPairingCode;

  /// No description provided for @pairingUpdateDesktop.
  ///
  /// In en, this message translates to:
  /// **'Update DJL on your desktop: this pairing uses a different protocol.'**
  String get pairingUpdateDesktop;

  /// No description provided for @pairingProofMismatch.
  ///
  /// In en, this message translates to:
  /// **'The pairing code or QR code did not match. Generate a new one and try again.'**
  String get pairingProofMismatch;

  /// No description provided for @pairingInvalidIdentifier.
  ///
  /// In en, this message translates to:
  /// **'Invalid device/session identifier.'**
  String get pairingInvalidIdentifier;

  /// No description provided for @pairingInvalidIdentityKey.
  ///
  /// In en, this message translates to:
  /// **'Invalid desktop identity key.'**
  String get pairingInvalidIdentityKey;

  /// No description provided for @pairingCodeExpired.
  ///
  /// In en, this message translates to:
  /// **'This pairing code has expired. Generate a new code on your computer.'**
  String get pairingCodeExpired;

  /// No description provided for @pairingPrefsUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Saved device preferences are unavailable.'**
  String get pairingPrefsUnavailable;

  /// No description provided for @pairingDeviceChangedReopen.
  ///
  /// In en, this message translates to:
  /// **'This saved device changed. Close and reopen the editor.'**
  String get pairingDeviceChangedReopen;

  /// No description provided for @pairingRecoverSelectionFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not recover the saved selection. Unlock your device and retry before choosing a computer.'**
  String get pairingRecoverSelectionFailed;

  /// No description provided for @pairingDeviceChangedChooseAgain.
  ///
  /// In en, this message translates to:
  /// **'The saved device changed. Choose it again.'**
  String get pairingDeviceChangedChooseAgain;

  /// No description provided for @pairingConfirmSavedFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not confirm the selected computer was saved. Unlock your device and choose a saved computer to recover.'**
  String get pairingConfirmSavedFailed;

  /// No description provided for @pairingRelayDifferentIdentity.
  ///
  /// In en, this message translates to:
  /// **'The trusted relay returned a different desktop identity. Pair again.'**
  String get pairingRelayDifferentIdentity;

  /// No description provided for @pairingRelayTemporarilyUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The desktop relay is temporarily unavailable.'**
  String get pairingRelayTemporarilyUnavailable;

  /// No description provided for @pairingRelayInvalidResponse.
  ///
  /// In en, this message translates to:
  /// **'The desktop relay returned an invalid response.'**
  String get pairingRelayInvalidResponse;

  /// No description provided for @pairingTrustedComputerOffline.
  ///
  /// In en, this message translates to:
  /// **'The trusted computer is offline.'**
  String get pairingTrustedComputerOffline;

  /// No description provided for @pairingServiceUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The desktop pairing service is unavailable.'**
  String get pairingServiceUnavailable;

  /// No description provided for @pairingRelayUnreachable.
  ///
  /// In en, this message translates to:
  /// **'Could not reach the desktop relay.'**
  String get pairingRelayUnreachable;

  /// No description provided for @pairingRelayUnsupportedMethod.
  ///
  /// In en, this message translates to:
  /// **'The relay does not support this pairing method.'**
  String get pairingRelayUnsupportedMethod;

  /// No description provided for @pairingRelayRequired.
  ///
  /// In en, this message translates to:
  /// **'A relay URL is required.'**
  String get pairingRelayRequired;

  /// No description provided for @pairingEnterOneTimeCode.
  ///
  /// In en, this message translates to:
  /// **'Enter one-time code'**
  String get pairingEnterOneTimeCode;

  /// No description provided for @pairingFindCodeHint.
  ///
  /// In en, this message translates to:
  /// **'Find your code in DJL Desktop under Settings → Remote. You can also paste the full pairing code copied from there.'**
  String get pairingFindCodeHint;

  /// No description provided for @pairingCodeLabel.
  ///
  /// In en, this message translates to:
  /// **'Pairing code'**
  String get pairingCodeLabel;

  /// No description provided for @pairingRelayConfigured.
  ///
  /// In en, this message translates to:
  /// **'Relay configured'**
  String get pairingRelayConfigured;

  /// No description provided for @pairingRelaySettings.
  ///
  /// In en, this message translates to:
  /// **'Relay settings'**
  String get pairingRelaySettings;

  /// No description provided for @pairingInProgress.
  ///
  /// In en, this message translates to:
  /// **'Pairing…'**
  String get pairingInProgress;

  /// No description provided for @pairingPair.
  ///
  /// In en, this message translates to:
  /// **'Pair'**
  String get pairingPair;

  /// No description provided for @pairingSecureDetailsTitle.
  ///
  /// In en, this message translates to:
  /// **'Secure pairing details'**
  String get pairingSecureDetailsTitle;

  /// No description provided for @pairingSecureDetailsBody.
  ///
  /// In en, this message translates to:
  /// **'On your computer, open DJL → Settings → Remote, copy the pairing code, then paste it here.'**
  String get pairingSecureDetailsBody;

  /// No description provided for @pairingPasteCode.
  ///
  /// In en, this message translates to:
  /// **'Paste pairing code'**
  String get pairingPasteCode;

  /// No description provided for @pairingPayloadHint.
  ///
  /// In en, this message translates to:
  /// **'RMX1:… or QR JSON'**
  String get pairingPayloadHint;

  /// No description provided for @pairingPairSecurely.
  ///
  /// In en, this message translates to:
  /// **'Pair securely'**
  String get pairingPairSecurely;

  /// No description provided for @pairingRelayUrlLabel.
  ///
  /// In en, this message translates to:
  /// **'Desktop relay URL'**
  String get pairingRelayUrlLabel;

  /// No description provided for @pairingSwitchDeviceTitle.
  ///
  /// In en, this message translates to:
  /// **'Switch device?'**
  String get pairingSwitchDeviceTitle;

  /// No description provided for @pairingSwitchDeviceBody.
  ///
  /// In en, this message translates to:
  /// **'DJL will try to stop in-progress runs on this computer and reload chats for the other device.'**
  String get pairingSwitchDeviceBody;

  /// No description provided for @pairingSwitch.
  ///
  /// In en, this message translates to:
  /// **'Switch'**
  String get pairingSwitch;

  /// No description provided for @pairingCancellingSwitch.
  ///
  /// In en, this message translates to:
  /// **'Cancelling switch…'**
  String get pairingCancellingSwitch;

  /// No description provided for @pairingSwitchingDevice.
  ///
  /// In en, this message translates to:
  /// **'Switching device…'**
  String get pairingSwitchingDevice;

  /// No description provided for @pairingCancelSwitch.
  ///
  /// In en, this message translates to:
  /// **'Cancel switch'**
  String get pairingCancelSwitch;

  /// No description provided for @pairingChooseMatchingMac.
  ///
  /// In en, this message translates to:
  /// **'Choose the saved computer matching this link’s verified identity.'**
  String get pairingChooseMatchingMac;

  /// No description provided for @pairingChooseMacForLink.
  ///
  /// In en, this message translates to:
  /// **'Choose a saved computer to open the linked conversation.'**
  String get pairingChooseMacForLink;

  /// No description provided for @pairingOpeningLinkedConversation.
  ///
  /// In en, this message translates to:
  /// **'Opening linked desktop conversation…'**
  String get pairingOpeningLinkedConversation;

  /// No description provided for @pairingRetryDesktopLink.
  ///
  /// In en, this message translates to:
  /// **'Retry desktop link'**
  String get pairingRetryDesktopLink;

  /// No description provided for @pairingCancelDesktopLink.
  ///
  /// In en, this message translates to:
  /// **'Cancel desktop link'**
  String get pairingCancelDesktopLink;

  /// No description provided for @pairingMatchesLinkIdentity.
  ///
  /// In en, this message translates to:
  /// **'Matches this link’s verified identity'**
  String get pairingMatchesLinkIdentity;

  /// No description provided for @pairingDifferentIdentity.
  ///
  /// In en, this message translates to:
  /// **'Different desktop identity'**
  String get pairingDifferentIdentity;

  /// No description provided for @pairingSavedVerifiedIdentity.
  ///
  /// In en, this message translates to:
  /// **'Saved, verified desktop identity'**
  String get pairingSavedVerifiedIdentity;

  /// No description provided for @pairingReconnect.
  ///
  /// In en, this message translates to:
  /// **'Reconnect'**
  String get pairingReconnect;

  /// No description provided for @pairingConnections.
  ///
  /// In en, this message translates to:
  /// **'Connections'**
  String get pairingConnections;

  /// No description provided for @pairingScanQrCode.
  ///
  /// In en, this message translates to:
  /// **'Scan QR Code'**
  String get pairingScanQrCode;

  /// No description provided for @pairingPairWithCode.
  ///
  /// In en, this message translates to:
  /// **'Pair with Code'**
  String get pairingPairWithCode;

  /// No description provided for @pairingConnectToDesktop.
  ///
  /// In en, this message translates to:
  /// **'Connect to DJL Desktop'**
  String get pairingConnectToDesktop;

  /// No description provided for @pairingChooseSavedMac.
  ///
  /// In en, this message translates to:
  /// **'Choose a saved computer'**
  String get pairingChooseSavedMac;

  /// No description provided for @pairingFirstPairingHint.
  ///
  /// In en, this message translates to:
  /// **'Open DJL on your Mac, Windows or Linux computer, then go to Settings → Remote.'**
  String get pairingFirstPairingHint;

  /// No description provided for @pairingGetDesktop.
  ///
  /// In en, this message translates to:
  /// **'Get DJL for your Mac, Windows or Linux computer'**
  String get pairingGetDesktop;

  /// No description provided for @pairingScanTitle.
  ///
  /// In en, this message translates to:
  /// **'Scan DJL desktop QR'**
  String get pairingScanTitle;

  /// No description provided for @pairingCameraDenied.
  ///
  /// In en, this message translates to:
  /// **'Camera access is denied. You can paste the pairing code instead.'**
  String get pairingCameraDenied;

  /// No description provided for @pairingScanUnsupported.
  ///
  /// In en, this message translates to:
  /// **'QR scanning is not available on this device. You can paste the pairing code instead.'**
  String get pairingScanUnsupported;

  /// No description provided for @pairingCameraUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The camera is unavailable. You can paste the pairing code instead.'**
  String get pairingCameraUnavailable;

  /// No description provided for @pairingSwitchDevice.
  ///
  /// In en, this message translates to:
  /// **'Switch device'**
  String get pairingSwitchDevice;

  /// No description provided for @pairingSwitchTo.
  ///
  /// In en, this message translates to:
  /// **'Switch to'**
  String get pairingSwitchTo;

  /// No description provided for @pairingStatusSwitching.
  ///
  /// In en, this message translates to:
  /// **'Switching…'**
  String get pairingStatusSwitching;

  /// No description provided for @pairingStatusConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected'**
  String get pairingStatusConnected;

  /// No description provided for @pairingStatusSelected.
  ///
  /// In en, this message translates to:
  /// **'Selected'**
  String get pairingStatusSelected;

  /// No description provided for @pairingStatusPrevious.
  ///
  /// In en, this message translates to:
  /// **'Previous'**
  String get pairingStatusPrevious;

  /// No description provided for @pairingStatusSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get pairingStatusSaved;

  /// No description provided for @pairingForget.
  ///
  /// In en, this message translates to:
  /// **'Forget'**
  String get pairingForget;

  /// No description provided for @pairingForgetDeviceTitle.
  ///
  /// In en, this message translates to:
  /// **'Forget this device?'**
  String get pairingForgetDeviceTitle;

  /// No description provided for @pairingForgetDeviceBody.
  ///
  /// In en, this message translates to:
  /// **'{name} will be removed from this phone. Scan its QR code again to reconnect.'**
  String pairingForgetDeviceBody(String name);

  /// No description provided for @pairingActiveBadge.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get pairingActiveBadge;

  /// No description provided for @pairingShowInMenu.
  ///
  /// In en, this message translates to:
  /// **'Show {name} in device menu'**
  String pairingShowInMenu(String name);

  /// No description provided for @pairingMenuVisibilityUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Menu visibility unavailable'**
  String get pairingMenuVisibilityUnavailable;

  /// No description provided for @pairingClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get pairingClose;

  /// No description provided for @pairingActiveDevice.
  ///
  /// In en, this message translates to:
  /// **'Active device'**
  String get pairingActiveDevice;

  /// No description provided for @pairingActiveDeviceNamed.
  ///
  /// In en, this message translates to:
  /// **'Active device, {name}'**
  String pairingActiveDeviceNamed(String name);

  /// No description provided for @pairingDevicesInMenu.
  ///
  /// In en, this message translates to:
  /// **'{count} devices in menu'**
  String pairingDevicesInMenu(int count);

  /// No description provided for @pairingDevices.
  ///
  /// In en, this message translates to:
  /// **'Devices'**
  String get pairingDevices;

  /// No description provided for @pairingNoDevices.
  ///
  /// In en, this message translates to:
  /// **'No paired devices yet.'**
  String get pairingNoDevices;

  /// No description provided for @pairingScanQr.
  ///
  /// In en, this message translates to:
  /// **'Scan QR'**
  String get pairingScanQr;

  /// No description provided for @pairingForgetDesktop.
  ///
  /// In en, this message translates to:
  /// **'Forget desktop'**
  String get pairingForgetDesktop;

  /// No description provided for @pairingRecencyNow.
  ///
  /// In en, this message translates to:
  /// **'now'**
  String get pairingRecencyNow;

  /// No description provided for @pairingRecencyMinutes.
  ///
  /// In en, this message translates to:
  /// **'{count}m'**
  String pairingRecencyMinutes(int count);

  /// No description provided for @pairingRecencyHours.
  ///
  /// In en, this message translates to:
  /// **'{count}h'**
  String pairingRecencyHours(int count);

  /// No description provided for @pairingRecencyDays.
  ///
  /// In en, this message translates to:
  /// **'{count}d'**
  String pairingRecencyDays(int count);

  /// No description provided for @pairingRecencyAgo.
  ///
  /// In en, this message translates to:
  /// **'{age} ago'**
  String pairingRecencyAgo(String age);

  /// No description provided for @pairingRecencyIn.
  ///
  /// In en, this message translates to:
  /// **'in {age}'**
  String pairingRecencyIn(String age);

  /// No description provided for @chatUiCloseNavigation.
  ///
  /// In en, this message translates to:
  /// **'Close navigation'**
  String get chatUiCloseNavigation;

  /// No description provided for @chatUiRuntime.
  ///
  /// In en, this message translates to:
  /// **'Runtime'**
  String get chatUiRuntime;

  /// No description provided for @chatUiContinueIn.
  ///
  /// In en, this message translates to:
  /// **'Continue in'**
  String get chatUiContinueIn;

  /// No description provided for @chatUiLocal.
  ///
  /// In en, this message translates to:
  /// **'Local'**
  String get chatUiLocal;

  /// No description provided for @chatUiWorktree.
  ///
  /// In en, this message translates to:
  /// **'Worktree'**
  String get chatUiWorktree;

  /// No description provided for @chatUiCurrentBranch.
  ///
  /// In en, this message translates to:
  /// **'Current Branch'**
  String get chatUiCurrentBranch;

  /// No description provided for @chatUiCollapseProjectControls.
  ///
  /// In en, this message translates to:
  /// **'Collapse project controls'**
  String get chatUiCollapseProjectControls;

  /// No description provided for @chatUiExpandProjectControls.
  ///
  /// In en, this message translates to:
  /// **'Expand project controls'**
  String get chatUiExpandProjectControls;

  /// No description provided for @chatUiQueuedMessages.
  ///
  /// In en, this message translates to:
  /// **'Queued messages'**
  String get chatUiQueuedMessages;

  /// No description provided for @chatUiQueuedHint.
  ///
  /// In en, this message translates to:
  /// **'Shows the queued follow-ups in a sheet'**
  String get chatUiQueuedHint;

  /// No description provided for @chatUiQueued.
  ///
  /// In en, this message translates to:
  /// **'Queued'**
  String get chatUiQueued;

  /// No description provided for @chatUiQueuedNeedsPlanModel.
  ///
  /// In en, this message translates to:
  /// **'Choose a model that supports Plan mode before moving this draft into the input.'**
  String get chatUiQueuedNeedsPlanModel;

  /// No description provided for @chatUiImageCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 image} other{{count} images}}'**
  String chatUiImageCount(int count);

  /// No description provided for @chatUiAttachedContext.
  ///
  /// In en, this message translates to:
  /// **'Attached context'**
  String get chatUiAttachedContext;

  /// No description provided for @chatUiMoveDraftToInput.
  ///
  /// In en, this message translates to:
  /// **'Move draft into input'**
  String get chatUiMoveDraftToInput;

  /// No description provided for @chatUiSteerQueued.
  ///
  /// In en, this message translates to:
  /// **'Steer queued message'**
  String get chatUiSteerQueued;

  /// No description provided for @chatUiSteer.
  ///
  /// In en, this message translates to:
  /// **'Steer'**
  String get chatUiSteer;

  /// No description provided for @chatUiDeleteQueued.
  ///
  /// In en, this message translates to:
  /// **'Delete queued message'**
  String get chatUiDeleteQueued;

  /// No description provided for @chatUiCopyResponse.
  ///
  /// In en, this message translates to:
  /// **'Copy response'**
  String get chatUiCopyResponse;

  /// No description provided for @chatUiCopied.
  ///
  /// In en, this message translates to:
  /// **'Copied'**
  String get chatUiCopied;

  /// No description provided for @chatUiLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get chatUiLoading;

  /// No description provided for @chatUiSelectModel.
  ///
  /// In en, this message translates to:
  /// **'Select model'**
  String get chatUiSelectModel;

  /// No description provided for @chatUiSpeed.
  ///
  /// In en, this message translates to:
  /// **'Speed'**
  String get chatUiSpeed;

  /// No description provided for @chatUiSpeedFast.
  ///
  /// In en, this message translates to:
  /// **'Fast'**
  String get chatUiSpeedFast;

  /// No description provided for @chatUiChatControls.
  ///
  /// In en, this message translates to:
  /// **'Chat controls'**
  String get chatUiChatControls;

  /// No description provided for @chatUiControlsConnectionChanged.
  ///
  /// In en, this message translates to:
  /// **'Connection changed. Reopen chat controls.'**
  String get chatUiControlsConnectionChanged;

  /// No description provided for @chatUiEffort.
  ///
  /// In en, this message translates to:
  /// **'Effort'**
  String get chatUiEffort;

  /// No description provided for @chatUiEffortFaster.
  ///
  /// In en, this message translates to:
  /// **'Faster'**
  String get chatUiEffortFaster;

  /// No description provided for @chatUiEffortSmarter.
  ///
  /// In en, this message translates to:
  /// **'Smarter'**
  String get chatUiEffortSmarter;

  /// No description provided for @chatUiEffortRecommended.
  ///
  /// In en, this message translates to:
  /// **'Recommended'**
  String get chatUiEffortRecommended;

  /// No description provided for @chatUiAboutEffort.
  ///
  /// In en, this message translates to:
  /// **'About effort'**
  String get chatUiAboutEffort;

  /// No description provided for @chatUiEffortNote.
  ///
  /// In en, this message translates to:
  /// **'Higher effort thinks longer before answering. Ultracode also lets Claude plan multi-step workflows on its own.'**
  String get chatUiEffortNote;

  /// No description provided for @chatUiEffortNoteBasic.
  ///
  /// In en, this message translates to:
  /// **'Higher effort thinks longer before answering.'**
  String get chatUiEffortNoteBasic;

  /// No description provided for @chatUiCopySessionId.
  ///
  /// In en, this message translates to:
  /// **'Copy session ID'**
  String get chatUiCopySessionId;

  /// No description provided for @chatUiRenameChat.
  ///
  /// In en, this message translates to:
  /// **'Rename chat'**
  String get chatUiRenameChat;

  /// No description provided for @chatUiUnpinChat.
  ///
  /// In en, this message translates to:
  /// **'Unpin chat'**
  String get chatUiUnpinChat;

  /// No description provided for @chatUiPinChat.
  ///
  /// In en, this message translates to:
  /// **'Pin chat'**
  String get chatUiPinChat;

  /// No description provided for @chatUiUnarchiveChat.
  ///
  /// In en, this message translates to:
  /// **'Unarchive chat'**
  String get chatUiUnarchiveChat;

  /// No description provided for @chatUiArchiveChat.
  ///
  /// In en, this message translates to:
  /// **'Archive chat'**
  String get chatUiArchiveChat;

  /// No description provided for @chatUiRemoveFromDevice.
  ///
  /// In en, this message translates to:
  /// **'Remove from this device'**
  String get chatUiRemoveFromDevice;

  /// No description provided for @chatUiSessionIdCopied.
  ///
  /// In en, this message translates to:
  /// **'Session ID copied.'**
  String get chatUiSessionIdCopied;

  /// No description provided for @chatUiRemoveChatTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove this chat from this device?'**
  String get chatUiRemoveChatTitle;

  /// No description provided for @chatUiRemoveChatBodyArchived.
  ///
  /// In en, this message translates to:
  /// **'The chat stays on your desktop. Subagent chats are archived locally.'**
  String get chatUiRemoveChatBodyArchived;

  /// No description provided for @chatUiRemoveChatBody.
  ///
  /// In en, this message translates to:
  /// **'The chat stays on your desktop. It will also be archived there. Subagent chats are archived locally.'**
  String get chatUiRemoveChatBody;

  /// No description provided for @chatUiRemoveChat.
  ///
  /// In en, this message translates to:
  /// **'Remove chat'**
  String get chatUiRemoveChat;

  /// No description provided for @chatUiChatName.
  ///
  /// In en, this message translates to:
  /// **'Chat name'**
  String get chatUiChatName;

  /// No description provided for @chatUiSaveName.
  ///
  /// In en, this message translates to:
  /// **'Save name'**
  String get chatUiSaveName;

  /// No description provided for @chatUiCopyPathFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not copy the path. Try again.'**
  String get chatUiCopyPathFailed;

  /// No description provided for @chatUiConversationChanged.
  ///
  /// In en, this message translates to:
  /// **'Conversation changed'**
  String get chatUiConversationChanged;

  /// No description provided for @chatUiCloseLocation.
  ///
  /// In en, this message translates to:
  /// **'Close location'**
  String get chatUiCloseLocation;

  /// No description provided for @chatUiThreadLabel.
  ///
  /// In en, this message translates to:
  /// **'Thread'**
  String get chatUiThreadLabel;

  /// No description provided for @chatUiRenameConversation.
  ///
  /// In en, this message translates to:
  /// **'Rename conversation'**
  String get chatUiRenameConversation;

  /// No description provided for @chatUiPathLabel.
  ///
  /// In en, this message translates to:
  /// **'Path'**
  String get chatUiPathLabel;

  /// No description provided for @chatUiPathCopied.
  ///
  /// In en, this message translates to:
  /// **'Path copied'**
  String get chatUiPathCopied;

  /// No description provided for @chatUiCopyPath.
  ///
  /// In en, this message translates to:
  /// **'Copy path'**
  String get chatUiCopyPath;

  /// No description provided for @chatUiLocationStale.
  ///
  /// In en, this message translates to:
  /// **'Close this sheet and reopen the conversation location.'**
  String get chatUiLocationStale;

  /// No description provided for @chatUiMoreThreadActions.
  ///
  /// In en, this message translates to:
  /// **'More thread actions'**
  String get chatUiMoreThreadActions;

  /// No description provided for @chatUiPreviousMessages.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 previous message} other{{count} previous messages}}'**
  String chatUiPreviousMessages(int count);

  /// No description provided for @chatUiMoreToolCalls.
  ///
  /// In en, this message translates to:
  /// **'+{count} tool calls'**
  String chatUiMoreToolCalls(int count);

  /// No description provided for @chatUiRanCommands.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Ran 1 command} other{Ran {count} commands}}'**
  String chatUiRanCommands(int count);

  /// No description provided for @chatUiCommandsFailed.
  ///
  /// In en, this message translates to:
  /// **'{count} failed'**
  String chatUiCommandsFailed(int count);

  /// No description provided for @chatUiCommandsStopped.
  ///
  /// In en, this message translates to:
  /// **'{count} stopped'**
  String chatUiCommandsStopped(int count);

  /// No description provided for @chatUiCollapsePreviousMessages.
  ///
  /// In en, this message translates to:
  /// **'Collapse previous messages'**
  String get chatUiCollapsePreviousMessages;

  /// No description provided for @chatUiExpandPreviousMessages.
  ///
  /// In en, this message translates to:
  /// **'Expand previous messages'**
  String get chatUiExpandPreviousMessages;

  /// No description provided for @chatUiCollapseCommands.
  ///
  /// In en, this message translates to:
  /// **'Collapse commands'**
  String get chatUiCollapseCommands;

  /// No description provided for @chatUiExpandCommands.
  ///
  /// In en, this message translates to:
  /// **'Expand commands'**
  String get chatUiExpandCommands;

  /// No description provided for @chatUiCollapseToolCalls.
  ///
  /// In en, this message translates to:
  /// **'Collapse tool calls'**
  String get chatUiCollapseToolCalls;

  /// No description provided for @chatUiExpandToolCalls.
  ///
  /// In en, this message translates to:
  /// **'Expand tool calls'**
  String get chatUiExpandToolCalls;

  /// No description provided for @chatUiQuestions.
  ///
  /// In en, this message translates to:
  /// **'Questions'**
  String get chatUiQuestions;

  /// No description provided for @chatUiQuestionPage.
  ///
  /// In en, this message translates to:
  /// **'{page} of {total}'**
  String chatUiQuestionPage(int page, int total);

  /// No description provided for @chatUiQuestionResponseUnknown.
  ///
  /// In en, this message translates to:
  /// **'A previous response may have been sent. Check the desktop state before replying again.'**
  String get chatUiQuestionResponseUnknown;

  /// No description provided for @chatUiBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get chatUiBack;

  /// No description provided for @chatUiQuestionClosing.
  ///
  /// In en, this message translates to:
  /// **'Closing...'**
  String get chatUiQuestionClosing;

  /// Dismisses the agent's question
  ///
  /// In en, this message translates to:
  /// **'ESC'**
  String get chatUiQuestionEsc;

  /// No description provided for @chatUiNext.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get chatUiNext;

  /// No description provided for @chatUiResponseSent.
  ///
  /// In en, this message translates to:
  /// **'Response sent'**
  String get chatUiResponseSent;

  /// No description provided for @chatUiSendingDots.
  ///
  /// In en, this message translates to:
  /// **'Sending...'**
  String get chatUiSendingDots;

  /// No description provided for @chatUiSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get chatUiSend;

  /// No description provided for @chatUiSelectUpTo.
  ///
  /// In en, this message translates to:
  /// **'Select up to {limit}'**
  String chatUiSelectUpTo(int limit);

  /// No description provided for @chatUiOtherAnswer.
  ///
  /// In en, this message translates to:
  /// **'Other answer'**
  String get chatUiOtherAnswer;

  /// No description provided for @chatUiYourAnswer.
  ///
  /// In en, this message translates to:
  /// **'Your answer'**
  String get chatUiYourAnswer;

  /// Font option that uses the system font.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get settingsFontSystem;

  /// No description provided for @settingsUnlockReason.
  ///
  /// In en, this message translates to:
  /// **'Unlock DJL and your remote coding sessions.'**
  String get settingsUnlockReason;

  /// No description provided for @settingsUsageWeekly.
  ///
  /// In en, this message translates to:
  /// **'Weekly'**
  String get settingsUsageWeekly;

  /// No description provided for @settingsUsageWeeks.
  ///
  /// In en, this message translates to:
  /// **'{count}w'**
  String settingsUsageWeeks(int count);

  /// No description provided for @settingsUsageDays.
  ///
  /// In en, this message translates to:
  /// **'{count}d'**
  String settingsUsageDays(int count);

  /// No description provided for @settingsUsageHours.
  ///
  /// In en, this message translates to:
  /// **'{count}h'**
  String settingsUsageHours(int count);

  /// No description provided for @settingsUsageMinutes.
  ///
  /// In en, this message translates to:
  /// **'{count}m'**
  String settingsUsageMinutes(int count);

  /// Theme option that follows the system.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get settingsThemeSystem;

  /// No description provided for @settingsThemeLight.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get settingsThemeLight;

  /// No description provided for @settingsThemeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get settingsThemeDark;

  /// No description provided for @settingsAppearance.
  ///
  /// In en, this message translates to:
  /// **'Appearance'**
  String get settingsAppearance;

  /// No description provided for @settingsFont.
  ///
  /// In en, this message translates to:
  /// **'Font'**
  String get settingsFont;

  /// No description provided for @settingsLiquidGlass.
  ///
  /// In en, this message translates to:
  /// **'Liquid Glass'**
  String get settingsLiquidGlass;

  /// No description provided for @settingsHaptics.
  ///
  /// In en, this message translates to:
  /// **'Haptic feedback'**
  String get settingsHaptics;

  /// No description provided for @settingsNewChats.
  ///
  /// In en, this message translates to:
  /// **'New chats'**
  String get settingsNewChats;

  /// No description provided for @settingsNewChatMode.
  ///
  /// In en, this message translates to:
  /// **'Start in'**
  String get settingsNewChatMode;

  /// No description provided for @settingsHapticsDetail.
  ///
  /// In en, this message translates to:
  /// **'Gentle taps when you press, pick and send.'**
  String get settingsHapticsDetail;

  /// No description provided for @settingsTheme.
  ///
  /// In en, this message translates to:
  /// **'Theme'**
  String get settingsTheme;

  /// No description provided for @settingsNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get settingsNotifications;

  /// No description provided for @settingsInAppAlertsFooter.
  ///
  /// In en, this message translates to:
  /// **'Show a banner when another conversation’s task finishes.'**
  String get settingsInAppAlertsFooter;

  /// No description provided for @settingsInAppAlerts.
  ///
  /// In en, this message translates to:
  /// **'In-app alerts'**
  String get settingsInAppAlerts;

  /// No description provided for @settingsVoice.
  ///
  /// In en, this message translates to:
  /// **'Voice'**
  String get settingsVoice;

  /// No description provided for @settingsVoiceFooter.
  ///
  /// In en, this message translates to:
  /// **'Review dictation before sending. Replies use your device’s voice.'**
  String get settingsVoiceFooter;

  /// No description provided for @settingsSpeakReplies.
  ///
  /// In en, this message translates to:
  /// **'Speak new replies'**
  String get settingsSpeakReplies;

  /// No description provided for @settingsRetryReading.
  ///
  /// In en, this message translates to:
  /// **'Retry reading settings'**
  String get settingsRetryReading;

  /// No description provided for @settingsErrorPartialSave.
  ///
  /// In en, this message translates to:
  /// **'Some defaults may have been saved in part. Review the reloaded choices and retry.'**
  String get settingsErrorPartialSave;

  /// No description provided for @settingsErrorPartialReload.
  ///
  /// In en, this message translates to:
  /// **'Defaults may have been saved in part. Could not reload preferences. Retry reading settings first.'**
  String get settingsErrorPartialReload;

  /// No description provided for @settingsErrorRead.
  ///
  /// In en, this message translates to:
  /// **'Could not read saved settings. Retry to keep your preferences.'**
  String get settingsErrorRead;

  /// No description provided for @settingsErrorSave.
  ///
  /// In en, this message translates to:
  /// **'Could not save this setting. Your previous choice is unchanged. Try again.'**
  String get settingsErrorSave;

  /// No description provided for @settingsUsageResets.
  ///
  /// In en, this message translates to:
  /// **'resets {when}'**
  String settingsUsageResets(String when);

  /// No description provided for @settingsUsage.
  ///
  /// In en, this message translates to:
  /// **'Usage'**
  String get settingsUsage;

  /// No description provided for @settingsUsageFooter.
  ///
  /// In en, this message translates to:
  /// **'Account-wide rate limits from your paired device.'**
  String get settingsUsageFooter;

  /// No description provided for @settingsUsageLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading current limits...'**
  String get settingsUsageLoading;

  /// No description provided for @settingsUsageConnect.
  ///
  /// In en, this message translates to:
  /// **'Connect your paired device to load current limits.'**
  String get settingsUsageConnect;

  /// No description provided for @settingsUsageUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Rate limits are unavailable for this account.'**
  String get settingsUsageUnavailable;

  /// No description provided for @settingsUsageLeft.
  ///
  /// In en, this message translates to:
  /// **'{percent}% left'**
  String settingsUsageLeft(int percent);

  /// No description provided for @settingsUsageStale.
  ///
  /// In en, this message translates to:
  /// **'Last known limits. Reconnect or refresh to update.'**
  String get settingsUsageStale;

  /// No description provided for @settingsUsageRefreshTooltip.
  ///
  /// In en, this message translates to:
  /// **'Refresh usage'**
  String get settingsUsageRefreshTooltip;

  /// No description provided for @settingsUsageRefreshing.
  ///
  /// In en, this message translates to:
  /// **'Refreshing...'**
  String get settingsUsageRefreshing;

  /// No description provided for @settingsUsageRefresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh'**
  String get settingsUsageRefresh;

  /// No description provided for @settingsUsageRuntimeUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Rate limits are unavailable for this runtime.'**
  String get settingsUsageRuntimeUnavailable;

  /// No description provided for @settingsUsageLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load current limits. Try again.'**
  String get settingsUsageLoadFailed;

  /// No description provided for @settingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settingsTitle;

  /// No description provided for @settingsOpenCloudChat.
  ///
  /// In en, this message translates to:
  /// **'Open DJL Cloud chat'**
  String get settingsOpenCloudChat;

  /// No description provided for @settingsSignInCloud.
  ///
  /// In en, this message translates to:
  /// **'Sign in to DJL Cloud'**
  String get settingsSignInCloud;

  /// No description provided for @settingsCloudSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Chat, images, and background tasks without your computer'**
  String get settingsCloudSubtitle;

  /// No description provided for @settingsDevicePermissions.
  ///
  /// In en, this message translates to:
  /// **'Device permissions'**
  String get settingsDevicePermissions;

  /// No description provided for @settingsDevice.
  ///
  /// In en, this message translates to:
  /// **'Device'**
  String get settingsDevice;

  /// No description provided for @settingsMyMacs.
  ///
  /// In en, this message translates to:
  /// **'My computers'**
  String get settingsMyMacs;

  /// No description provided for @settingsLocked.
  ///
  /// In en, this message translates to:
  /// **'DJL is locked'**
  String get settingsLocked;

  /// No description provided for @settingsPreparing.
  ///
  /// In en, this message translates to:
  /// **'Preparing DJL'**
  String get settingsPreparing;

  /// No description provided for @settingsStartFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not start DJL'**
  String get settingsStartFailed;

  /// No description provided for @settingsPrivateNote.
  ///
  /// In en, this message translates to:
  /// **'Your remote sessions stay private when you step away.'**
  String get settingsPrivateNote;

  /// No description provided for @settingsRetryStartup.
  ///
  /// In en, this message translates to:
  /// **'Retry startup'**
  String get settingsRetryStartup;

  /// No description provided for @settingsUnlockHint.
  ///
  /// In en, this message translates to:
  /// **'Authenticates with Face ID, Touch ID, or your device passcode'**
  String get settingsUnlockHint;

  /// No description provided for @settingsUnlocking.
  ///
  /// In en, this message translates to:
  /// **'Unlocking…'**
  String get settingsUnlocking;

  /// No description provided for @settingsUnlock.
  ///
  /// In en, this message translates to:
  /// **'Unlock DJL'**
  String get settingsUnlock;

  /// No description provided for @settingsLockSetup.
  ///
  /// In en, this message translates to:
  /// **'Set up Face ID, Touch ID, or a device passcode to unlock DJL.'**
  String get settingsLockSetup;

  /// No description provided for @settingsLockStillLocked.
  ///
  /// In en, this message translates to:
  /// **'DJL is still locked. Unlock DJL to continue.'**
  String get settingsLockStillLocked;

  /// No description provided for @settingsLockCancelled.
  ///
  /// In en, this message translates to:
  /// **'Authentication was cancelled or unavailable. Unlock DJL to continue.'**
  String get settingsLockCancelled;

  /// No description provided for @settingsBridgeUnknown.
  ///
  /// In en, this message translates to:
  /// **'Unknown'**
  String get settingsBridgeUnknown;

  /// No description provided for @settingsBridgeInstalled.
  ///
  /// In en, this message translates to:
  /// **'Installed'**
  String get settingsBridgeInstalled;

  /// No description provided for @settingsBridgeUpToDate.
  ///
  /// In en, this message translates to:
  /// **'Up to date'**
  String get settingsBridgeUpToDate;

  /// No description provided for @settingsBridgeUpdateAvailable.
  ///
  /// In en, this message translates to:
  /// **'Update available'**
  String get settingsBridgeUpdateAvailable;

  /// No description provided for @settingsBridgeDifferentBuild.
  ///
  /// In en, this message translates to:
  /// **'Different build'**
  String get settingsBridgeDifferentBuild;

  /// No description provided for @settingsBridgeConnectHint.
  ///
  /// In en, this message translates to:
  /// **'Connect to your computer to see its DJL version.'**
  String get settingsBridgeConnectHint;

  /// No description provided for @settingsBridgeStaleHint.
  ///
  /// In en, this message translates to:
  /// **'Last known version. Reconnect to check again.'**
  String get settingsBridgeStaleHint;

  /// No description provided for @settingsBridgeMatches.
  ///
  /// In en, this message translates to:
  /// **'DJL on your computer matches the latest release.'**
  String get settingsBridgeMatches;

  /// No description provided for @settingsBridgeNewer.
  ///
  /// In en, this message translates to:
  /// **'A newer DJL release is available. Update DJL on your computer.'**
  String get settingsBridgeNewer;

  /// No description provided for @settingsBridgeDifferent.
  ///
  /// In en, this message translates to:
  /// **'Your computer is running a different build than the latest release.'**
  String get settingsBridgeDifferent;

  /// No description provided for @settingsBridgeStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get settingsBridgeStatus;

  /// No description provided for @settingsBridgeLastKnown.
  ///
  /// In en, this message translates to:
  /// **'Last known · {status}'**
  String settingsBridgeLastKnown(String status);

  /// No description provided for @settingsVersion.
  ///
  /// In en, this message translates to:
  /// **'Version'**
  String get settingsVersion;

  /// No description provided for @settingsBridgeLatest.
  ///
  /// In en, this message translates to:
  /// **'Latest'**
  String get settingsBridgeLatest;

  /// No description provided for @settingsBridgeUpdate.
  ///
  /// In en, this message translates to:
  /// **'Update DJL on your computer'**
  String get settingsBridgeUpdate;

  /// No description provided for @settingsBridgeCheck.
  ///
  /// In en, this message translates to:
  /// **'Check for a DJL update'**
  String get settingsBridgeCheck;

  /// No description provided for @settingsElapsedDays.
  ///
  /// In en, this message translates to:
  /// **'{days, plural, =1{1 day} other{{days} days}}'**
  String settingsElapsedDays(int days);

  /// No description provided for @settingsElapsedHours.
  ///
  /// In en, this message translates to:
  /// **'{hours, plural, =1{1 hr} other{{hours} hrs}}, {minutes} mins'**
  String settingsElapsedHours(int hours, int minutes);

  /// No description provided for @settingsElapsedMinutes.
  ///
  /// In en, this message translates to:
  /// **'{minutes} mins, {seconds} secs'**
  String settingsElapsedMinutes(int minutes, int seconds);

  /// No description provided for @settingsElapsedSeconds.
  ///
  /// In en, this message translates to:
  /// **'{seconds} secs'**
  String settingsElapsedSeconds(int seconds);

  /// No description provided for @settingsArchived.
  ///
  /// In en, this message translates to:
  /// **'Archived'**
  String get settingsArchived;

  /// No description provided for @settingsArchivedChats.
  ///
  /// In en, this message translates to:
  /// **'Archived Chats'**
  String get settingsArchivedChats;

  /// No description provided for @settingsArchivedSaved.
  ///
  /// In en, this message translates to:
  /// **'{count} saved locally'**
  String settingsArchivedSaved(int count);

  /// No description provided for @settingsArchivedActions.
  ///
  /// In en, this message translates to:
  /// **'Archived chat actions'**
  String get settingsArchivedActions;

  /// No description provided for @settingsUnarchive.
  ///
  /// In en, this message translates to:
  /// **'Unarchive'**
  String get settingsUnarchive;

  /// No description provided for @settingsRemoveFromPhone.
  ///
  /// In en, this message translates to:
  /// **'Remove from Phone'**
  String get settingsRemoveFromPhone;

  /// No description provided for @settingsRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get settingsRemove;

  /// No description provided for @settingsNoArchived.
  ///
  /// In en, this message translates to:
  /// **'No archived chats'**
  String get settingsNoArchived;

  /// No description provided for @settingsRemoveTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove \"{title}\" from this phone?'**
  String settingsRemoveTitle(String title);

  /// No description provided for @settingsRemoveBody.
  ///
  /// In en, this message translates to:
  /// **'This only removes the chat from DJL on this phone. Nothing is removed from your paired desktop.'**
  String get settingsRemoveBody;

  /// No description provided for @settingsCloudRefreshFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not refresh account and Cloud settings.'**
  String get settingsCloudRefreshFailed;

  /// No description provided for @settingsLinkFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open this link. Try again.'**
  String get settingsLinkFailed;

  /// No description provided for @settingsOpenNotificationsFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open notification settings. Try again.'**
  String get settingsOpenNotificationsFailed;

  /// No description provided for @settingsAlertsUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Unavailable'**
  String get settingsAlertsUnavailable;

  /// No description provided for @settingsAlertsOff.
  ///
  /// In en, this message translates to:
  /// **'Off'**
  String get settingsAlertsOff;

  /// No description provided for @settingsAlertsEnabled.
  ///
  /// In en, this message translates to:
  /// **'Enabled'**
  String get settingsAlertsEnabled;

  /// No description provided for @settingsAlertsNotEnabled.
  ///
  /// In en, this message translates to:
  /// **'Not enabled'**
  String get settingsAlertsNotEnabled;

  /// No description provided for @settingsBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get settingsBack;

  /// No description provided for @settingsOpenNavigation.
  ///
  /// In en, this message translates to:
  /// **'Open navigation'**
  String get settingsOpenNavigation;

  /// No description provided for @settingsRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get settingsRetry;

  /// No description provided for @settingsAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get settingsAccount;

  /// No description provided for @settingsDjlAccount.
  ///
  /// In en, this message translates to:
  /// **'DJL account'**
  String get settingsDjlAccount;

  /// No description provided for @settingsAvailableCredits.
  ///
  /// In en, this message translates to:
  /// **'Available credits'**
  String get settingsAvailableCredits;

  /// No description provided for @settingsConversations.
  ///
  /// In en, this message translates to:
  /// **'Conversations'**
  String get settingsConversations;

  /// No description provided for @settingsArchivedChatsRow.
  ///
  /// In en, this message translates to:
  /// **'Archived chats'**
  String get settingsArchivedChatsRow;

  /// No description provided for @settingsRemoteAccess.
  ///
  /// In en, this message translates to:
  /// **'Remote access'**
  String get settingsRemoteAccess;

  /// No description provided for @settingsBackgroundAlerts.
  ///
  /// In en, this message translates to:
  /// **'Background alerts'**
  String get settingsBackgroundAlerts;

  /// No description provided for @settingsEnableBackgroundAlerts.
  ///
  /// In en, this message translates to:
  /// **'Enable background alerts'**
  String get settingsEnableBackgroundAlerts;

  /// No description provided for @settingsOpenNotificationSettings.
  ///
  /// In en, this message translates to:
  /// **'Open notification settings'**
  String get settingsOpenNotificationSettings;

  /// No description provided for @settingsVoiceIos.
  ///
  /// In en, this message translates to:
  /// **'Dictation stays on your iPhone. Review the text before sending. Replies use the iPhone voice.'**
  String get settingsVoiceIos;

  /// No description provided for @settingsVoiceDevice.
  ///
  /// In en, this message translates to:
  /// **'Dictation stays on your device. Review the text before sending. Replies use your device’s voice.'**
  String get settingsVoiceDevice;

  /// No description provided for @settingsAbout.
  ///
  /// In en, this message translates to:
  /// **'About'**
  String get settingsAbout;

  /// No description provided for @settingsTerms.
  ///
  /// In en, this message translates to:
  /// **'Terms'**
  String get settingsTerms;

  /// No description provided for @settingsPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy'**
  String get settingsPrivacy;

  /// No description provided for @settingsRetryLocalPrefs.
  ///
  /// In en, this message translates to:
  /// **'Retry local preferences'**
  String get settingsRetryLocalPrefs;

  /// No description provided for @settingsDeviceNameOnPhone.
  ///
  /// In en, this message translates to:
  /// **'Device name on this phone'**
  String get settingsDeviceNameOnPhone;

  /// No description provided for @settingsEditDeviceNameTooltip.
  ///
  /// In en, this message translates to:
  /// **'Edit device name'**
  String get settingsEditDeviceNameTooltip;

  /// No description provided for @settingsClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get settingsClose;

  /// No description provided for @settingsEditDeviceNameTitle.
  ///
  /// In en, this message translates to:
  /// **'Edit Device Name'**
  String get settingsEditDeviceNameTitle;

  /// No description provided for @settingsDeviceName.
  ///
  /// In en, this message translates to:
  /// **'Device name'**
  String get settingsDeviceName;

  /// No description provided for @settingsNicknameNote.
  ///
  /// In en, this message translates to:
  /// **'This nickname stays on this phone and appears anywhere this device is shown.'**
  String get settingsNicknameNote;

  /// No description provided for @settingsDeviceChanged.
  ///
  /// In en, this message translates to:
  /// **'This saved device changed. Close and reopen the editor.'**
  String get settingsDeviceChanged;

  /// No description provided for @settingsUseDefault.
  ///
  /// In en, this message translates to:
  /// **'Use Default'**
  String get settingsUseDefault;

  /// No description provided for @settingsSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get settingsSave;

  /// No description provided for @settingsAboutFooter.
  ///
  /// In en, this message translates to:
  /// **'Chats with your paired computer are end-to-end encrypted. DJL Cloud chats are encrypted in transit and stored on DJL servers.'**
  String get settingsAboutFooter;

  /// No description provided for @settingsHowDjlWorks.
  ///
  /// In en, this message translates to:
  /// **'How DJL Works'**
  String get settingsHowDjlWorks;

  /// No description provided for @settingsChatSupport.
  ///
  /// In en, this message translates to:
  /// **'Contact & Support'**
  String get settingsChatSupport;

  /// No description provided for @settingsPrivacyPolicy.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get settingsPrivacyPolicy;

  /// No description provided for @settingsTermsOfUse.
  ///
  /// In en, this message translates to:
  /// **'Terms of Use'**
  String get settingsTermsOfUse;

  /// No description provided for @settingsAboutDjl.
  ///
  /// In en, this message translates to:
  /// **'About DJL'**
  String get settingsAboutDjl;

  /// No description provided for @settingsOpenSource.
  ///
  /// In en, this message translates to:
  /// **'Open source'**
  String get settingsOpenSource;

  /// No description provided for @settingsMitLicense.
  ///
  /// In en, this message translates to:
  /// **'MIT License'**
  String get settingsMitLicense;

  /// No description provided for @hostYourMac.
  ///
  /// In en, this message translates to:
  /// **'Your computer'**
  String get hostYourMac;

  /// No description provided for @hostUpdating.
  ///
  /// In en, this message translates to:
  /// **'DJL is updating on your computer. This phone reconnects when it is back.'**
  String get hostUpdating;

  /// No description provided for @hostCheckingVersion.
  ///
  /// In en, this message translates to:
  /// **'Checking the DJL version on your computer…'**
  String get hostCheckingVersion;

  /// No description provided for @hostNowVersion.
  ///
  /// In en, this message translates to:
  /// **'DJL on your computer is now {version}.'**
  String hostNowVersion(String version);

  /// No description provided for @hostStillVersion.
  ///
  /// In en, this message translates to:
  /// **'DJL on your computer is still {version}. It may already be up to date.'**
  String hostStillVersion(String version);

  /// No description provided for @hostConnectedFooter.
  ///
  /// In en, this message translates to:
  /// **'Your chats reach DJL on your computer through the DJL relay, end-to-end encrypted. The relay cannot read them.'**
  String get hostConnectedFooter;

  /// No description provided for @hostReconnectFooter.
  ///
  /// In en, this message translates to:
  /// **'Open DJL on your computer to reconnect.'**
  String get hostReconnectFooter;

  /// No description provided for @hostDjlVersion.
  ///
  /// In en, this message translates to:
  /// **'DJL version'**
  String get hostDjlVersion;

  /// No description provided for @hostCheckFailedNow.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t check your computer just now.'**
  String get hostCheckFailedNow;

  /// No description provided for @hostReconnecting.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting…'**
  String get hostReconnecting;

  /// No description provided for @hostWakeScreen.
  ///
  /// In en, this message translates to:
  /// **'Wake the screen'**
  String get hostWakeScreen;

  /// No description provided for @hostWakeScreenDetail.
  ///
  /// In en, this message translates to:
  /// **'Turns your computer\'s display on while DJL is running.'**
  String get hostWakeScreenDetail;

  /// No description provided for @hostKeepAwake.
  ///
  /// In en, this message translates to:
  /// **'Keep computer awake'**
  String get hostKeepAwake;

  /// No description provided for @hostKeepAwakeDetail.
  ///
  /// In en, this message translates to:
  /// **'Stops your computer from sleeping while DJL is open. Best while it is charging.'**
  String get hostKeepAwakeDetail;

  /// No description provided for @hostUpdates.
  ///
  /// In en, this message translates to:
  /// **'Updates'**
  String get hostUpdates;

  /// No description provided for @hostUpdateDjl.
  ///
  /// In en, this message translates to:
  /// **'Update DJL'**
  String get hostUpdateDjl;

  /// No description provided for @hostUpdateDjlDetail.
  ///
  /// In en, this message translates to:
  /// **'Installs the newest DJL on your computer, then reconnects.'**
  String get hostUpdateDjlDetail;

  /// No description provided for @hostNotConnected.
  ///
  /// In en, this message translates to:
  /// **'Not connected'**
  String get hostNotConnected;

  /// No description provided for @hostConnectedChecking.
  ///
  /// In en, this message translates to:
  /// **'Connected · checking'**
  String get hostConnectedChecking;

  /// No description provided for @hostConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected'**
  String get hostConnected;

  /// No description provided for @hostStatusLabel.
  ///
  /// In en, this message translates to:
  /// **'DJL on your computer, {status}'**
  String hostStatusLabel(String status);

  /// No description provided for @hostDjlOnYourMac.
  ///
  /// In en, this message translates to:
  /// **'DJL on your computer'**
  String get hostDjlOnYourMac;

  /// No description provided for @hostUpdateTitle.
  ///
  /// In en, this message translates to:
  /// **'Update DJL on your computer?'**
  String get hostUpdateTitle;

  /// No description provided for @hostUpdateCurrent.
  ///
  /// In en, this message translates to:
  /// **'Your computer has DJL {version}.'**
  String hostUpdateCurrent(String version);

  /// No description provided for @hostUpdateBody.
  ///
  /// In en, this message translates to:
  /// **'DJL restarts on your computer to install the newest version. This phone disconnects for a moment and reconnects by itself.'**
  String get hostUpdateBody;

  /// No description provided for @hostUpdate.
  ///
  /// In en, this message translates to:
  /// **'Update'**
  String get hostUpdate;

  /// No description provided for @hostContinueOnDesktop.
  ///
  /// In en, this message translates to:
  /// **'Continue on desktop'**
  String get hostContinueOnDesktop;

  /// No description provided for @hostContinueTitle.
  ///
  /// In en, this message translates to:
  /// **'Continue on desktop?'**
  String get hostContinueTitle;

  /// No description provided for @hostContinueBody.
  ///
  /// In en, this message translates to:
  /// **'Open this chat in DJL on your computer.'**
  String get hostContinueBody;

  /// No description provided for @hostContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get hostContinue;

  /// No description provided for @hostActionFinished.
  ///
  /// In en, this message translates to:
  /// **'Host action finished.'**
  String get hostActionFinished;

  /// No description provided for @hostErrorUnsupported.
  ///
  /// In en, this message translates to:
  /// **'DJL on your computer can\'t do this yet. Update DJL on your computer.'**
  String get hostErrorUnsupported;

  /// No description provided for @hostErrorRefused.
  ///
  /// In en, this message translates to:
  /// **'Your computer turned this down. Check DJL on your computer and try again.'**
  String get hostErrorRefused;

  /// No description provided for @hostErrorUncertain.
  ///
  /// In en, this message translates to:
  /// **'We could not tell whether this worked. Check your computer before trying again.'**
  String get hostErrorUncertain;

  /// No description provided for @hostCheckFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not check your computer. Try again.'**
  String get hostCheckFailed;

  /// No description provided for @hostCheckingFirst.
  ///
  /// In en, this message translates to:
  /// **'Checking your computer first. Try again in a moment.'**
  String get hostCheckingFirst;

  /// No description provided for @hostConnectFirst.
  ///
  /// In en, this message translates to:
  /// **'Connect to your computer first.'**
  String get hostConnectFirst;

  /// No description provided for @hostNotConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Your computer did not confirm this. Check it before trying again.'**
  String get hostNotConfirmed;

  /// No description provided for @hostOpenedOnMac.
  ///
  /// In en, this message translates to:
  /// **'Opened in DJL on your computer.'**
  String get hostOpenedOnMac;

  /// No description provided for @hostReconnectFirst.
  ///
  /// In en, this message translates to:
  /// **'Reconnect to your computer first.'**
  String get hostReconnectFirst;

  /// No description provided for @hostReachFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not reach DJL on your computer. Check that it is open, then try again.'**
  String get hostReachFailed;

  /// No description provided for @hostWaking.
  ///
  /// In en, this message translates to:
  /// **'Your computer\'s screen is waking up.'**
  String get hostWaking;

  /// No description provided for @hostPrefReadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not read the saved preference. Retry.'**
  String get hostPrefReadFailed;

  /// No description provided for @hostPrefSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not save this preference. Your previous choice is unchanged. Try again.'**
  String get hostPrefSaveFailed;

  /// No description provided for @hostPrefUnconfirmed.
  ///
  /// In en, this message translates to:
  /// **'Saved on this phone, but your computer has not confirmed it yet.'**
  String get hostPrefUnconfirmed;

  /// No description provided for @pushTitle.
  ///
  /// In en, this message translates to:
  /// **'Push notifications'**
  String get pushTitle;

  /// No description provided for @pushUnsupported.
  ///
  /// In en, this message translates to:
  /// **'This phone can\'t get push notifications from DJL yet. Open DJL to see when an agent is done.'**
  String get pushUnsupported;

  /// No description provided for @pushDenied.
  ///
  /// In en, this message translates to:
  /// **'Notifications are off for DJL in your phone\'s Settings.'**
  String get pushDenied;

  /// No description provided for @pushReady.
  ///
  /// In en, this message translates to:
  /// **'Get a notification when an agent finishes or needs your answer.'**
  String get pushReady;

  /// No description provided for @pushSimulator.
  ///
  /// In en, this message translates to:
  /// **'This simulator can\'t receive push notifications.'**
  String get pushSimulator;

  /// No description provided for @pushUnavailableVersion.
  ///
  /// In en, this message translates to:
  /// **'Push notifications aren\'t available in this version.'**
  String get pushUnavailableVersion;

  /// No description provided for @pushFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t turn on notifications. Try again when you\'re online.'**
  String get pushFailed;

  /// No description provided for @pushUnavailableNow.
  ///
  /// In en, this message translates to:
  /// **'Push notifications aren\'t available right now.'**
  String get pushUnavailableNow;

  /// No description provided for @pushReadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not read notification preference. Retry.'**
  String get pushReadFailed;

  /// No description provided for @pushUpdateFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not update notification preference. Retry.'**
  String get pushUpdateFailed;

  /// No description provided for @whatsNewTitle.
  ///
  /// In en, this message translates to:
  /// **'What\'s New'**
  String get whatsNewTitle;

  /// No description provided for @whatsNewIntro.
  ///
  /// In en, this message translates to:
  /// **'Here\'s what\'s new in DJL.'**
  String get whatsNewIntro;

  /// No description provided for @whatsNewOnce.
  ///
  /// In en, this message translates to:
  /// **'We\'ll only show this once for each app version.'**
  String get whatsNewOnce;

  /// No description provided for @whatsNewGotIt.
  ///
  /// In en, this message translates to:
  /// **'Got It'**
  String get whatsNewGotIt;

  /// No description provided for @whatsNewDismiss.
  ///
  /// In en, this message translates to:
  /// **'Dismiss release notes'**
  String get whatsNewDismiss;

  /// No description provided for @whatsNew100Design.
  ///
  /// In en, this message translates to:
  /// **'A calmer black and white design.'**
  String get whatsNew100Design;

  /// No description provided for @whatsNew100Groups.
  ///
  /// In en, this message translates to:
  /// **'Group chats: talk to several agents at once and watch them reply live.'**
  String get whatsNew100Groups;

  /// No description provided for @whatsNew100Files.
  ///
  /// In en, this message translates to:
  /// **'Send files and photos in a group chat.'**
  String get whatsNew100Files;

  /// No description provided for @whatsNew100Mac.
  ///
  /// In en, this message translates to:
  /// **'Chats go straight to DJL on your computer.'**
  String get whatsNew100Mac;

  /// No description provided for @accountSomethingWrong.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong'**
  String get accountSomethingWrong;

  /// DELETE is the literal word the person must type; keep it in English.
  ///
  /// In en, this message translates to:
  /// **'Type DELETE to confirm.'**
  String get accountTypeDeleteToConfirm;

  /// No description provided for @accountOk.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get accountOk;

  /// No description provided for @accountDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get accountDone;

  /// No description provided for @accountEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get accountEmail;

  /// No description provided for @accountPlan.
  ///
  /// In en, this message translates to:
  /// **'Plan'**
  String get accountPlan;

  /// No description provided for @accountCredits.
  ///
  /// In en, this message translates to:
  /// **'Credits'**
  String get accountCredits;

  /// No description provided for @accountUsageFooter.
  ///
  /// In en, this message translates to:
  /// **'A banked reset starts both limits over and restarts your week. Banks expire 90 days after they\'re granted.'**
  String get accountUsageFooter;

  /// No description provided for @accountFiveHourLimit.
  ///
  /// In en, this message translates to:
  /// **'5-hour limit'**
  String get accountFiveHourLimit;

  /// No description provided for @accountWeeklyLimit.
  ///
  /// In en, this message translates to:
  /// **'Weekly limit'**
  String get accountWeeklyLimit;

  /// No description provided for @accountBankedResets.
  ///
  /// In en, this message translates to:
  /// **'Banked resets'**
  String get accountBankedResets;

  /// No description provided for @accountNextExpires.
  ///
  /// In en, this message translates to:
  /// **'Next expires {date}, {year}'**
  String accountNextExpires(String date, String year);

  /// No description provided for @accountNone.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get accountNone;

  /// No description provided for @accountUseOne.
  ///
  /// In en, this message translates to:
  /// **'Use 1 of {count}'**
  String accountUseOne(int count);

  /// No description provided for @accountDeleteFooter.
  ///
  /// In en, this message translates to:
  /// **'Deleting your account removes your chats, files, and credits. You have 30 days to change your mind by contacting support.'**
  String get accountDeleteFooter;

  /// No description provided for @accountSignOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get accountSignOut;

  /// No description provided for @accountDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get accountDelete;

  /// No description provided for @accountUsedPercent.
  ///
  /// In en, this message translates to:
  /// **'{percent}% used'**
  String accountUsedPercent(int percent);

  /// No description provided for @accountResetsNow.
  ///
  /// In en, this message translates to:
  /// **'Resets now'**
  String get accountResetsNow;

  /// No description provided for @accountResetsTomorrow.
  ///
  /// In en, this message translates to:
  /// **'Resets tomorrow'**
  String get accountResetsTomorrow;

  /// No description provided for @accountResetsYesterday.
  ///
  /// In en, this message translates to:
  /// **'Resets yesterday'**
  String get accountResetsYesterday;

  /// No description provided for @accountResetsNextWeek.
  ///
  /// In en, this message translates to:
  /// **'Resets next week'**
  String get accountResetsNextWeek;

  /// No description provided for @accountResetsLastWeek.
  ///
  /// In en, this message translates to:
  /// **'Resets last week'**
  String get accountResetsLastWeek;

  /// No description provided for @accountResetsIn.
  ///
  /// In en, this message translates to:
  /// **'Resets in {quantity}'**
  String accountResetsIn(String quantity);

  /// No description provided for @accountResetsAgo.
  ///
  /// In en, this message translates to:
  /// **'Resets {quantity} ago'**
  String accountResetsAgo(String quantity);

  /// No description provided for @accountSeconds.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 second} other{{count} seconds}}'**
  String accountSeconds(int count);

  /// No description provided for @accountMinutes.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 minute} other{{count} minutes}}'**
  String accountMinutes(int count);

  /// No description provided for @accountHours.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 hour} other{{count} hours}}'**
  String accountHours(int count);

  /// No description provided for @accountDays.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 day} other{{count} days}}'**
  String accountDays(int count);

  /// No description provided for @accountWeeks.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 week} other{{count} weeks}}'**
  String accountWeeks(int count);

  /// No description provided for @accountDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete your account?'**
  String get accountDeleteTitle;

  /// No description provided for @accountDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'This can\'t be undone after 30 days. Type DELETE to confirm.'**
  String get accountDeleteBody;

  /// No description provided for @accountTypeDelete.
  ///
  /// In en, this message translates to:
  /// **'Type DELETE'**
  String get accountTypeDelete;

  /// No description provided for @accountSignOutTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign out of DJL Cloud?'**
  String get accountSignOutTitle;

  /// No description provided for @notificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notificationsTitle;

  /// No description provided for @notificationsMarkAllRead.
  ///
  /// In en, this message translates to:
  /// **'Mark all read'**
  String get notificationsMarkAllRead;

  /// No description provided for @notificationsCaughtUp.
  ///
  /// In en, this message translates to:
  /// **'You’re all caught up'**
  String get notificationsCaughtUp;

  /// No description provided for @notificationsEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Completed tasks will appear here.'**
  String get notificationsEmptyHint;

  /// No description provided for @notificationsTaskComplete.
  ///
  /// In en, this message translates to:
  /// **'Task complete'**
  String get notificationsTaskComplete;

  /// No description provided for @notificationsLoadMore.
  ///
  /// In en, this message translates to:
  /// **'Load more'**
  String get notificationsLoadMore;

  /// No description provided for @notificationsStatus.
  ///
  /// In en, this message translates to:
  /// **'{status, select, succeeded{succeeded} failed{failed} other{{status}}}'**
  String notificationsStatus(String status);

  /// No description provided for @notificationsTaskStopped.
  ///
  /// In en, this message translates to:
  /// **'Task stopped'**
  String get notificationsTaskStopped;

  /// No description provided for @notificationsTaskFinished.
  ///
  /// In en, this message translates to:
  /// **'Task finished'**
  String get notificationsTaskFinished;

  /// No description provided for @notificationsOpenResult.
  ///
  /// In en, this message translates to:
  /// **'Open DJL to see the result'**
  String get notificationsOpenResult;

  /// No description provided for @notificationsDismiss.
  ///
  /// In en, this message translates to:
  /// **'Dismiss notification'**
  String get notificationsDismiss;

  /// No description provided for @reportOffensive.
  ///
  /// In en, this message translates to:
  /// **'Offensive or hateful'**
  String get reportOffensive;

  /// No description provided for @reportHarmful.
  ///
  /// In en, this message translates to:
  /// **'Harmful or dangerous'**
  String get reportHarmful;

  /// No description provided for @reportWrong.
  ///
  /// In en, this message translates to:
  /// **'Wrong or misleading'**
  String get reportWrong;

  /// No description provided for @reportOther.
  ///
  /// In en, this message translates to:
  /// **'Something else'**
  String get reportOther;

  /// No description provided for @reportThanks.
  ///
  /// In en, this message translates to:
  /// **'Thanks. We\'ll review this answer.'**
  String get reportThanks;

  /// No description provided for @reportTitle.
  ///
  /// In en, this message translates to:
  /// **'Report this answer'**
  String get reportTitle;

  /// No description provided for @reportRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many reports right now. Try again later.'**
  String get reportRateLimited;

  /// No description provided for @reportFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t send the report. Try again.'**
  String get reportFailed;

  /// No description provided for @reportIntro.
  ///
  /// In en, this message translates to:
  /// **'DJL reviews reports to keep answers safe. What is wrong with it?'**
  String get reportIntro;

  /// No description provided for @reportDetailsHint.
  ///
  /// In en, this message translates to:
  /// **'Add details (optional)'**
  String get reportDetailsHint;

  /// No description provided for @reportSending.
  ///
  /// In en, this message translates to:
  /// **'Sending…'**
  String get reportSending;

  /// No description provided for @reportSend.
  ///
  /// In en, this message translates to:
  /// **'Send report'**
  String get reportSend;

  /// No description provided for @attachmentsNoApp.
  ///
  /// In en, this message translates to:
  /// **'No app here opens this file. Pick one to send it to.'**
  String get attachmentsNoApp;

  /// No description provided for @attachmentsOpenFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t open this file'**
  String get attachmentsOpenFailed;

  /// No description provided for @attachmentsCheckMac.
  ///
  /// In en, this message translates to:
  /// **'Check that your computer is connected, then try again.'**
  String get attachmentsCheckMac;

  /// No description provided for @attachmentsImageUnshowable.
  ///
  /// In en, this message translates to:
  /// **'This image can\'t be shown here'**
  String get attachmentsImageUnshowable;

  /// No description provided for @attachmentsOpenElsewhere.
  ///
  /// In en, this message translates to:
  /// **'Open in another app'**
  String get attachmentsOpenElsewhere;

  /// No description provided for @attachmentsOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get attachmentsOpen;

  /// No description provided for @attachmentsShare.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get attachmentsShare;

  /// No description provided for @imagesSquare.
  ///
  /// In en, this message translates to:
  /// **'Square'**
  String get imagesSquare;

  /// No description provided for @imagesLandscape.
  ///
  /// In en, this message translates to:
  /// **'Landscape'**
  String get imagesLandscape;

  /// No description provided for @imagesPortrait.
  ///
  /// In en, this message translates to:
  /// **'Portrait'**
  String get imagesPortrait;

  /// No description provided for @imagesOnePerRequest.
  ///
  /// In en, this message translates to:
  /// **'One image per request. You can leave the chat while DJL works.'**
  String get imagesOnePerRequest;

  /// No description provided for @imagesCreate.
  ///
  /// In en, this message translates to:
  /// **'Create image'**
  String get imagesCreate;

  /// No description provided for @imagesMakeYours.
  ///
  /// In en, this message translates to:
  /// **'Make something yours.'**
  String get imagesMakeYours;

  /// No description provided for @imagesDescribe.
  ///
  /// In en, this message translates to:
  /// **'Describe the subject, style, and details you have in mind.'**
  String get imagesDescribe;

  /// No description provided for @imagesPromptHint.
  ///
  /// In en, this message translates to:
  /// **'A quiet studio in morning light…'**
  String get imagesPromptHint;

  /// No description provided for @imagesShape.
  ///
  /// In en, this message translates to:
  /// **'Shape'**
  String get imagesShape;

  /// No description provided for @imagesNotConfigured.
  ///
  /// In en, this message translates to:
  /// **'Image generation isn\'t configured on this server yet. Your saved images are still available.'**
  String get imagesNotConfigured;

  /// No description provided for @imagesStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting…'**
  String get imagesStarting;

  /// No description provided for @imagesOpenImage.
  ///
  /// In en, this message translates to:
  /// **'Open image'**
  String get imagesOpenImage;

  /// No description provided for @imagesGenerated.
  ///
  /// In en, this message translates to:
  /// **'Generated image'**
  String get imagesGenerated;

  /// No description provided for @imagesOpenChat.
  ///
  /// In en, this message translates to:
  /// **'Open chat'**
  String get imagesOpenChat;

  /// No description provided for @imagesActions.
  ///
  /// In en, this message translates to:
  /// **'Image actions'**
  String get imagesActions;

  /// No description provided for @imagesEditInChat.
  ///
  /// In en, this message translates to:
  /// **'Edit in chat'**
  String get imagesEditInChat;

  /// No description provided for @imagesTitle.
  ///
  /// In en, this message translates to:
  /// **'Images'**
  String get imagesTitle;

  /// No description provided for @imagesYourImages.
  ///
  /// In en, this message translates to:
  /// **'Your images'**
  String get imagesYourImages;

  /// No description provided for @imagesEmpty.
  ///
  /// In en, this message translates to:
  /// **'Create an image and find it here, ready to save or share.'**
  String get imagesEmpty;

  /// No description provided for @imagesEmptyNotConfigured.
  ///
  /// In en, this message translates to:
  /// **'Image creation is not configured yet. Saved images will appear here.'**
  String get imagesEmptyNotConfigured;

  /// No description provided for @imagesLoadMore.
  ///
  /// In en, this message translates to:
  /// **'Load more'**
  String get imagesLoadMore;

  /// No description provided for @imagesYourImage.
  ///
  /// In en, this message translates to:
  /// **'Your image'**
  String get imagesYourImage;

  /// No description provided for @imagesShare.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get imagesShare;

  /// No description provided for @imagesSaveToPhotos.
  ///
  /// In en, this message translates to:
  /// **'Save to Photos'**
  String get imagesSaveToPhotos;

  /// No description provided for @imagesSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved to Photos.'**
  String get imagesSaved;

  /// No description provided for @authSocialNotConfigured.
  ///
  /// In en, this message translates to:
  /// **'Sign-in is not configured for this app. Continue with email.'**
  String get authSocialNotConfigured;

  /// No description provided for @authSocialOpenFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open sign-in. Try again.'**
  String get authSocialOpenFailed;

  /// No description provided for @authSignInOptionsFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load sign-in options.'**
  String get authSignInOptionsFailed;

  /// No description provided for @authCloudSignInFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not sign in to DJL Cloud. Try again.'**
  String get authCloudSignInFailed;

  /// No description provided for @authSecureStorageFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open secure storage. Unlock your device and try again.'**
  String get authSecureStorageFailed;

  /// No description provided for @authCheckEmailForCode.
  ///
  /// In en, this message translates to:
  /// **'Check your email for a verification code.'**
  String get authCheckEmailForCode;

  /// No description provided for @authRequestSent.
  ///
  /// In en, this message translates to:
  /// **'Request sent. Check your email.'**
  String get authRequestSent;

  /// No description provided for @authCloudDataNotCleared.
  ///
  /// In en, this message translates to:
  /// **'Some saved Cloud data could not be cleared.'**
  String get authCloudDataNotCleared;

  /// No description provided for @authLinkOpenFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open this link. Try again.'**
  String get authLinkOpenFailed;

  /// No description provided for @authWelcomeTitle.
  ///
  /// In en, this message translates to:
  /// **'Welcome to DJL'**
  String get authWelcomeTitle;

  /// No description provided for @authWelcomeSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Your ideas, conversations, and computer.\nTogether in DJL.'**
  String get authWelcomeSubtitle;

  /// No description provided for @authRetrySignInOptions.
  ///
  /// In en, this message translates to:
  /// **'Retry sign-in options'**
  String get authRetrySignInOptions;

  /// No description provided for @authLoadingSignInOptions.
  ///
  /// In en, this message translates to:
  /// **'Loading sign-in options'**
  String get authLoadingSignInOptions;

  /// No description provided for @authContinueWithApple.
  ///
  /// In en, this message translates to:
  /// **'Continue with Apple'**
  String get authContinueWithApple;

  /// No description provided for @authContinueWithGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get authContinueWithGoogle;

  /// No description provided for @authContinueWithEmail.
  ///
  /// In en, this message translates to:
  /// **'Continue with email'**
  String get authContinueWithEmail;

  /// No description provided for @authPairWithMac.
  ///
  /// In en, this message translates to:
  /// **'Pair with a computer'**
  String get authPairWithMac;

  /// No description provided for @authNoMacHint.
  ///
  /// In en, this message translates to:
  /// **'No computer? Sign in to chat with DJL Cloud.'**
  String get authNoMacHint;

  /// No description provided for @authTerms.
  ///
  /// In en, this message translates to:
  /// **'Terms'**
  String get authTerms;

  /// No description provided for @authPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy'**
  String get authPrivacy;

  /// No description provided for @authVerifyAndContinue.
  ///
  /// In en, this message translates to:
  /// **'Verify and continue'**
  String get authVerifyAndContinue;

  /// No description provided for @authSignIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get authSignIn;

  /// No description provided for @authEmailMeCode.
  ///
  /// In en, this message translates to:
  /// **'Email me a code'**
  String get authEmailMeCode;

  /// No description provided for @authCreateAccount.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get authCreateAccount;

  /// No description provided for @authSignInIncomplete.
  ///
  /// In en, this message translates to:
  /// **'Could not complete sign-in. Try again.'**
  String get authSignInIncomplete;

  /// No description provided for @authPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get authPassword;

  /// No description provided for @authEmailCode.
  ///
  /// In en, this message translates to:
  /// **'Email code'**
  String get authEmailCode;

  /// No description provided for @authName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get authName;

  /// No description provided for @authEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get authEmail;

  /// No description provided for @authSixDigitCode.
  ///
  /// In en, this message translates to:
  /// **'6-digit code'**
  String get authSixDigitCode;

  /// No description provided for @authCodeSent.
  ///
  /// In en, this message translates to:
  /// **'We sent a code to {email}. It expires in 10 minutes.'**
  String authCodeSent(String email);

  /// No description provided for @authCreateAccountHint.
  ///
  /// In en, this message translates to:
  /// **'Use at least 10 characters. We\'ll email you a code to confirm your address.'**
  String get authCreateAccountHint;

  /// No description provided for @authResendCode.
  ///
  /// In en, this message translates to:
  /// **'Resend code'**
  String get authResendCode;

  /// No description provided for @authResendIn.
  ///
  /// In en, this message translates to:
  /// **'Resend in {seconds}s'**
  String authResendIn(int seconds);

  /// No description provided for @authUseAnotherEmail.
  ///
  /// In en, this message translates to:
  /// **'Use another email'**
  String get authUseAnotherEmail;

  /// No description provided for @authForgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get authForgotPassword;

  /// No description provided for @authResetPassword.
  ///
  /// In en, this message translates to:
  /// **'Reset password'**
  String get authResetPassword;

  /// No description provided for @authPasswordUpdated.
  ///
  /// In en, this message translates to:
  /// **'Password updated'**
  String get authPasswordUpdated;

  /// No description provided for @authSignInWithNewPassword.
  ///
  /// In en, this message translates to:
  /// **'Sign in with your new password.'**
  String get authSignInWithNewPassword;

  /// No description provided for @authBackToSignIn.
  ///
  /// In en, this message translates to:
  /// **'Back to sign in'**
  String get authBackToSignIn;

  /// No description provided for @authNewPassword.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get authNewPassword;

  /// No description provided for @authRecoveryHint.
  ///
  /// In en, this message translates to:
  /// **'We\'ll send a recovery code if an account exists for this email.'**
  String get authRecoveryHint;

  /// No description provided for @authRecoveryCodeHint.
  ///
  /// In en, this message translates to:
  /// **'Enter your recovery code and a password with 10–256 characters.'**
  String get authRecoveryCodeHint;

  /// No description provided for @authSendRecoveryCode.
  ///
  /// In en, this message translates to:
  /// **'Send recovery code'**
  String get authSendRecoveryCode;

  /// No description provided for @chatUiWorktreeHandoffFailed.
  ///
  /// In en, this message translates to:
  /// **'Worktree Handoff Failed'**
  String get chatUiWorktreeHandoffFailed;

  /// No description provided for @chatUiOk.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get chatUiOk;

  /// No description provided for @chatUiSelectFolder.
  ///
  /// In en, this message translates to:
  /// **'Select folder'**
  String get chatUiSelectFolder;

  /// No description provided for @chatUiBrowseFolders.
  ///
  /// In en, this message translates to:
  /// **'Browse local folders…'**
  String get chatUiBrowseFolders;

  /// No description provided for @chatUiBranchOpenElsewhere.
  ///
  /// In en, this message translates to:
  /// **'Branch already open elsewhere'**
  String get chatUiBranchOpenElsewhere;

  /// No description provided for @chatUiBranchOpenElsewhereChat.
  ///
  /// In en, this message translates to:
  /// **'\'{branch}\' is already checked out in another worktree. Open that chat to continue there.'**
  String chatUiBranchOpenElsewhereChat(String branch);

  /// No description provided for @chatUiBranchOpenElsewhereSidebar.
  ///
  /// In en, this message translates to:
  /// **'\'{branch}\' is already checked out in another worktree. Open that chat from the sidebar to continue there.'**
  String chatUiBranchOpenElsewhereSidebar(String branch);

  /// No description provided for @chatUiOpenChat.
  ///
  /// In en, this message translates to:
  /// **'Open Chat'**
  String get chatUiOpenChat;

  /// No description provided for @chatUiWorktreeChatGone.
  ///
  /// In en, this message translates to:
  /// **'The worktree chat is no longer available. Open it from the sidebar.'**
  String get chatUiWorktreeChatGone;

  /// No description provided for @chatUiPhotoLibrary.
  ///
  /// In en, this message translates to:
  /// **'Photo library'**
  String get chatUiPhotoLibrary;

  /// No description provided for @chatUiTakePhoto.
  ///
  /// In en, this message translates to:
  /// **'Take a photo'**
  String get chatUiTakePhoto;

  /// No description provided for @chatUiPlanMode.
  ///
  /// In en, this message translates to:
  /// **'Plan mode'**
  String get chatUiPlanMode;

  /// No description provided for @chatUiFastMode.
  ///
  /// In en, this message translates to:
  /// **'Fast mode'**
  String get chatUiFastMode;

  /// No description provided for @chatUiImage.
  ///
  /// In en, this message translates to:
  /// **'Image'**
  String get chatUiImage;

  /// No description provided for @chatUiOpensThreadLocation.
  ///
  /// In en, this message translates to:
  /// **'Opens thread location'**
  String get chatUiOpensThreadLocation;

  /// No description provided for @chatUiDesktopChat.
  ///
  /// In en, this message translates to:
  /// **'Desktop chat'**
  String get chatUiDesktopChat;

  /// No description provided for @chatUiNewThread.
  ///
  /// In en, this message translates to:
  /// **'New thread'**
  String get chatUiNewThread;

  /// No description provided for @chatUiNewThreadHint.
  ///
  /// In en, this message translates to:
  /// **'Pick who works on it below. Each one uses your own login on your Mac.'**
  String get chatUiNewThreadHint;

  /// No description provided for @chatUiTryPrompt.
  ///
  /// In en, this message translates to:
  /// **'Try: {prompt}'**
  String chatUiTryPrompt(String prompt);

  /// No description provided for @chatUiAgentDock.
  ///
  /// In en, this message translates to:
  /// **'Agents'**
  String get chatUiAgentDock;

  /// No description provided for @chatUiAgentChooseModel.
  ///
  /// In en, this message translates to:
  /// **'{agent}, {model}. Choose a model'**
  String chatUiAgentChooseModel(String agent, String model);

  /// No description provided for @chatUiHandOffToDesktop.
  ///
  /// In en, this message translates to:
  /// **'Hand off to Desktop'**
  String get chatUiHandOffToDesktop;

  /// No description provided for @chatUiHandOffToLocal.
  ///
  /// In en, this message translates to:
  /// **'Hand off to Local'**
  String get chatUiHandOffToLocal;

  /// No description provided for @chatUiHandOffToWorktree.
  ///
  /// In en, this message translates to:
  /// **'Hand off to Worktree'**
  String get chatUiHandOffToWorktree;

  /// No description provided for @chatUiGoal.
  ///
  /// In en, this message translates to:
  /// **'Goal'**
  String get chatUiGoal;

  /// No description provided for @chatUiForkChat.
  ///
  /// In en, this message translates to:
  /// **'Fork this chat'**
  String get chatUiForkChat;

  /// No description provided for @chatUiForkIntoFolder.
  ///
  /// In en, this message translates to:
  /// **'Fork into another folder'**
  String get chatUiForkIntoFolder;

  /// No description provided for @chatUiForkIntoWorktree.
  ///
  /// In en, this message translates to:
  /// **'Fork into new worktree'**
  String get chatUiForkIntoWorktree;

  /// No description provided for @chatUiWorkspaceFiles.
  ///
  /// In en, this message translates to:
  /// **'Workspace files'**
  String get chatUiWorkspaceFiles;

  /// No description provided for @chatUiTurnChanges.
  ///
  /// In en, this message translates to:
  /// **'Turn changes and restore'**
  String get chatUiTurnChanges;

  /// No description provided for @chatUiRefreshFromDesktop.
  ///
  /// In en, this message translates to:
  /// **'Refresh from desktop'**
  String get chatUiRefreshFromDesktop;

  /// No description provided for @chatUiDesktopDisconnected.
  ///
  /// In en, this message translates to:
  /// **'Desktop disconnected. Your message has not been resent.'**
  String get chatUiDesktopDisconnected;

  /// No description provided for @chatUiLinkedPositionUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Linked position is not available in the loaded history.'**
  String get chatUiLinkedPositionUnavailable;

  /// No description provided for @chatUiReviewResponseChanges.
  ///
  /// In en, this message translates to:
  /// **'Review exact response changes'**
  String get chatUiReviewResponseChanges;

  /// No description provided for @chatUiResponseUndone.
  ///
  /// In en, this message translates to:
  /// **'Response undone'**
  String get chatUiResponseUndone;

  /// No description provided for @chatUiUndoResponse.
  ///
  /// In en, this message translates to:
  /// **'Undo this response'**
  String get chatUiUndoResponse;

  /// No description provided for @chatUiApprovalRequired.
  ///
  /// In en, this message translates to:
  /// **'Approval required'**
  String get chatUiApprovalRequired;

  /// No description provided for @chatUiApprovalSent.
  ///
  /// In en, this message translates to:
  /// **'Response sent. Waiting for the desktop.'**
  String get chatUiApprovalSent;

  /// No description provided for @chatUiDecline.
  ///
  /// In en, this message translates to:
  /// **'Decline'**
  String get chatUiDecline;

  /// No description provided for @chatUiApproveOnce.
  ///
  /// In en, this message translates to:
  /// **'Approve once'**
  String get chatUiApproveOnce;

  /// No description provided for @chatUiBranch.
  ///
  /// In en, this message translates to:
  /// **'Branch'**
  String get chatUiBranch;

  /// No description provided for @chatUiPreparingWorktree.
  ///
  /// In en, this message translates to:
  /// **'Preparing worktree...'**
  String get chatUiPreparingWorktree;

  /// No description provided for @chatUiNewWorktree.
  ///
  /// In en, this message translates to:
  /// **'New worktree'**
  String get chatUiNewWorktree;

  /// No description provided for @chatUiGoalChip.
  ///
  /// In en, this message translates to:
  /// **'Goal {status} · {elapsed}'**
  String chatUiGoalChip(String status, String elapsed);

  /// No description provided for @chatUiReturnToParent.
  ///
  /// In en, this message translates to:
  /// **'Return to parent chat'**
  String get chatUiReturnToParent;

  /// No description provided for @chatUiReturnTo.
  ///
  /// In en, this message translates to:
  /// **'Return to {title}'**
  String chatUiReturnTo(String title);

  /// No description provided for @chatUiAskDjl.
  ///
  /// In en, this message translates to:
  /// **'Ask DJL'**
  String get chatUiAskDjl;

  /// No description provided for @chatUiFollowUp.
  ///
  /// In en, this message translates to:
  /// **'Follow up'**
  String get chatUiFollowUp;

  /// No description provided for @workspaceRestoreFailed.
  ///
  /// In en, this message translates to:
  /// **'The desktop did not confirm the restore. Refresh before retrying.'**
  String get workspaceRestoreFailed;

  /// No description provided for @workspaceRestoredFiles.
  ///
  /// In en, this message translates to:
  /// **'Restored {count} files.'**
  String workspaceRestoredFiles(int count);

  /// No description provided for @workspaceBackupSaved.
  ///
  /// In en, this message translates to:
  /// **' A backup checkpoint was saved on your computer.'**
  String get workspaceBackupSaved;

  /// No description provided for @workspaceNoLocalFolders.
  ///
  /// In en, this message translates to:
  /// **'No local folders are available from this device.'**
  String get workspaceNoLocalFolders;

  /// No description provided for @workspaceUndoReviewChanged.
  ///
  /// In en, this message translates to:
  /// **'The response or connection changed. Reopen this review.'**
  String get workspaceUndoReviewChanged;

  /// No description provided for @workspaceUndoPreviewFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not preview the exact patch. Refresh the review before trying again.'**
  String get workspaceUndoPreviewFailed;

  /// No description provided for @workspaceUndoRepositoryChanged.
  ///
  /// In en, this message translates to:
  /// **'The response or repository changed. Reopen this review.'**
  String get workspaceUndoRepositoryChanged;

  /// No description provided for @workspaceUndoResultUnknownChanged.
  ///
  /// In en, this message translates to:
  /// **'The connection or response changed. The undo result is unknown; refresh and review it.'**
  String get workspaceUndoResultUnknownChanged;

  /// No description provided for @workspaceUndoRefused.
  ///
  /// In en, this message translates to:
  /// **'The desktop did not undo the response. Review the current conflicts and staged files.'**
  String get workspaceUndoRefused;

  /// No description provided for @workspaceUndoResultUnknown.
  ///
  /// In en, this message translates to:
  /// **'The undo result is unknown. Refresh and review the exact patch before another attempt.'**
  String get workspaceUndoResultUnknown;

  /// No description provided for @workspaceUndoSaveAfterSuccessFailed.
  ///
  /// In en, this message translates to:
  /// **'Undo succeeded, but saving or refreshing its local result failed. Reconnect to verify the files.'**
  String get workspaceUndoSaveAfterSuccessFailed;

  /// No description provided for @workspaceUndoSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not save the undo result. Reconnect and review the current files.'**
  String get workspaceUndoSaveFailed;

  /// No description provided for @workspaceUndoTitle.
  ///
  /// In en, this message translates to:
  /// **'Undo this response'**
  String get workspaceUndoTitle;

  /// No description provided for @workspaceUndoWorkspace.
  ///
  /// In en, this message translates to:
  /// **'Workspace: {path}'**
  String workspaceUndoWorkspace(String path);

  /// No description provided for @workspaceUndoIntro.
  ///
  /// In en, this message translates to:
  /// **'Review the exact changes from this response. Later edits stay in place where the reverse patch can apply. The desktop checks conflicts again when you confirm.'**
  String get workspaceUndoIntro;

  /// No description provided for @workspaceUndoOverlap.
  ///
  /// In en, this message translates to:
  /// **'Other responses touch these files. Review carefully: undo may overlap changes in this or another chat.'**
  String get workspaceUndoOverlap;

  /// No description provided for @workspaceUndoUncertain.
  ///
  /// In en, this message translates to:
  /// **'A previous undo result is unknown. Refresh this review and inspect the current files before confirming another attempt.'**
  String get workspaceUndoUncertain;

  /// No description provided for @workspaceUndoStale.
  ///
  /// In en, this message translates to:
  /// **'This review is no longer current. Close it and reopen the response.'**
  String get workspaceUndoStale;

  /// No description provided for @workspaceUndoDone.
  ///
  /// In en, this message translates to:
  /// **'This response was undone.'**
  String get workspaceUndoDone;

  /// No description provided for @workspaceUndoStagedBlock.
  ///
  /// In en, this message translates to:
  /// **'Staged files block undo: {files}'**
  String workspaceUndoStagedBlock(String files);

  /// No description provided for @workspaceUndoConflict.
  ///
  /// In en, this message translates to:
  /// **'Conflict: {conflict}'**
  String workspaceUndoConflict(String conflict);

  /// No description provided for @workspaceUndoCannotReverse.
  ///
  /// In en, this message translates to:
  /// **'The desktop cannot safely reverse this patch.'**
  String get workspaceUndoCannotReverse;

  /// No description provided for @workspaceClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get workspaceClose;

  /// No description provided for @workspaceRefreshReview.
  ///
  /// In en, this message translates to:
  /// **'Refresh review'**
  String get workspaceRefreshReview;

  /// No description provided for @workspaceUndoResponse.
  ///
  /// In en, this message translates to:
  /// **'Undo response'**
  String get workspaceUndoResponse;

  /// No description provided for @workspaceConflictFallback.
  ///
  /// In en, this message translates to:
  /// **'Conflict'**
  String get workspaceConflictFallback;

  /// No description provided for @workspaceAlreadyUndone.
  ///
  /// In en, this message translates to:
  /// **'This response was already undone.'**
  String get workspaceAlreadyUndone;

  /// No description provided for @workspaceStillRunning.
  ///
  /// In en, this message translates to:
  /// **'This response is still running.'**
  String get workspaceStillRunning;

  /// No description provided for @workspaceNoDesktopWorkspace.
  ///
  /// In en, this message translates to:
  /// **'The response has no desktop workspace.'**
  String get workspaceNoDesktopWorkspace;

  /// No description provided for @workspaceNoPatchCaptured.
  ///
  /// In en, this message translates to:
  /// **'No supported exact response patch was captured.'**
  String get workspaceNoPatchCaptured;

  /// No description provided for @workspaceRestoreTitle.
  ///
  /// In en, this message translates to:
  /// **'Restore workspace before this turn?'**
  String get workspaceRestoreTitle;

  /// No description provided for @workspaceRestoreBody.
  ///
  /// In en, this message translates to:
  /// **'This replaces current workspace files and removes untracked files. Review the affected files before restoring. The computer saves a backup checkpoint first.'**
  String get workspaceRestoreBody;

  /// No description provided for @workspaceNoAffectedFiles.
  ///
  /// In en, this message translates to:
  /// **'No affected files reported.'**
  String get workspaceNoAffectedFiles;

  /// No description provided for @workspaceStagedFiles.
  ///
  /// In en, this message translates to:
  /// **'Staged files'**
  String get workspaceStagedFiles;

  /// No description provided for @workspaceUntrackedFiles.
  ///
  /// In en, this message translates to:
  /// **'Untracked files'**
  String get workspaceUntrackedFiles;

  /// No description provided for @workspaceRestoreFiles.
  ///
  /// In en, this message translates to:
  /// **'Restore files'**
  String get workspaceRestoreFiles;

  /// No description provided for @workspaceTurnChanges.
  ///
  /// In en, this message translates to:
  /// **'Turn changes'**
  String get workspaceTurnChanges;

  /// No description provided for @workspaceReloadTurnChanges.
  ///
  /// In en, this message translates to:
  /// **'Reload turn changes'**
  String get workspaceReloadTurnChanges;

  /// No description provided for @workspaceConversationTurn.
  ///
  /// In en, this message translates to:
  /// **'Conversation turn'**
  String get workspaceConversationTurn;

  /// No description provided for @workspaceTurnNumber.
  ///
  /// In en, this message translates to:
  /// **'Turn {number}'**
  String workspaceTurnNumber(int number);

  /// No description provided for @workspaceNoSavedChanges.
  ///
  /// In en, this message translates to:
  /// **'No saved changes for this turn.'**
  String get workspaceNoSavedChanges;

  /// No description provided for @workspaceNoCompletedTurns.
  ///
  /// In en, this message translates to:
  /// **'No completed turns yet.'**
  String get workspaceNoCompletedTurns;

  /// No description provided for @workspaceChooseTurn.
  ///
  /// In en, this message translates to:
  /// **'Choose a turn to view its saved workspace changes.'**
  String get workspaceChooseTurn;

  /// No description provided for @workspaceStopBeforeRestore.
  ///
  /// In en, this message translates to:
  /// **'Stop the running turn before restoring files.'**
  String get workspaceStopBeforeRestore;

  /// No description provided for @workspacePreviewRestore.
  ///
  /// In en, this message translates to:
  /// **'Preview restore before this turn'**
  String get workspacePreviewRestore;

  /// No description provided for @workspaceFileFallbackTitle.
  ///
  /// In en, this message translates to:
  /// **'Workspace file'**
  String get workspaceFileFallbackTitle;

  /// No description provided for @workspaceCopyFileContents.
  ///
  /// In en, this message translates to:
  /// **'Copy file contents'**
  String get workspaceCopyFileContents;

  /// No description provided for @workspaceFileContentsCopied.
  ///
  /// In en, this message translates to:
  /// **'File contents copied.'**
  String get workspaceFileContentsCopied;

  /// No description provided for @workspaceReloadFile.
  ///
  /// In en, this message translates to:
  /// **'Reload file'**
  String get workspaceReloadFile;

  /// No description provided for @workspaceFilePathOnMac.
  ///
  /// In en, this message translates to:
  /// **'File path on your computer'**
  String get workspaceFilePathOnMac;

  /// No description provided for @workspaceSegmentText.
  ///
  /// In en, this message translates to:
  /// **'Text'**
  String get workspaceSegmentText;

  /// No description provided for @workspaceSegmentImage.
  ///
  /// In en, this message translates to:
  /// **'Image'**
  String get workspaceSegmentImage;

  /// No description provided for @workspaceOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get workspaceOpen;

  /// No description provided for @workspaceSvgRenderFailed.
  ///
  /// In en, this message translates to:
  /// **'This SVG could not be rendered.'**
  String get workspaceSvgRenderFailed;

  /// No description provided for @workspaceImageRenderFailed.
  ///
  /// In en, this message translates to:
  /// **'This image format could not be rendered on this device.'**
  String get workspaceImageRenderFailed;

  /// No description provided for @workspaceOpenFileToPreview.
  ///
  /// In en, this message translates to:
  /// **'Open a workspace file to preview it.'**
  String get workspaceOpenFileToPreview;

  /// No description provided for @workspaceSavedToPhotos.
  ///
  /// In en, this message translates to:
  /// **'Saved to Photos.'**
  String get workspaceSavedToPhotos;

  /// No description provided for @workspaceImageTitle.
  ///
  /// In en, this message translates to:
  /// **'Image'**
  String get workspaceImageTitle;

  /// No description provided for @workspaceOk.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get workspaceOk;

  /// No description provided for @workspaceLoadingFile.
  ///
  /// In en, this message translates to:
  /// **'Loading file'**
  String get workspaceLoadingFile;

  /// No description provided for @workspaceUnableToLoadFile.
  ///
  /// In en, this message translates to:
  /// **'Unable to load file.'**
  String get workspaceUnableToLoadFile;

  /// No description provided for @workspaceRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get workspaceRetry;

  /// No description provided for @workspaceCloseFilePreview.
  ///
  /// In en, this message translates to:
  /// **'Close file preview'**
  String get workspaceCloseFilePreview;

  /// No description provided for @workspaceDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get workspaceDone;

  /// No description provided for @workspaceFindInFile.
  ///
  /// In en, this message translates to:
  /// **'Find in file'**
  String get workspaceFindInFile;

  /// No description provided for @workspaceLineCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 line} other{{count} lines}}'**
  String workspaceLineCount(int count);

  /// No description provided for @workspaceByteCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 byte} other{{count} bytes}}'**
  String workspaceByteCount(int count);

  /// No description provided for @workspaceCloseSvgPreview.
  ///
  /// In en, this message translates to:
  /// **'Close SVG preview'**
  String get workspaceCloseSvgPreview;

  /// No description provided for @workspaceReloadSvgPreview.
  ///
  /// In en, this message translates to:
  /// **'Reload SVG preview'**
  String get workspaceReloadSvgPreview;

  /// No description provided for @workspaceShare.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get workspaceShare;

  /// No description provided for @workspaceSaveToPhotos.
  ///
  /// In en, this message translates to:
  /// **'Save to Photos'**
  String get workspaceSaveToPhotos;

  /// No description provided for @workspaceUnableToDisplayImage.
  ///
  /// In en, this message translates to:
  /// **'Unable to display image.'**
  String get workspaceUnableToDisplayImage;

  /// No description provided for @workspaceFileContents.
  ///
  /// In en, this message translates to:
  /// **'File contents'**
  String get workspaceFileContents;

  /// No description provided for @workspaceSearching.
  ///
  /// In en, this message translates to:
  /// **'Searching…'**
  String get workspaceSearching;

  /// No description provided for @workspaceMatchPosition.
  ///
  /// In en, this message translates to:
  /// **'{index} of {total}'**
  String workspaceMatchPosition(int index, int total);

  /// No description provided for @workspacePreviousMatch.
  ///
  /// In en, this message translates to:
  /// **'Previous match'**
  String get workspacePreviousMatch;

  /// No description provided for @workspaceNextMatch.
  ///
  /// In en, this message translates to:
  /// **'Next match'**
  String get workspaceNextMatch;

  /// No description provided for @workspaceCloseFind.
  ///
  /// In en, this message translates to:
  /// **'Close find'**
  String get workspaceCloseFind;

  /// No description provided for @workspaceAddLocalFolder.
  ///
  /// In en, this message translates to:
  /// **'Add Local Folder'**
  String get workspaceAddLocalFolder;

  /// No description provided for @workspaceCreateFolderOnMac.
  ///
  /// In en, this message translates to:
  /// **'Create folder on computer'**
  String get workspaceCreateFolderOnMac;

  /// No description provided for @workspaceUse.
  ///
  /// In en, this message translates to:
  /// **'Use'**
  String get workspaceUse;

  /// No description provided for @workspaceParentFolder.
  ///
  /// In en, this message translates to:
  /// **'Parent Folder'**
  String get workspaceParentFolder;

  /// No description provided for @workspaceSearchingFolders.
  ///
  /// In en, this message translates to:
  /// **'Searching folders...'**
  String get workspaceSearchingFolders;

  /// No description provided for @workspaceLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading'**
  String get workspaceLoading;

  /// No description provided for @workspaceNoMatchingFolders.
  ///
  /// In en, this message translates to:
  /// **'No matching folders under this folder.'**
  String get workspaceNoMatchingFolders;

  /// No description provided for @workspaceNoChildFolders.
  ///
  /// In en, this message translates to:
  /// **'No child folders here.'**
  String get workspaceNoChildFolders;

  /// No description provided for @workspaceSearchFolders.
  ///
  /// In en, this message translates to:
  /// **'Search folders'**
  String get workspaceSearchFolders;

  /// No description provided for @workspaceClearFolderSearch.
  ///
  /// In en, this message translates to:
  /// **'Clear folder search'**
  String get workspaceClearFolderSearch;

  /// No description provided for @workspaceLocations.
  ///
  /// In en, this message translates to:
  /// **'Locations'**
  String get workspaceLocations;

  /// No description provided for @workspaceCurrentFolder.
  ///
  /// In en, this message translates to:
  /// **'Current Folder'**
  String get workspaceCurrentFolder;

  /// No description provided for @workspaceLoadingFolders.
  ///
  /// In en, this message translates to:
  /// **'Loading folders...'**
  String get workspaceLoadingFolders;

  /// No description provided for @workspaceNoFolderSelected.
  ///
  /// In en, this message translates to:
  /// **'No folder selected.'**
  String get workspaceNoFolderSelected;

  /// No description provided for @workspaceMatchingFolders.
  ///
  /// In en, this message translates to:
  /// **'Matching Folders'**
  String get workspaceMatchingFolders;

  /// No description provided for @workspaceFolders.
  ///
  /// In en, this message translates to:
  /// **'Folders'**
  String get workspaceFolders;

  /// No description provided for @workspaceNewFolder.
  ///
  /// In en, this message translates to:
  /// **'New Folder'**
  String get workspaceNewFolder;

  /// No description provided for @workspaceNewFolderBody.
  ///
  /// In en, this message translates to:
  /// **'Create this folder on your device and start a chat there.'**
  String get workspaceNewFolderBody;

  /// No description provided for @workspaceFolderName.
  ///
  /// In en, this message translates to:
  /// **'Folder name'**
  String get workspaceFolderName;

  /// No description provided for @workspaceCreate.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get workspaceCreate;

  /// No description provided for @workspaceDesktopChangedPicker.
  ///
  /// In en, this message translates to:
  /// **'Connected desktop changed. Reopen the project picker.'**
  String get workspaceDesktopChangedPicker;

  /// No description provided for @workspaceDesktopChanged.
  ///
  /// In en, this message translates to:
  /// **'Connected desktop changed. Reopen this workspace.'**
  String get workspaceDesktopChanged;

  /// No description provided for @workspaceChooseWorkspaceFirst.
  ///
  /// In en, this message translates to:
  /// **'Choose a workspace on your desktop first.'**
  String get workspaceChooseWorkspaceFirst;

  /// No description provided for @workspaceNoTextInPreview.
  ///
  /// In en, this message translates to:
  /// **'The file preview did not include text. Reload it from the workspace.'**
  String get workspaceNoTextInPreview;

  /// No description provided for @workspaceNoImageInPreview.
  ///
  /// In en, this message translates to:
  /// **'The image preview did not include image data. Reload it from the workspace.'**
  String get workspaceNoImageInPreview;

  /// No description provided for @workspaceRestorePreviewOtherWorkspace.
  ///
  /// In en, this message translates to:
  /// **'This restore preview belongs to another workspace. Preview it again.'**
  String get workspaceRestorePreviewOtherWorkspace;

  /// No description provided for @cloudChatNewChat.
  ///
  /// In en, this message translates to:
  /// **'New chat'**
  String get cloudChatNewChat;

  /// No description provided for @cloudChatLostConnection.
  ///
  /// In en, this message translates to:
  /// **'Lost connection. Tap Reconnect to resume this response.'**
  String get cloudChatLostConnection;

  /// No description provided for @cloudChatImageToEdit.
  ///
  /// In en, this message translates to:
  /// **'Image to edit'**
  String get cloudChatImageToEdit;

  /// No description provided for @cloudChatNoContent.
  ///
  /// In en, this message translates to:
  /// **'No response content.'**
  String get cloudChatNoContent;

  /// No description provided for @cloudChatThinking.
  ///
  /// In en, this message translates to:
  /// **'Thinking…'**
  String get cloudChatThinking;

  /// No description provided for @cloudChatResponseStopped.
  ///
  /// In en, this message translates to:
  /// **'Response stopped.'**
  String get cloudChatResponseStopped;

  /// No description provided for @cloudChatResponseFailed.
  ///
  /// In en, this message translates to:
  /// **'Response failed.'**
  String get cloudChatResponseFailed;

  /// No description provided for @cloudChatWaitingForUsageReset.
  ///
  /// In en, this message translates to:
  /// **'Waiting for usage reset.'**
  String get cloudChatWaitingForUsageReset;

  /// No description provided for @cloudChatModelChoiceLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load your saved model choice. Retry.'**
  String get cloudChatModelChoiceLoadFailed;

  /// No description provided for @cloudChatModelChoiceSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not save your model choice. Retry.'**
  String get cloudChatModelChoiceSaveFailed;

  /// No description provided for @cloudChatDraftSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not save your draft. Keep the text here and retry.'**
  String get cloudChatDraftSaveFailed;

  /// No description provided for @cloudChatDraftLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load your saved draft. Retry before editing.'**
  String get cloudChatDraftLoadFailed;

  /// No description provided for @cloudChatInterruptedImage.
  ///
  /// In en, this message translates to:
  /// **'An interrupted image request is saved securely. Retry to check its result.'**
  String get cloudChatInterruptedImage;

  /// No description provided for @cloudChatInterruptedMessage.
  ///
  /// In en, this message translates to:
  /// **'An interrupted message is saved securely. Retry to check its result.'**
  String get cloudChatInterruptedMessage;

  /// No description provided for @cloudChatModelCannotViewImages.
  ///
  /// In en, this message translates to:
  /// **'Choose a model that can view images before sending this attachment.'**
  String get cloudChatModelCannotViewImages;

  /// No description provided for @cloudChatImageGenerationUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Image generation is not configured for this service.'**
  String get cloudChatImageGenerationUnavailable;

  /// No description provided for @cloudChatUseBankedResetTitle.
  ///
  /// In en, this message translates to:
  /// **'Use a banked reset?'**
  String get cloudChatUseBankedResetTitle;

  /// No description provided for @cloudChatUseBankedResetBody.
  ///
  /// In en, this message translates to:
  /// **'Both your 5-hour and weekly limits start over now, and your week restarts today.'**
  String get cloudChatUseBankedResetBody;

  /// No description provided for @cloudChatUseReset.
  ///
  /// In en, this message translates to:
  /// **'Use reset'**
  String get cloudChatUseReset;

  /// No description provided for @cloudChatLimitFreesSoon.
  ///
  /// In en, this message translates to:
  /// **'Your limit frees up again soon.'**
  String get cloudChatLimitFreesSoon;

  /// No description provided for @cloudChatResetsNow.
  ///
  /// In en, this message translates to:
  /// **'It resets now.'**
  String get cloudChatResetsNow;

  /// No description provided for @cloudChatResetsTomorrow.
  ///
  /// In en, this message translates to:
  /// **'It resets tomorrow.'**
  String get cloudChatResetsTomorrow;

  /// No description provided for @cloudChatResetsInDays.
  ///
  /// In en, this message translates to:
  /// **'It resets in {days} days.'**
  String cloudChatResetsInDays(int days);

  /// No description provided for @cloudChatResetsOn.
  ///
  /// In en, this message translates to:
  /// **'It resets {date}.'**
  String cloudChatResetsOn(String date);

  /// No description provided for @cloudChatResetsInAMoment.
  ///
  /// In en, this message translates to:
  /// **'It resets in a moment.'**
  String get cloudChatResetsInAMoment;

  /// No description provided for @cloudChatResetsInMinutes.
  ///
  /// In en, this message translates to:
  /// **'{minutes, plural, =1{It resets in 1 minute.} other{It resets in {minutes} minutes.}}'**
  String cloudChatResetsInMinutes(int minutes);

  /// No description provided for @cloudChatResetsInHours.
  ///
  /// In en, this message translates to:
  /// **'{hours, plural, =1{It resets in 1 hour.} other{It resets in {hours} hours.}}'**
  String cloudChatResetsInHours(int hours);

  /// No description provided for @cloudChatUsageLimitReached.
  ///
  /// In en, this message translates to:
  /// **'You\'ve reached your usage limit'**
  String get cloudChatUsageLimitReached;

  /// No description provided for @cloudChatRetryUsage.
  ///
  /// In en, this message translates to:
  /// **'Retry usage'**
  String get cloudChatRetryUsage;

  /// No description provided for @cloudChatUseBankedReset.
  ///
  /// In en, this message translates to:
  /// **'Use a banked reset ({count} left)'**
  String cloudChatUseBankedReset(int count);

  /// No description provided for @cloudChatPickerFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open the picker. Please try again.'**
  String get cloudChatPickerFailed;

  /// No description provided for @cloudChatModel.
  ///
  /// In en, this message translates to:
  /// **'Model'**
  String get cloudChatModel;

  /// No description provided for @cloudChatShareLink.
  ///
  /// In en, this message translates to:
  /// **'Share link'**
  String get cloudChatShareLink;

  /// No description provided for @cloudChatTaskPrompt.
  ///
  /// In en, this message translates to:
  /// **'What should DJL work on?'**
  String get cloudChatTaskPrompt;

  /// No description provided for @cloudChatHowCanIHelp.
  ///
  /// In en, this message translates to:
  /// **'How can I help?'**
  String get cloudChatHowCanIHelp;

  /// No description provided for @cloudChatTaskHint.
  ///
  /// In en, this message translates to:
  /// **'Start a task and return to the result when it\'s ready.'**
  String get cloudChatTaskHint;

  /// No description provided for @cloudChatStepProgress.
  ///
  /// In en, this message translates to:
  /// **'Step {step} of {total}'**
  String cloudChatStepProgress(String step, String total);

  /// No description provided for @cloudChatRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get cloudChatRetry;

  /// No description provided for @cloudChatRetryDraft.
  ///
  /// In en, this message translates to:
  /// **'Retry draft'**
  String get cloudChatRetryDraft;

  /// No description provided for @cloudChatRetryModelChoice.
  ///
  /// In en, this message translates to:
  /// **'Retry model choice'**
  String get cloudChatRetryModelChoice;

  /// No description provided for @cloudChatMessageHint.
  ///
  /// In en, this message translates to:
  /// **'Message DJL'**
  String get cloudChatMessageHint;

  /// No description provided for @cloudChatAttachTooltip.
  ///
  /// In en, this message translates to:
  /// **'Attach file or image'**
  String get cloudChatAttachTooltip;

  /// No description provided for @cloudChatCreateImage.
  ///
  /// In en, this message translates to:
  /// **'Create image'**
  String get cloudChatCreateImage;

  /// No description provided for @cloudChatChooseFile.
  ///
  /// In en, this message translates to:
  /// **'Choose file'**
  String get cloudChatChooseFile;

  /// No description provided for @cloudChatPhotoLibrary.
  ///
  /// In en, this message translates to:
  /// **'Photo library'**
  String get cloudChatPhotoLibrary;

  /// No description provided for @cloudChatCamera.
  ///
  /// In en, this message translates to:
  /// **'Camera'**
  String get cloudChatCamera;

  /// No description provided for @cloudChatTaskMode.
  ///
  /// In en, this message translates to:
  /// **'Task mode'**
  String get cloudChatTaskMode;

  /// No description provided for @cloudChatTask.
  ///
  /// In en, this message translates to:
  /// **'Task'**
  String get cloudChatTask;

  /// No description provided for @cloudChatStopDictation.
  ///
  /// In en, this message translates to:
  /// **'Stop dictation'**
  String get cloudChatStopDictation;

  /// No description provided for @cloudChatStartDictation.
  ///
  /// In en, this message translates to:
  /// **'Start dictation'**
  String get cloudChatStartDictation;

  /// No description provided for @cloudChatStopResponse.
  ///
  /// In en, this message translates to:
  /// **'Stop response'**
  String get cloudChatStopResponse;

  /// No description provided for @cloudChatSendMessage.
  ///
  /// In en, this message translates to:
  /// **'Send message'**
  String get cloudChatSendMessage;

  /// No description provided for @cloudChatEditMessage.
  ///
  /// In en, this message translates to:
  /// **'Edit message'**
  String get cloudChatEditMessage;

  /// No description provided for @cloudChatSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get cloudChatSend;

  /// No description provided for @cloudChatDisableWordWrap.
  ///
  /// In en, this message translates to:
  /// **'Disable word wrap'**
  String get cloudChatDisableWordWrap;

  /// No description provided for @cloudChatEnableWordWrap.
  ///
  /// In en, this message translates to:
  /// **'Enable word wrap'**
  String get cloudChatEnableWordWrap;

  /// No description provided for @cloudChatCopied.
  ///
  /// In en, this message translates to:
  /// **'Copied'**
  String get cloudChatCopied;

  /// No description provided for @cloudChatCopyCode.
  ///
  /// In en, this message translates to:
  /// **'Copy code'**
  String get cloudChatCopyCode;

  /// No description provided for @cloudChatCodeLabel.
  ///
  /// In en, this message translates to:
  /// **'Code'**
  String get cloudChatCodeLabel;

  /// No description provided for @cloudChatEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get cloudChatEdit;

  /// No description provided for @cloudChatPreviousBranch.
  ///
  /// In en, this message translates to:
  /// **'Previous branch'**
  String get cloudChatPreviousBranch;

  /// No description provided for @cloudChatNextBranch.
  ///
  /// In en, this message translates to:
  /// **'Next branch'**
  String get cloudChatNextBranch;

  /// No description provided for @cloudChatCopyMessage.
  ///
  /// In en, this message translates to:
  /// **'Copy message'**
  String get cloudChatCopyMessage;

  /// No description provided for @cloudChatRegenerateReply.
  ///
  /// In en, this message translates to:
  /// **'Regenerate reply'**
  String get cloudChatRegenerateReply;

  /// No description provided for @cloudChatStopReading.
  ///
  /// In en, this message translates to:
  /// **'Stop reading'**
  String get cloudChatStopReading;

  /// No description provided for @cloudChatReadAloud.
  ///
  /// In en, this message translates to:
  /// **'Read aloud'**
  String get cloudChatReadAloud;

  /// No description provided for @cloudChatReportAnswer.
  ///
  /// In en, this message translates to:
  /// **'Report this answer'**
  String get cloudChatReportAnswer;

  /// No description provided for @cloudChatToolResult.
  ///
  /// In en, this message translates to:
  /// **'{name} · {status}'**
  String cloudChatToolResult(String name, String status);

  /// No description provided for @cloudChatToolFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get cloudChatToolFailed;

  /// No description provided for @cloudChatToolDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get cloudChatToolDone;

  /// No description provided for @cloudChatNeedsNewerVersion.
  ///
  /// In en, this message translates to:
  /// **'This message contains content requiring a newer version.'**
  String get cloudChatNeedsNewerVersion;

  /// No description provided for @cloudChatImageUnavailableRetry.
  ///
  /// In en, this message translates to:
  /// **'Image unavailable · Retry'**
  String get cloudChatImageUnavailableRetry;

  /// No description provided for @cloudChatConversationImage.
  ///
  /// In en, this message translates to:
  /// **'Conversation image'**
  String get cloudChatConversationImage;

  /// No description provided for @cloudChatImageDisplayFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not display this image.'**
  String get cloudChatImageDisplayFailed;

  /// No description provided for @cloudChatShareFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open sharing. Try again.'**
  String get cloudChatShareFailed;

  /// No description provided for @cloudChatShareLinkCreated.
  ///
  /// In en, this message translates to:
  /// **'Share link created'**
  String get cloudChatShareLinkCreated;

  /// No description provided for @cloudChatShareLinkBody.
  ///
  /// In en, this message translates to:
  /// **'Anyone with the link can read this chat as it is now. Messages you send later aren\'t shared.'**
  String get cloudChatShareLinkBody;

  /// No description provided for @cloudChatCopyLink.
  ///
  /// In en, this message translates to:
  /// **'Copy link'**
  String get cloudChatCopyLink;

  /// No description provided for @cloudChatShare.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get cloudChatShare;

  /// No description provided for @conversationsPinned.
  ///
  /// In en, this message translates to:
  /// **'Pinned'**
  String get conversationsPinned;

  /// No description provided for @conversationsPinnedEmpty.
  ///
  /// In en, this message translates to:
  /// **'Touch and hold a chat to pin it.'**
  String get conversationsPinnedEmpty;

  /// No description provided for @conversationsRecentEmpty.
  ///
  /// In en, this message translates to:
  /// **'Your conversations appear here.'**
  String get conversationsRecentEmpty;

  /// No description provided for @conversationsCloudConversationHint.
  ///
  /// In en, this message translates to:
  /// **'Cloud conversation'**
  String get conversationsCloudConversationHint;

  /// No description provided for @conversationsChat.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get conversationsChat;

  /// No description provided for @conversationsSearchChats.
  ///
  /// In en, this message translates to:
  /// **'Search chats'**
  String get conversationsSearchChats;

  /// No description provided for @conversationsRemote.
  ///
  /// In en, this message translates to:
  /// **'Remote'**
  String get conversationsRemote;

  /// No description provided for @conversationsRecentChats.
  ///
  /// In en, this message translates to:
  /// **'Recent chats'**
  String get conversationsRecentChats;

  /// No description provided for @conversationsLoadMore.
  ///
  /// In en, this message translates to:
  /// **'Load more'**
  String get conversationsLoadMore;

  /// No description provided for @conversationsSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get conversationsSettings;

  /// No description provided for @conversationsArchivedChats.
  ///
  /// In en, this message translates to:
  /// **'Archived chats'**
  String get conversationsArchivedChats;

  /// No description provided for @conversationsRestore.
  ///
  /// In en, this message translates to:
  /// **'Restore'**
  String get conversationsRestore;

  /// No description provided for @conversationsNoArchivedChats.
  ///
  /// In en, this message translates to:
  /// **'No archived chats'**
  String get conversationsNoArchivedChats;

  /// No description provided for @conversationsPin.
  ///
  /// In en, this message translates to:
  /// **'Pin'**
  String get conversationsPin;

  /// No description provided for @conversationsUnpin.
  ///
  /// In en, this message translates to:
  /// **'Unpin'**
  String get conversationsUnpin;

  /// No description provided for @conversationsRename.
  ///
  /// In en, this message translates to:
  /// **'Rename'**
  String get conversationsRename;

  /// No description provided for @conversationsArchive.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get conversationsArchive;

  /// No description provided for @conversationsDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get conversationsDelete;

  /// No description provided for @conversationsDeleteChatQuestion.
  ///
  /// In en, this message translates to:
  /// **'Delete this chat?'**
  String get conversationsDeleteChatQuestion;

  /// No description provided for @plansCompleted.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get plansCompleted;

  /// No description provided for @plansInProgress.
  ///
  /// In en, this message translates to:
  /// **'In progress'**
  String get plansInProgress;

  /// No description provided for @plansPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get plansPending;

  /// No description provided for @plansOpenActivePlan.
  ///
  /// In en, this message translates to:
  /// **'Open active plan'**
  String get plansOpenActivePlan;

  /// No description provided for @plansPlan.
  ///
  /// In en, this message translates to:
  /// **'Plan'**
  String get plansPlan;

  /// No description provided for @plansStepOf.
  ///
  /// In en, this message translates to:
  /// **'Step {current} of {total}'**
  String plansStepOf(int current, int total);

  /// No description provided for @plansStepFraction.
  ///
  /// In en, this message translates to:
  /// **'Step {current} / {total}'**
  String plansStepFraction(int current, int total);

  /// No description provided for @plansStatusValue.
  ///
  /// In en, this message translates to:
  /// **'{status}, {position}'**
  String plansStatusValue(String status, String position);

  /// No description provided for @plansImage.
  ///
  /// In en, this message translates to:
  /// **'Image'**
  String get plansImage;

  /// No description provided for @plansActivePlan.
  ///
  /// In en, this message translates to:
  /// **'Active plan'**
  String get plansActivePlan;

  /// No description provided for @plansDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get plansDone;

  /// No description provided for @plansNoLongerAvailable.
  ///
  /// In en, this message translates to:
  /// **'This plan is no longer available.'**
  String get plansNoLongerAvailable;

  /// No description provided for @plansProposedPlan.
  ///
  /// In en, this message translates to:
  /// **'Proposed plan'**
  String get plansProposedPlan;

  /// No description provided for @plansCollapsePlan.
  ///
  /// In en, this message translates to:
  /// **'Collapse plan'**
  String get plansCollapsePlan;

  /// No description provided for @plansExpandPlan.
  ///
  /// In en, this message translates to:
  /// **'Expand plan'**
  String get plansExpandPlan;

  /// No description provided for @plansCollapse.
  ///
  /// In en, this message translates to:
  /// **'Collapse'**
  String get plansCollapse;

  /// No description provided for @plansExpand.
  ///
  /// In en, this message translates to:
  /// **'Expand'**
  String get plansExpand;

  /// No description provided for @plansStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting...'**
  String get plansStarting;

  /// No description provided for @plansImplement.
  ///
  /// In en, this message translates to:
  /// **'Implement'**
  String get plansImplement;

  /// No description provided for @plansNextStepQuestion.
  ///
  /// In en, this message translates to:
  /// **'What should Codex produce next?'**
  String get plansNextStepQuestion;

  /// No description provided for @plansNextStepHeader.
  ///
  /// In en, this message translates to:
  /// **'Next step'**
  String get plansNextStepHeader;

  /// No description provided for @voiceAllowMicrophone.
  ///
  /// In en, this message translates to:
  /// **'Allow microphone and speech access in device settings to dictate.'**
  String get voiceAllowMicrophone;

  /// No description provided for @voiceDictationUnavailable.
  ///
  /// In en, this message translates to:
  /// **'On-device dictation is unavailable for this language or device. You can still type your message.'**
  String get voiceDictationUnavailable;

  /// No description provided for @voiceSpeechAccessRequired.
  ///
  /// In en, this message translates to:
  /// **'Allow microphone and speech access in device settings. On-device speech must be available for your language.'**
  String get voiceSpeechAccessRequired;

  /// No description provided for @voiceInputUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Voice input is unavailable. You can still type your message.'**
  String get voiceInputUnavailable;

  /// No description provided for @voiceStopFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not stop voice input.'**
  String get voiceStopFailed;

  /// No description provided for @voicePlaybackUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Speech playback is unavailable on this device.'**
  String get voicePlaybackUnavailable;

  /// No description provided for @voiceStopUnclean.
  ///
  /// In en, this message translates to:
  /// **'Voice could not stop cleanly. Close this screen before continuing.'**
  String get voiceStopUnclean;

  /// No description provided for @goalsStatusActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get goalsStatusActive;

  /// No description provided for @goalsStatusPaused.
  ///
  /// In en, this message translates to:
  /// **'Paused'**
  String get goalsStatusPaused;

  /// No description provided for @goalsStatusBlocked.
  ///
  /// In en, this message translates to:
  /// **'Blocked'**
  String get goalsStatusBlocked;

  /// No description provided for @goalsStatusUsageLimited.
  ///
  /// In en, this message translates to:
  /// **'Usage limited'**
  String get goalsStatusUsageLimited;

  /// No description provided for @goalsStatusBudgetLimited.
  ///
  /// In en, this message translates to:
  /// **'Budget limited'**
  String get goalsStatusBudgetLimited;

  /// No description provided for @goalsStatusComplete.
  ///
  /// In en, this message translates to:
  /// **'Complete'**
  String get goalsStatusComplete;

  /// No description provided for @goalsTokenUsage.
  ///
  /// In en, this message translates to:
  /// **'{used} / {budget} tokens'**
  String goalsTokenUsage(String used, String budget);

  /// No description provided for @goalsUnsupported.
  ///
  /// In en, this message translates to:
  /// **'Goals are unavailable on this runtime. Update Codex on your computer and enable goals.'**
  String get goalsUnsupported;

  /// No description provided for @goalsEphemeral.
  ///
  /// In en, this message translates to:
  /// **'Goals need a saved chat. This chat is temporary.'**
  String get goalsEphemeral;

  /// No description provided for @goalsDesktopChanged.
  ///
  /// In en, this message translates to:
  /// **'Connected desktop changed. Reopen this goal.'**
  String get goalsDesktopChanged;

  /// No description provided for @goalsOtherChatGoal.
  ///
  /// In en, this message translates to:
  /// **'The runtime returned another chat’s goal.'**
  String get goalsOtherChatGoal;

  /// No description provided for @goalsBudgetInvalid.
  ///
  /// In en, this message translates to:
  /// **'Token budget must be a positive whole number.'**
  String get goalsBudgetInvalid;

  /// No description provided for @goalsUnexpectedResponse.
  ///
  /// In en, this message translates to:
  /// **'The runtime returned an unexpected goal response.'**
  String get goalsUnexpectedResponse;

  /// No description provided for @goalsReconnect.
  ///
  /// In en, this message translates to:
  /// **'Reconnect to your desktop to manage this goal.'**
  String get goalsReconnect;

  /// No description provided for @goalsDescribeFirst.
  ///
  /// In en, this message translates to:
  /// **'Describe the goal first.'**
  String get goalsDescribeFirst;

  /// No description provided for @goalsReplaceTitle.
  ///
  /// In en, this message translates to:
  /// **'Replace the current goal?'**
  String get goalsReplaceTitle;

  /// No description provided for @goalsReplaceBody.
  ///
  /// In en, this message translates to:
  /// **'This objective is not complete. Replacing it starts a new goal and resets its usage accounting.'**
  String get goalsReplaceBody;

  /// No description provided for @goalsReplaceAction.
  ///
  /// In en, this message translates to:
  /// **'Replace goal'**
  String get goalsReplaceAction;

  /// No description provided for @goalsClearTitle.
  ///
  /// In en, this message translates to:
  /// **'Clear this goal?'**
  String get goalsClearTitle;

  /// No description provided for @goalsClearBody.
  ///
  /// In en, this message translates to:
  /// **'The desktop stops pursuing this objective and clears its progress accounting.'**
  String get goalsClearBody;

  /// No description provided for @goalsClearAction.
  ///
  /// In en, this message translates to:
  /// **'Clear goal'**
  String get goalsClearAction;

  /// No description provided for @goalsTitle.
  ///
  /// In en, this message translates to:
  /// **'Goal'**
  String get goalsTitle;

  /// No description provided for @goalsReload.
  ///
  /// In en, this message translates to:
  /// **'Reload goal'**
  String get goalsReload;

  /// No description provided for @goalsShowingLastKnown.
  ///
  /// In en, this message translates to:
  /// **'Showing the last known goal. Reconnect to manage it.'**
  String get goalsShowingLastKnown;

  /// No description provided for @goalsNewGoal.
  ///
  /// In en, this message translates to:
  /// **'New goal'**
  String get goalsNewGoal;

  /// No description provided for @goalsEditGoal.
  ///
  /// In en, this message translates to:
  /// **'Edit goal'**
  String get goalsEditGoal;

  /// No description provided for @goalsDescribeHint.
  ///
  /// In en, this message translates to:
  /// **'Describe the outcome, how to verify it, and what must not regress.'**
  String get goalsDescribeHint;

  /// No description provided for @goalsObjective.
  ///
  /// In en, this message translates to:
  /// **'Objective'**
  String get goalsObjective;

  /// No description provided for @goalsBudgetLabel.
  ///
  /// In en, this message translates to:
  /// **'Token budget (optional)'**
  String get goalsBudgetLabel;

  /// No description provided for @goalsBudgetHelper.
  ///
  /// In en, this message translates to:
  /// **'Leave empty for no token budget.'**
  String get goalsBudgetHelper;

  /// No description provided for @goalsStart.
  ///
  /// In en, this message translates to:
  /// **'Start goal'**
  String get goalsStart;

  /// No description provided for @goalsSave.
  ///
  /// In en, this message translates to:
  /// **'Save goal'**
  String get goalsSave;

  /// No description provided for @goalsCancelEditing.
  ///
  /// In en, this message translates to:
  /// **'Cancel editing'**
  String get goalsCancelEditing;

  /// No description provided for @goalsTokensRemaining.
  ///
  /// In en, this message translates to:
  /// **'{tokens} tokens remaining'**
  String goalsTokensRemaining(String tokens);

  /// No description provided for @goalsActiveExplainer.
  ///
  /// In en, this message translates to:
  /// **'The desktop keeps working toward this goal when the chat is idle, until it completes, pauses, or reaches a limit.'**
  String get goalsActiveExplainer;

  /// No description provided for @goalsPause.
  ///
  /// In en, this message translates to:
  /// **'Pause goal'**
  String get goalsPause;

  /// No description provided for @goalsResume.
  ///
  /// In en, this message translates to:
  /// **'Resume goal'**
  String get goalsResume;

  /// No description provided for @goalsEditObjective.
  ///
  /// In en, this message translates to:
  /// **'Edit objective'**
  String get goalsEditObjective;

  /// No description provided for @groupsKindSpreadsheet.
  ///
  /// In en, this message translates to:
  /// **'Spreadsheet'**
  String get groupsKindSpreadsheet;

  /// No description provided for @groupsKindText.
  ///
  /// In en, this message translates to:
  /// **'Text'**
  String get groupsKindText;

  /// No description provided for @groupsKindArchive.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get groupsKindArchive;

  /// No description provided for @groupsKindImage.
  ///
  /// In en, this message translates to:
  /// **'Image'**
  String get groupsKindImage;

  /// No description provided for @groupsKindVideo.
  ///
  /// In en, this message translates to:
  /// **'Video'**
  String get groupsKindVideo;

  /// No description provided for @groupsKindAudio.
  ///
  /// In en, this message translates to:
  /// **'Audio'**
  String get groupsKindAudio;

  /// No description provided for @groupsKindFile.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get groupsKindFile;

  /// No description provided for @groupsMacUnreachable.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t reach your computer. Try again.'**
  String get groupsMacUnreachable;

  /// No description provided for @groupsCreateFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t create the group. Try again.'**
  String get groupsCreateFailed;

  /// No description provided for @groupsNewGroup.
  ///
  /// In en, this message translates to:
  /// **'New group'**
  String get groupsNewGroup;

  /// No description provided for @groupsChooseMembers.
  ///
  /// In en, this message translates to:
  /// **'Choose who is in the chat.'**
  String get groupsChooseMembers;

  /// No description provided for @groupsNameOptional.
  ///
  /// In en, this message translates to:
  /// **'Name (optional)'**
  String get groupsNameOptional;

  /// No description provided for @groupsCreateGroup.
  ///
  /// In en, this message translates to:
  /// **'Create group'**
  String get groupsCreateGroup;

  /// No description provided for @groupsCreateGroupWith.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Create group with 1 agent} other{Create group with {count} agents}}'**
  String groupsCreateGroupWith(int count);

  /// No description provided for @groupsSignInOnMac.
  ///
  /// In en, this message translates to:
  /// **'Sign in on your computer to use it'**
  String get groupsSignInOnMac;

  /// No description provided for @groupsUpdateMacTitle.
  ///
  /// In en, this message translates to:
  /// **'Update DJL on your computer'**
  String get groupsUpdateMacTitle;

  /// No description provided for @groupsUpdateMacBody.
  ///
  /// In en, this message translates to:
  /// **'Group chats need the latest DJL on your computer. Update it there, then come back.'**
  String get groupsUpdateMacBody;

  /// No description provided for @groupsConnectMacTitle.
  ///
  /// In en, this message translates to:
  /// **'Connect to your computer'**
  String get groupsConnectMacTitle;

  /// No description provided for @groupsConnectMacBody.
  ///
  /// In en, this message translates to:
  /// **'Group chats live on your computer. They appear here once it is connected.'**
  String get groupsConnectMacBody;

  /// No description provided for @groupsLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load your groups'**
  String get groupsLoadFailed;

  /// No description provided for @groupsEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Put your agents in one chat'**
  String get groupsEmptyTitle;

  /// No description provided for @groupsEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Ask a question once and let Claude, Codex and the others answer together.'**
  String get groupsEmptyBody;

  /// No description provided for @groupsMemberWriting.
  ///
  /// In en, this message translates to:
  /// **'{name} is writing'**
  String groupsMemberWriting(String name);

  /// No description provided for @groupsAgentsWriting.
  ///
  /// In en, this message translates to:
  /// **'{count} agents are writing'**
  String groupsAgentsWriting(int count);

  /// No description provided for @groupsPausedWaiting.
  ///
  /// In en, this message translates to:
  /// **'Paused, waiting for you'**
  String get groupsPausedWaiting;

  /// No description provided for @groupsAgentCount.
  ///
  /// In en, this message translates to:
  /// **'{count} agents'**
  String groupsAgentCount(int count);

  /// No description provided for @groupsMacDidNotKeepFile.
  ///
  /// In en, this message translates to:
  /// **'Your computer did not keep the file.'**
  String get groupsMacDidNotKeepFile;

  /// No description provided for @groupsFileStillSending.
  ///
  /// In en, this message translates to:
  /// **'This file is still sending.'**
  String get groupsFileStillSending;

  /// No description provided for @groupsMacTimeout.
  ///
  /// In en, this message translates to:
  /// **'Your computer did not answer in time. Check that DJL is open on it.'**
  String get groupsMacTimeout;

  /// No description provided for @groupsMacNotConnected.
  ///
  /// In en, this message translates to:
  /// **'Your computer is not connected right now.'**
  String get groupsMacNotConnected;

  /// No description provided for @groupsRemoveAttachment.
  ///
  /// In en, this message translates to:
  /// **'Remove {name}'**
  String groupsRemoveAttachment(String name);

  /// No description provided for @groupsSendingFiles.
  ///
  /// In en, this message translates to:
  /// **'Sending files'**
  String get groupsSendingFiles;

  /// No description provided for @groupsImageNamed.
  ///
  /// In en, this message translates to:
  /// **'Image {name}'**
  String groupsImageNamed(String name);

  /// No description provided for @groupsAttach.
  ///
  /// In en, this message translates to:
  /// **'Attach'**
  String get groupsAttach;

  /// No description provided for @groupsPhotos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get groupsPhotos;

  /// No description provided for @groupsFiles.
  ///
  /// In en, this message translates to:
  /// **'Files'**
  String get groupsFiles;

  /// No description provided for @groupsFileUnsupported.
  ///
  /// In en, this message translates to:
  /// **'{name} can\'t be sent. Photos, PDFs, Word, Excel, PowerPoint, text and code files work.'**
  String groupsFileUnsupported(String name);

  /// No description provided for @groupsFileTooLarge.
  ///
  /// In en, this message translates to:
  /// **'{name} is larger than {size}.'**
  String groupsFileTooLarge(String name, String size);

  /// No description provided for @groupsTooManyFiles.
  ///
  /// In en, this message translates to:
  /// **'A message can carry {count} files.'**
  String groupsTooManyFiles(int count);

  /// No description provided for @groupsOpenFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t open that. Please try again.'**
  String get groupsOpenFailed;

  /// No description provided for @groupsAskEveryoneTitle.
  ///
  /// In en, this message translates to:
  /// **'Ask everyone?'**
  String get groupsAskEveryoneTitle;

  /// No description provided for @groupsAskEveryoneBody.
  ///
  /// In en, this message translates to:
  /// **'All {count} agents will answer this message.'**
  String groupsAskEveryoneBody(int count);

  /// No description provided for @groupsDontAskAgain.
  ///
  /// In en, this message translates to:
  /// **'Don\'t ask again'**
  String get groupsDontAskAgain;

  /// No description provided for @groupsAskEveryone.
  ///
  /// In en, this message translates to:
  /// **'Ask everyone'**
  String get groupsAskEveryone;

  /// No description provided for @groupsGroupGone.
  ///
  /// In en, this message translates to:
  /// **'This group is no longer on your computer.'**
  String get groupsGroupGone;

  /// No description provided for @groupsSayHelloPrompt.
  ///
  /// In en, this message translates to:
  /// **'{everyone} Say hello in one line.'**
  String groupsSayHelloPrompt(String everyone);

  /// No description provided for @groupsReconnectingToMac.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting to your computer…'**
  String get groupsReconnectingToMac;

  /// No description provided for @groupsHeaderLabel.
  ///
  /// In en, this message translates to:
  /// **'{name}, {count} agents'**
  String groupsHeaderLabel(String name, int count);

  /// No description provided for @groupsMembers.
  ///
  /// In en, this message translates to:
  /// **'Members'**
  String get groupsMembers;

  /// No description provided for @groupsYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get groupsYou;

  /// No description provided for @groupsCouldNotReply.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t reply'**
  String get groupsCouldNotReply;

  /// No description provided for @groupsNothingToAdd.
  ///
  /// In en, this message translates to:
  /// **'Nothing to add'**
  String get groupsNothingToAdd;

  /// No description provided for @groupsImageOnMac.
  ///
  /// In en, this message translates to:
  /// **'Image on your computer'**
  String get groupsImageOnMac;

  /// No description provided for @groupsRemovedAgent.
  ///
  /// In en, this message translates to:
  /// **'Removed agent'**
  String get groupsRemovedAgent;

  /// No description provided for @groupsWaitingTurn.
  ///
  /// In en, this message translates to:
  /// **'Waiting for its turn'**
  String get groupsWaitingTurn;

  /// No description provided for @groupsWriting.
  ///
  /// In en, this message translates to:
  /// **'Writing'**
  String get groupsWriting;

  /// No description provided for @groupsAttachTooltip.
  ///
  /// In en, this message translates to:
  /// **'Attach files or photos'**
  String get groupsAttachTooltip;

  /// No description provided for @groupsMentionAgent.
  ///
  /// In en, this message translates to:
  /// **'Mention an agent'**
  String get groupsMentionAgent;

  /// No description provided for @groupsMessageHint.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get groupsMessageHint;

  /// No description provided for @groupsStopAgents.
  ///
  /// In en, this message translates to:
  /// **'Stop the agents'**
  String get groupsStopAgents;

  /// No description provided for @groupsEveryone.
  ///
  /// In en, this message translates to:
  /// **'Everyone'**
  String get groupsEveryone;

  /// No description provided for @groupsPausedTitle.
  ///
  /// In en, this message translates to:
  /// **'The agents paused'**
  String get groupsPausedTitle;

  /// No description provided for @groupsPausedBody.
  ///
  /// In en, this message translates to:
  /// **'They have been talking to each other for a while and have more to say.'**
  String get groupsPausedBody;

  /// No description provided for @groupsEndItHere.
  ///
  /// In en, this message translates to:
  /// **'End it here'**
  String get groupsEndItHere;

  /// No description provided for @groupsLetThemContinue.
  ///
  /// In en, this message translates to:
  /// **'Let them continue'**
  String get groupsLetThemContinue;

  /// No description provided for @groupsOfflineHint.
  ///
  /// In en, this message translates to:
  /// **'Messages appear here once your computer is connected.'**
  String get groupsOfflineHint;

  /// No description provided for @groupsLoadingMessages.
  ///
  /// In en, this message translates to:
  /// **'Loading messages'**
  String get groupsLoadingMessages;

  /// No description provided for @groupsEveryoneIsHere.
  ///
  /// In en, this message translates to:
  /// **'Everyone is here'**
  String get groupsEveryoneIsHere;

  /// No description provided for @groupsEmptyChatHint.
  ///
  /// In en, this message translates to:
  /// **'Type @ to choose who answers. Your first message goes to everyone.'**
  String get groupsEmptyChatHint;

  /// No description provided for @groupsAskEveryoneToSayHello.
  ///
  /// In en, this message translates to:
  /// **'Ask everyone to say hello'**
  String get groupsAskEveryoneToSayHello;

  /// No description provided for @groupsManageOnMac.
  ///
  /// In en, this message translates to:
  /// **'Add or remove agents in DJL on your computer.'**
  String get groupsManageOnMac;

  /// No description provided for @groupsReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get groupsReady;

  /// No description provided for @groupsStop.
  ///
  /// In en, this message translates to:
  /// **'Stop'**
  String get groupsStop;

  /// No description provided for @guardianLiveReason.
  ///
  /// In en, this message translates to:
  /// **'Retry approvals are available only during the live session.'**
  String get guardianLiveReason;

  /// No description provided for @guardianExpiredReason.
  ///
  /// In en, this message translates to:
  /// **'This retry is no longer available. Wait for Codex to request the action again.'**
  String get guardianExpiredReason;

  /// No description provided for @guardianDesktopReason.
  ///
  /// In en, this message translates to:
  /// **'Approve this retry in Codex Desktop.'**
  String get guardianDesktopReason;

  /// No description provided for @guardianUnsafeReason.
  ///
  /// In en, this message translates to:
  /// **'This action cannot be retried safely here. Approve it in Codex.'**
  String get guardianUnsafeReason;

  /// No description provided for @guardianSubmittedReason.
  ///
  /// In en, this message translates to:
  /// **'Retry approval submitted. Check Codex before trying again.'**
  String get guardianSubmittedReason;

  /// No description provided for @guardianUncertainReason.
  ///
  /// In en, this message translates to:
  /// **'Retry approval may not have reached Codex. Check Codex before trying again.'**
  String get guardianUncertainReason;

  /// No description provided for @guardianRequestedAction.
  ///
  /// In en, this message translates to:
  /// **'Requested action'**
  String get guardianRequestedAction;

  /// No description provided for @guardianRunCommand.
  ///
  /// In en, this message translates to:
  /// **'Run command'**
  String get guardianRunCommand;

  /// No description provided for @guardianApplyFileChanges.
  ///
  /// In en, this message translates to:
  /// **'Apply file changes'**
  String get guardianApplyFileChanges;

  /// No description provided for @guardianEditFile.
  ///
  /// In en, this message translates to:
  /// **'Edit {file}'**
  String guardianEditFile(String file);

  /// No description provided for @guardianEditFiles.
  ///
  /// In en, this message translates to:
  /// **'Edit {count} files: {files}'**
  String guardianEditFiles(int count, String files);

  /// No description provided for @guardianAccessNetwork.
  ///
  /// In en, this message translates to:
  /// **'Access the network'**
  String get guardianAccessNetwork;

  /// No description provided for @guardianAccessHost.
  ///
  /// In en, this message translates to:
  /// **'Access {host}'**
  String guardianAccessHost(String host);

  /// No description provided for @guardianRequestPermissions.
  ///
  /// In en, this message translates to:
  /// **'Request additional permissions'**
  String get guardianRequestPermissions;

  /// No description provided for @guardianRequestNetwork.
  ///
  /// In en, this message translates to:
  /// **'Request network'**
  String get guardianRequestNetwork;

  /// No description provided for @guardianRequestFileAccess.
  ///
  /// In en, this message translates to:
  /// **'Request file access'**
  String get guardianRequestFileAccess;

  /// No description provided for @guardianRequestNetworkAndFileAccess.
  ///
  /// In en, this message translates to:
  /// **'Request network and file access'**
  String get guardianRequestNetworkAndFileAccess;

  /// No description provided for @guardianReviewing.
  ///
  /// In en, this message translates to:
  /// **'Reviewing'**
  String get guardianReviewing;

  /// No description provided for @guardianApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get guardianApproved;

  /// No description provided for @guardianDenied.
  ///
  /// In en, this message translates to:
  /// **'Denied'**
  String get guardianDenied;

  /// No description provided for @guardianTimedOut.
  ///
  /// In en, this message translates to:
  /// **'Timed out'**
  String get guardianTimedOut;

  /// No description provided for @guardianStopped.
  ///
  /// In en, this message translates to:
  /// **'Stopped'**
  String get guardianStopped;

  /// No description provided for @guardianUpdatedStatus.
  ///
  /// In en, this message translates to:
  /// **'Updated ({status})'**
  String guardianUpdatedStatus(String status);

  /// No description provided for @guardianDetailsUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Review details unavailable.'**
  String get guardianDetailsUnavailable;

  /// No description provided for @guardianAutoReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Auto-review · {status}'**
  String guardianAutoReviewTitle(String status);

  /// No description provided for @guardianRiskLow.
  ///
  /// In en, this message translates to:
  /// **'Low risk'**
  String get guardianRiskLow;

  /// No description provided for @guardianRiskMedium.
  ///
  /// In en, this message translates to:
  /// **'Medium risk'**
  String get guardianRiskMedium;

  /// No description provided for @guardianRiskHigh.
  ///
  /// In en, this message translates to:
  /// **'High risk'**
  String get guardianRiskHigh;

  /// No description provided for @guardianRiskOther.
  ///
  /// In en, this message translates to:
  /// **'{level} risk'**
  String guardianRiskOther(String level);

  /// No description provided for @guardianAuthorization.
  ///
  /// In en, this message translates to:
  /// **'Authorization: {value}'**
  String guardianAuthorization(String value);

  /// No description provided for @guardianApprovalRecorded.
  ///
  /// In en, this message translates to:
  /// **'Approval recorded; the retry will still be reviewed'**
  String get guardianApprovalRecorded;

  /// No description provided for @guardianSubmittingApproval.
  ///
  /// In en, this message translates to:
  /// **'Submitting retry approval…'**
  String get guardianSubmittingApproval;

  /// No description provided for @guardianApproveOneRetry.
  ///
  /// In en, this message translates to:
  /// **'Approve one retry'**
  String get guardianApproveOneRetry;

  /// No description provided for @subagentsSubagent.
  ///
  /// In en, this message translates to:
  /// **'Subagent'**
  String get subagentsSubagent;

  /// No description provided for @subagentsSpawnAgent.
  ///
  /// In en, this message translates to:
  /// **'Spawn agent'**
  String get subagentsSpawnAgent;

  /// No description provided for @subagentsWaitForAgents.
  ///
  /// In en, this message translates to:
  /// **'Wait for agents'**
  String get subagentsWaitForAgents;

  /// No description provided for @subagentsUpdateAgent.
  ///
  /// In en, this message translates to:
  /// **'Update agent'**
  String get subagentsUpdateAgent;

  /// No description provided for @subagentsResumeAgent.
  ///
  /// In en, this message translates to:
  /// **'Resume agent'**
  String get subagentsResumeAgent;

  /// No description provided for @subagentsCloseAgent.
  ///
  /// In en, this message translates to:
  /// **'Close agent'**
  String get subagentsCloseAgent;

  /// No description provided for @subagentsActivity.
  ///
  /// In en, this message translates to:
  /// **'Subagent activity'**
  String get subagentsActivity;

  /// No description provided for @subagentsMetadataUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Subagent metadata unavailable'**
  String get subagentsMetadataUnavailable;

  /// No description provided for @activityCommand.
  ///
  /// In en, this message translates to:
  /// **'Command'**
  String get activityCommand;

  /// No description provided for @activityFileChanges.
  ///
  /// In en, this message translates to:
  /// **'File changes'**
  String get activityFileChanges;

  /// No description provided for @activityFilesChanged.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 file changed} other{{count} files changed}}'**
  String activityFilesChanged(int count);

  /// No description provided for @activityToolActivity.
  ///
  /// In en, this message translates to:
  /// **'Tool activity'**
  String get activityToolActivity;

  /// No description provided for @activityReadFile.
  ///
  /// In en, this message translates to:
  /// **'Read file'**
  String get activityReadFile;

  /// No description provided for @activityReadValue.
  ///
  /// In en, this message translates to:
  /// **'Read {value}'**
  String activityReadValue(String value);

  /// No description provided for @activitySearchFiles.
  ///
  /// In en, this message translates to:
  /// **'Search files'**
  String get activitySearchFiles;

  /// No description provided for @activitySearchValue.
  ///
  /// In en, this message translates to:
  /// **'Search {value}'**
  String activitySearchValue(String value);

  /// No description provided for @activityListFiles.
  ///
  /// In en, this message translates to:
  /// **'List files'**
  String get activityListFiles;

  /// No description provided for @activityListFilesValue.
  ///
  /// In en, this message translates to:
  /// **'List files {value}'**
  String activityListFilesValue(String value);

  /// No description provided for @statusTaskStatus.
  ///
  /// In en, this message translates to:
  /// **'Task status'**
  String get statusTaskStatus;

  /// No description provided for @statusAllowed.
  ///
  /// In en, this message translates to:
  /// **'Task status is allowed on this device.'**
  String get statusAllowed;

  /// No description provided for @statusDenied.
  ///
  /// In en, this message translates to:
  /// **'Allow local task status in your device settings. Chat works without it.'**
  String get statusDenied;

  /// No description provided for @statusUnsupported.
  ///
  /// In en, this message translates to:
  /// **'Task status is unavailable on this device.'**
  String get statusUnsupported;

  /// No description provided for @statusChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking device permission…'**
  String get statusChecking;

  /// No description provided for @statusEnable.
  ///
  /// In en, this message translates to:
  /// **'Turn on'**
  String get statusEnable;

  /// No description provided for @statusRefresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh task status'**
  String get statusRefresh;

  /// No description provided for @statusSystemSettings.
  ///
  /// In en, this message translates to:
  /// **'Open Settings'**
  String get statusSystemSettings;

  /// The connection state shown under the Mac's name. The English values are shown unchanged.
  ///
  /// In en, this message translates to:
  /// **'{state, select, disconnected{disconnected} resolving{resolving} connecting{connecting} connected{connected} offline{desktop offline} suspended{suspended} other{{state}}}'**
  String pairingStateLabel(String state);

  /// Settings row that picks the app's language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get settingsLanguage;

  /// Language option that follows the phone's language.
  ///
  /// In en, this message translates to:
  /// **'System default'**
  String get settingsLanguageSystem;

  /// No description provided for @workspaceUndoNoExactPatch.
  ///
  /// In en, this message translates to:
  /// **'No complete exact unified patch was captured.'**
  String get workspaceUndoNoExactPatch;

  /// No description provided for @workspaceUndoRenames.
  ///
  /// In en, this message translates to:
  /// **'Renames cannot be undone here.'**
  String get workspaceUndoRenames;

  /// No description provided for @workspaceUndoBinary.
  ///
  /// In en, this message translates to:
  /// **'Binary, rename, mode or symlink changes cannot be undone here.'**
  String get workspaceUndoBinary;

  /// No description provided for @aboutIntro.
  ///
  /// In en, this message translates to:
  /// **'DJL runs your AI agents (Claude, Codex, Cursor, Gemini and others) on **your own computer**. This phone is a remote for it.'**
  String get aboutIntro;

  /// No description provided for @aboutIntroNote.
  ///
  /// In en, this message translates to:
  /// **'Your projects, files and agent sessions stay on your computer. Some builds of this app can also use DJL Cloud, a hosted chat service with its own account.'**
  String get aboutIntroNote;

  /// No description provided for @aboutRouteTitle.
  ///
  /// In en, this message translates to:
  /// **'How It Works'**
  String get aboutRouteTitle;

  /// No description provided for @aboutRoutePhone.
  ///
  /// In en, this message translates to:
  /// **'This phone'**
  String get aboutRoutePhone;

  /// No description provided for @aboutRouteRelay.
  ///
  /// In en, this message translates to:
  /// **'DJL relay'**
  String get aboutRouteRelay;

  /// No description provided for @aboutRouteBridge.
  ///
  /// In en, this message translates to:
  /// **'DJL bridge on your computer'**
  String get aboutRouteBridge;

  /// No description provided for @aboutRouteServer.
  ///
  /// In en, this message translates to:
  /// **'DJL server'**
  String get aboutRouteServer;

  /// No description provided for @aboutRouteAgents.
  ///
  /// In en, this message translates to:
  /// **'Agent CLIs on your computer'**
  String get aboutRouteAgents;

  /// No description provided for @aboutRouteViaEncrypted.
  ///
  /// In en, this message translates to:
  /// **'end-to-end encrypted'**
  String get aboutRouteViaEncrypted;

  /// No description provided for @aboutRouteViaLocal.
  ///
  /// In en, this message translates to:
  /// **'on your computer'**
  String get aboutRouteViaLocal;

  /// No description provided for @aboutRouteHopLabel.
  ///
  /// In en, this message translates to:
  /// **'{from} to {to}, {via}'**
  String aboutRouteHopLabel(String from, String to, String via);

  /// No description provided for @aboutRouteNote.
  ///
  /// In en, this message translates to:
  /// **'Messages always go through the relay (`api.slcor.com` unless your computer names another), never over your local network. Your computer then sends prompts to the AI provider each agent uses, under that provider\'s terms.'**
  String get aboutRouteNote;

  /// No description provided for @aboutPairingTitle.
  ///
  /// In en, this message translates to:
  /// **'Pairing'**
  String get aboutPairingTitle;

  /// No description provided for @aboutPairingQr.
  ///
  /// In en, this message translates to:
  /// **'The QR code on your computer carries the relay address, a random session ID, your computer\'s public key and a one-time **pairing secret**. It expires after five minutes.'**
  String get aboutPairingQr;

  /// No description provided for @aboutPairingSecret.
  ///
  /// In en, this message translates to:
  /// **'The pairing secret is never sent to the relay and never saved. Phone and computer each prove they know it, so the relay cannot pair a device of its own or swap in its own key.'**
  String get aboutPairingSecret;

  /// No description provided for @aboutPairingCode.
  ///
  /// In en, this message translates to:
  /// **'The ten-character code you can type instead is stretched with PBKDF2 (100,000 rounds). The relay only stores a lookup code derived from it.'**
  String get aboutPairingCode;

  /// No description provided for @aboutPairingTrust.
  ///
  /// In en, this message translates to:
  /// **'After pairing, both devices remember each other\'s public identity and reconnect without scanning again until you reset the pairing. A computer trusts one phone at a time.'**
  String get aboutPairingTrust;

  /// No description provided for @aboutEncryptionTitle.
  ///
  /// In en, this message translates to:
  /// **'End-to-End Encryption'**
  String get aboutEncryptionTitle;

  /// No description provided for @aboutSpecKeyExchange.
  ///
  /// In en, this message translates to:
  /// **'Key exchange'**
  String get aboutSpecKeyExchange;

  /// No description provided for @aboutSpecKeyExchangeValue.
  ///
  /// In en, this message translates to:
  /// **'X25519, new keys for each session'**
  String get aboutSpecKeyExchangeValue;

  /// No description provided for @aboutSpecIdentity.
  ///
  /// In en, this message translates to:
  /// **'Identity'**
  String get aboutSpecIdentity;

  /// No description provided for @aboutSpecIdentityValue.
  ///
  /// In en, this message translates to:
  /// **'Ed25519 signatures'**
  String get aboutSpecIdentityValue;

  /// No description provided for @aboutSpecKeys.
  ///
  /// In en, this message translates to:
  /// **'Keys'**
  String get aboutSpecKeys;

  /// No description provided for @aboutSpecKeysValue.
  ///
  /// In en, this message translates to:
  /// **'HKDF-SHA256, one key per direction'**
  String get aboutSpecKeysValue;

  /// No description provided for @aboutSpecCipher.
  ///
  /// In en, this message translates to:
  /// **'Cipher'**
  String get aboutSpecCipher;

  /// No description provided for @aboutSpecReplay.
  ///
  /// In en, this message translates to:
  /// **'Replay protection'**
  String get aboutSpecReplay;

  /// No description provided for @aboutSpecReplayValue.
  ///
  /// In en, this message translates to:
  /// **'Counters; replayed or out-of-order messages are rejected'**
  String get aboutSpecReplayValue;

  /// No description provided for @aboutRelayTitle.
  ///
  /// In en, this message translates to:
  /// **'What the Relay Can See'**
  String get aboutRelayTitle;

  /// No description provided for @aboutRelayIntro.
  ///
  /// In en, this message translates to:
  /// **'The relay passes encrypted messages along. It cannot read prompts, answers, files, images, voice, terminal output, Git data or approvals, and it does not store your conversations. It can see:'**
  String get aboutRelayIntro;

  /// No description provided for @aboutRelaySeesDevices.
  ///
  /// In en, this message translates to:
  /// **'device IDs and public identity keys'**
  String get aboutRelaySeesDevices;

  /// No description provided for @aboutRelaySeesName.
  ///
  /// In en, this message translates to:
  /// **'your computer\'s display name'**
  String get aboutRelaySeesName;

  /// No description provided for @aboutRelaySeesIp.
  ///
  /// In en, this message translates to:
  /// **'IP addresses'**
  String get aboutRelaySeesIp;

  /// No description provided for @aboutRelaySeesTraffic.
  ///
  /// In en, this message translates to:
  /// **'message sizes and timing'**
  String get aboutRelaySeesTraffic;

  /// No description provided for @aboutRelaySeesPresence.
  ///
  /// In en, this message translates to:
  /// **'when each device is online or offline, and when a pairing expires'**
  String get aboutRelaySeesPresence;

  /// No description provided for @aboutRelaySeesPushTokens.
  ///
  /// In en, this message translates to:
  /// **'push tokens (Apple or Google)'**
  String get aboutRelaySeesPushTokens;

  /// No description provided for @aboutRelaySeesPushRouting.
  ///
  /// In en, this message translates to:
  /// **'for notifications: thread and turn IDs, and whether a task finished, failed or needs your answer'**
  String get aboutRelaySeesPushRouting;

  /// No description provided for @aboutRelaySeesRateLimits.
  ///
  /// In en, this message translates to:
  /// **'rate-limit events'**
  String get aboutRelaySeesRateLimits;

  /// No description provided for @aboutRelayHosting.
  ///
  /// In en, this message translates to:
  /// **'Where the relay runs: {hosting}'**
  String aboutRelayHosting(String hosting);

  /// No description provided for @aboutNotificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get aboutNotificationsTitle;

  /// No description provided for @aboutNotificationsBody.
  ///
  /// In en, this message translates to:
  /// **'When a task finishes or an agent needs an answer, you get a generic notification such as “DJL task finished”, with no prompt or answer in it. For a paired computer, this phone gives its push token to the computer over the encrypted channel, and the relay sends the notification through Apple or Google. For DJL Cloud, DJL Cloud sends it.'**
  String get aboutNotificationsBody;

  /// No description provided for @aboutCloudTitle.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud'**
  String get aboutCloudTitle;

  /// No description provided for @aboutCloudBody.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud is a separate hosted service with its own account (Apple, Google or email sign-in). Cloud conversations, files and usage are stored on DJL servers. They are encrypted in transit but not end to end, and they are sent on to the model provider that answers. Deleted conversations and accounts are erased after 30 days. With no device set up for notifications, DJL Cloud may email you when a task finishes.'**
  String get aboutCloudBody;

  /// No description provided for @aboutReportsTitle.
  ///
  /// In en, this message translates to:
  /// **'Reporting an Answer'**
  String get aboutReportsTitle;

  /// No description provided for @aboutReportsBody.
  ///
  /// In en, this message translates to:
  /// **'When you report an answer, its text (up to 20,000 characters), the agent\'s name, your reason and your note go to DJL Cloud for review. That includes answers from your own computer, and you do not need an account. Without an account, a hashed form of your IP address is used to limit how many reports can be sent.'**
  String get aboutReportsBody;

  /// No description provided for @aboutPhoneTitle.
  ///
  /// In en, this message translates to:
  /// **'On This Phone'**
  String get aboutPhoneTitle;

  /// No description provided for @aboutPhoneKeys.
  ///
  /// In en, this message translates to:
  /// **'Keys and paired-computer details are kept in the system\'s secure storage.'**
  String get aboutPhoneKeys;

  /// No description provided for @aboutPhoneCache.
  ///
  /// In en, this message translates to:
  /// **'The chat history cache is encrypted with AES-256-GCM, with its key in that secure storage.'**
  String get aboutPhoneCache;

  /// No description provided for @aboutPhoneVoice.
  ///
  /// In en, this message translates to:
  /// **'Voice input uses your phone\'s own speech recognition.'**
  String get aboutPhoneVoice;

  /// No description provided for @aboutPhoneNoAnalytics.
  ///
  /// In en, this message translates to:
  /// **'The app has no analytics, ads or crash reporting.'**
  String get aboutPhoneNoAnalytics;

  /// No description provided for @aboutGroupsTitle.
  ///
  /// In en, this message translates to:
  /// **'Group Chats and Guests'**
  String get aboutGroupsTitle;

  /// No description provided for @aboutGroupsBody.
  ///
  /// In en, this message translates to:
  /// **'Group chats run on your computer like every other chat. A guest you invite joins one group from their DJL phone app with a five-minute code, over their own encrypted session to your computer. A guest sees only that group, not your other chats, files or settings, and the agents treat their messages as a visitor\'s.'**
  String get aboutGroupsBody;

  /// No description provided for @legalEffective.
  ///
  /// In en, this message translates to:
  /// **'Effective date: {date}'**
  String legalEffective(String date);

  /// No description provided for @legalOperator.
  ///
  /// In en, this message translates to:
  /// **'DJL is provided by {name}, {address}.'**
  String legalOperator(String name, String address);

  /// No description provided for @legalPrivacyScopeTitle.
  ///
  /// In en, this message translates to:
  /// **'What This Policy Covers'**
  String get legalPrivacyScopeTitle;

  /// No description provided for @legalPrivacyScopeBody.
  ///
  /// In en, this message translates to:
  /// **'This policy covers the DJL desktop app, this phone app, the DJL relay and DJL Cloud.'**
  String get legalPrivacyScopeBody;

  /// No description provided for @legalPrivacyComputerTitle.
  ///
  /// In en, this message translates to:
  /// **'On Your Computer'**
  String get legalPrivacyComputerTitle;

  /// No description provided for @legalPrivacyComputerBody.
  ///
  /// In en, this message translates to:
  /// **'Projects, files, task history, terminal output, settings and provider credentials stay on your computer. DJL has no analytics, usage tracking or crash reporter.\n\nThe desktop app makes these connections by itself:\n\n- an install count, once per install: a random install ID, app version, operating system, CPU architecture and update channel (Cloudflare records the country and briefly uses the IP address);\n- an update check to Alibaba Cloud OSS, then GitHub;\n- the DJL relay, while Remote is on;\n- DJL Cloud reachability and, when you are signed in, account status;\n- provider update checks to npm and Homebrew;\n- link icons from Google and DuckDuckGo.\n\nThese happen only when you use a feature: AI providers, DJL Cloud models, voice dictation (through ChatGPT transcription with your own Codex sign-in), the usage ring, MultiPost (to the platforms you signed in to), plugins, downloads from Hugging Face and tool vendors, and the in-app browser.\n\nReleases up to 0.5.13 sent usage telemetry to PostHog. It has since been removed.'**
  String get legalPrivacyComputerBody;

  /// No description provided for @legalPrivacyRelayTitle.
  ///
  /// In en, this message translates to:
  /// **'The Relay'**
  String get legalPrivacyRelayTitle;

  /// No description provided for @legalPrivacyRelayBody.
  ///
  /// In en, this message translates to:
  /// **'Messages between your phone and your computer are end-to-end encrypted. The relay passes them along and cannot read them.\n\nThe relay can see device IDs and public identity keys, your computer\'s display name, IP addresses, message sizes and timing, when each device is online or offline and when a pairing expires, push tokens, the thread and turn IDs and task state used for notifications, and rate-limit events.\n\nPairing is protected by a secret the relay never receives, so the relay cannot pair a device of its own.\n\nWhere the relay runs: {hosting}'**
  String legalPrivacyRelayBody(String hosting);

  /// No description provided for @legalPrivacyNotificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get legalPrivacyNotificationsTitle;

  /// No description provided for @legalPrivacyNotificationsBody.
  ///
  /// In en, this message translates to:
  /// **'When a task finishes or an agent needs an answer, you get a generic notification such as “DJL task finished”, with no prompt or answer in it. For a paired computer, this phone gives its push token to the computer over the encrypted channel, and the relay sends the notification through Apple (APNs) or Google (FCM). For DJL Cloud, DJL Cloud sends it.'**
  String get legalPrivacyNotificationsBody;

  /// No description provided for @legalPrivacyCloudTitle.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud'**
  String get legalPrivacyCloudTitle;

  /// No description provided for @legalPrivacyCloudBody.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud processes:\n\n- account information: name, email, account IDs and sign-in method (passwords are stored only as a hash);\n- session and device information: device or browser identifiers, user agent, sign-in IP address and timestamps;\n- content: prompts, uploaded files, answers and saved conversations;\n- usage and billing: credits, subscription status and transaction references. Stripe handles payment.\n\nPrompts and files are sent to the model provider that answers.'**
  String get legalPrivacyCloudBody;

  /// No description provided for @legalPrivacyReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Human Review and Model Training'**
  String get legalPrivacyReviewTitle;

  /// No description provided for @legalPrivacyReviewBody.
  ///
  /// In en, this message translates to:
  /// **'{practice}'**
  String legalPrivacyReviewBody(String practice);

  /// No description provided for @legalPrivacySharingTitle.
  ///
  /// In en, this message translates to:
  /// **'Sharing'**
  String get legalPrivacySharingTitle;

  /// No description provided for @legalPrivacySharingBody.
  ///
  /// In en, this message translates to:
  /// **'Information is shared with the service providers needed for the features you use: {processors}. Content you share by link can be seen by anyone with the link. DJL may disclose information when the law requires it. DJL makes no promise about where data is stored. Processing countries: {countries}'**
  String legalPrivacySharingBody(String processors, String countries);

  /// No description provided for @legalPrivacyReportsTitle.
  ///
  /// In en, this message translates to:
  /// **'Reporting an Answer'**
  String get legalPrivacyReportsTitle;

  /// No description provided for @legalPrivacyReportsBody.
  ///
  /// In en, this message translates to:
  /// **'When you report an answer, its text (up to 20,000 characters), the agent\'s name, your reason and your note go to DJL Cloud for review. That includes answers from your own computer, and you do not need an account. Without an account, a hashed form of your IP address is used to limit how many reports can be sent.'**
  String get legalPrivacyReportsBody;

  /// No description provided for @legalPrivacyRetentionTitle.
  ///
  /// In en, this message translates to:
  /// **'Retention and Deletion'**
  String get legalPrivacyRetentionTitle;

  /// No description provided for @legalPrivacyRetentionBody.
  ///
  /// In en, this message translates to:
  /// **'A deleted DJL Cloud account is disabled and signed out at once, then erased after 30 days; accounting records are anonymized rather than erased. Deleted conversations are erased after 30 days. Everything else: {retention}'**
  String legalPrivacyRetentionBody(String retention);

  /// No description provided for @legalPrivacyChoicesTitle.
  ///
  /// In en, this message translates to:
  /// **'Your Choices'**
  String get legalPrivacyChoicesTitle;

  /// No description provided for @legalPrivacyChoicesBody.
  ///
  /// In en, this message translates to:
  /// **'- Turn Remote off in the desktop app\'s Settings → Remote.\n- Reset the trusted phone on the desktop.\n- Delete a DJL Cloud account in Settings → Account.\n- Privacy requests: {process}\n- Contact `support@slcor.com`.'**
  String legalPrivacyChoicesBody(String process);

  /// No description provided for @legalPrivacyChildrenTitle.
  ///
  /// In en, this message translates to:
  /// **'Children'**
  String get legalPrivacyChildrenTitle;

  /// No description provided for @legalPrivacyChildrenBody.
  ///
  /// In en, this message translates to:
  /// **'DJL Cloud is intended for adults aged 18 and over.'**
  String get legalPrivacyChildrenBody;

  /// No description provided for @legalPrivacyChangesTitle.
  ///
  /// In en, this message translates to:
  /// **'Changes and Contact'**
  String get legalPrivacyChangesTitle;

  /// No description provided for @legalPrivacyChangesBody.
  ///
  /// In en, this message translates to:
  /// **'Material changes are communicated where required. Questions: `support@slcor.com`.'**
  String get legalPrivacyChangesBody;

  /// No description provided for @legalTermsScopeTitle.
  ///
  /// In en, this message translates to:
  /// **'What These Terms Cover'**
  String get legalTermsScopeTitle;

  /// No description provided for @legalTermsScopeBody.
  ///
  /// In en, this message translates to:
  /// **'These terms cover the DJL desktop app, this phone app, the DJL relay and DJL Cloud. The apps\' source code is published under the MIT License. That licence governs the code; these terms govern the services DJL runs.'**
  String get legalTermsScopeBody;

  /// No description provided for @legalTermsAgentsTitle.
  ///
  /// In en, this message translates to:
  /// **'Your Agents'**
  String get legalTermsAgentsTitle;

  /// No description provided for @legalTermsAgentsBody.
  ///
  /// In en, this message translates to:
  /// **'Agents run on your computer with your own provider accounts, under those providers\' terms. They can read and change files and run commands in the projects you open. Review what they propose before you approve it. You are responsible for what you ask them to do.'**
  String get legalTermsAgentsBody;

  /// No description provided for @legalTermsRelayTitle.
  ///
  /// In en, this message translates to:
  /// **'The Relay'**
  String get legalTermsRelayTitle;

  /// No description provided for @legalTermsRelayBody.
  ///
  /// In en, this message translates to:
  /// **'The relay connects your devices and is offered as available. Message size and rate are limited, and a session can be revoked to stop abuse.'**
  String get legalTermsRelayBody;

  /// No description provided for @legalTermsAccountTitle.
  ///
  /// In en, this message translates to:
  /// **'Your DJL Cloud Account'**
  String get legalTermsAccountTitle;

  /// No description provided for @legalTermsAccountBody.
  ///
  /// In en, this message translates to:
  /// **'You must be 18 or over and legally able to accept these terms to use DJL Cloud. Keep your account details accurate and your credentials secure. If you think your account has been compromised, contact `support@slcor.com`.'**
  String get legalTermsAccountBody;

  /// No description provided for @legalTermsContentTitle.
  ///
  /// In en, this message translates to:
  /// **'Your Content and AI Answers'**
  String get legalTermsContentTitle;

  /// No description provided for @legalTermsContentBody.
  ///
  /// In en, this message translates to:
  /// **'You keep your rights in what you submit, and you authorize DJL and the providers needed to deliver the features you use to process it for that purpose. AI answers can be inaccurate or incomplete, so review them before relying on them. DJL does not give professional legal, medical or financial advice. Do not submit passwords, payment-card numbers or government identifiers.\n\nDo not use DJL to break the law or others\' rights, spread malicious software, gain unauthorized access, exploit children, threaten others, interfere with service security, or get around account restrictions, usage limits or payment.'**
  String get legalTermsContentBody;

  /// No description provided for @legalTermsBillingTitle.
  ///
  /// In en, this message translates to:
  /// **'Plans, Credits and Payments'**
  String get legalTermsBillingTitle;

  /// No description provided for @legalTermsBillingBody.
  ///
  /// In en, this message translates to:
  /// **'Monthly plans renew until you cancel them in the billing portal. The price, included credits and taxes are shown before checkout. Credits measure DJL Cloud usage and are not money. Deleting an account does not cancel a subscription. {billing}'**
  String legalTermsBillingBody(String billing);

  /// No description provided for @legalTermsClosureTitle.
  ///
  /// In en, this message translates to:
  /// **'Closing an Account'**
  String get legalTermsClosureTitle;

  /// No description provided for @legalTermsClosureBody.
  ///
  /// In en, this message translates to:
  /// **'You can delete your DJL Cloud account in Settings → Account. It is disabled at once and erased after 30 days. Access can be suspended to deal with abuse, fraud, security threats or unpaid charges.'**
  String get legalTermsClosureBody;

  /// No description provided for @legalTermsDisputesTitle.
  ///
  /// In en, this message translates to:
  /// **'Availability and Disputes'**
  String get legalTermsDisputesTitle;

  /// No description provided for @legalTermsDisputesBody.
  ///
  /// In en, this message translates to:
  /// **'The service is provided as available. Rights that cannot legally be excluded remain. Governing law: {law}. Contact `support@slcor.com` first to resolve a dispute.'**
  String legalTermsDisputesBody(String law);

  /// No description provided for @legalTermsChangesTitle.
  ///
  /// In en, this message translates to:
  /// **'Changes and Contact'**
  String get legalTermsChangesTitle;

  /// No description provided for @legalTermsChangesBody.
  ///
  /// In en, this message translates to:
  /// **'Changes to these terms are communicated as required. Questions: `support@slcor.com`.'**
  String get legalTermsChangesBody;

  /// No description provided for @supportIntro.
  ///
  /// In en, this message translates to:
  /// **'For help with DJL, email us or open an issue on GitHub. Report security problems privately, never in a public issue.'**
  String get supportIntro;

  /// No description provided for @supportEmailTitle.
  ///
  /// In en, this message translates to:
  /// **'Email support'**
  String get supportEmailTitle;

  /// No description provided for @supportEmailCopied.
  ///
  /// In en, this message translates to:
  /// **'No mail app opened. The address support@slcor.com is copied.'**
  String get supportEmailCopied;

  /// No description provided for @supportIssuesTitle.
  ///
  /// In en, this message translates to:
  /// **'Report a problem on GitHub'**
  String get supportIssuesTitle;

  /// No description provided for @supportIssuesSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Issues are public. Leave out private details.'**
  String get supportIssuesSubtitle;

  /// No description provided for @supportSecurityTitle.
  ///
  /// In en, this message translates to:
  /// **'Report a security issue privately'**
  String get supportSecurityTitle;

  /// No description provided for @supportSecuritySubtitle.
  ///
  /// In en, this message translates to:
  /// **'GitHub private vulnerability reporting'**
  String get supportSecuritySubtitle;

  /// No description provided for @usageWindowFiveHours.
  ///
  /// In en, this message translates to:
  /// **'5h'**
  String get usageWindowFiveHours;

  /// No description provided for @usageWindowCurrent.
  ///
  /// In en, this message translates to:
  /// **'Current'**
  String get usageWindowCurrent;

  /// No description provided for @usageResetsInDaysHours.
  ///
  /// In en, this message translates to:
  /// **'Resets in {days}d {hours}h'**
  String usageResetsInDaysHours(int days, int hours);

  /// No description provided for @usageResetsInHoursMinutes.
  ///
  /// In en, this message translates to:
  /// **'Resets in {hours}h {minutes}m'**
  String usageResetsInHoursMinutes(int hours, int minutes);

  /// No description provided for @usageResetsInMinutes.
  ///
  /// In en, this message translates to:
  /// **'Resets in {minutes}m'**
  String usageResetsInMinutes(int minutes);

  /// No description provided for @usageResetsSoon.
  ///
  /// In en, this message translates to:
  /// **'Resets soon'**
  String get usageResetsSoon;

  /// No description provided for @usageMainAccount.
  ///
  /// In en, this message translates to:
  /// **'Main account'**
  String get usageMainAccount;

  /// No description provided for @usageInUse.
  ///
  /// In en, this message translates to:
  /// **'In use'**
  String get usageInUse;

  /// No description provided for @usageStatusSignedIn.
  ///
  /// In en, this message translates to:
  /// **'Signed in'**
  String get usageStatusSignedIn;

  /// No description provided for @usageStatusNotSignedIn.
  ///
  /// In en, this message translates to:
  /// **'Not signed in'**
  String get usageStatusNotSignedIn;

  /// No description provided for @usageStatusUnsupported.
  ///
  /// In en, this message translates to:
  /// **'Unsupported'**
  String get usageStatusUnsupported;

  /// No description provided for @usageStatusUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Unavailable'**
  String get usageStatusUnavailable;

  /// No description provided for @usageNoLimitData.
  ///
  /// In en, this message translates to:
  /// **'No limit data'**
  String get usageNoLimitData;

  /// No description provided for @usageSource.
  ///
  /// In en, this message translates to:
  /// **'Usage source: {source}'**
  String usageSource(String source);

  /// No description provided for @usageCredits.
  ///
  /// In en, this message translates to:
  /// **'{credits} credits available'**
  String usageCredits(String credits);

  /// No description provided for @usageAccountsFooter.
  ///
  /// In en, this message translates to:
  /// **'Every AI subscription signed in on your computer.'**
  String get usageAccountsFooter;

  /// No description provided for @usageMakeActive.
  ///
  /// In en, this message translates to:
  /// **'Make active'**
  String get usageMakeActive;

  /// No description provided for @usageSignInOnComputer.
  ///
  /// In en, this message translates to:
  /// **'Sign in on computer'**
  String get usageSignInOnComputer;

  /// No description provided for @usageFinishSignIn.
  ///
  /// In en, this message translates to:
  /// **'Finish signing in on your computer.'**
  String get usageFinishSignIn;

  /// No description provided for @usageOpenOnComputerFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t open DJL on your computer. Open DJL there to sign in.'**
  String get usageOpenOnComputerFailed;

  /// No description provided for @usageMakeActiveFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t switch accounts. Try again.'**
  String get usageMakeActiveFailed;

  /// No description provided for @usageLineCredits.
  ///
  /// In en, this message translates to:
  /// **'Credits'**
  String get usageLineCredits;

  /// No description provided for @usageLineOnDemand.
  ///
  /// In en, this message translates to:
  /// **'On-demand'**
  String get usageLineOnDemand;

  /// No description provided for @usageLineExtraUsage.
  ///
  /// In en, this message translates to:
  /// **'Extra usage'**
  String get usageLineExtraUsage;

  /// No description provided for @usageLineHours.
  ///
  /// In en, this message translates to:
  /// **'{count}h'**
  String usageLineHours(String count);

  /// No description provided for @usageLineDays.
  ///
  /// In en, this message translates to:
  /// **'{count}d'**
  String usageLineDays(String count);

  /// No description provided for @usageLineRemaining.
  ///
  /// In en, this message translates to:
  /// **'{amount} remaining'**
  String usageLineRemaining(String amount);

  /// No description provided for @usageLineOfRemaining.
  ///
  /// In en, this message translates to:
  /// **'{amount} of {total} remaining'**
  String usageLineOfRemaining(String amount, String total);

  /// No description provided for @usageLineTokens.
  ///
  /// In en, this message translates to:
  /// **'{count} tokens'**
  String usageLineTokens(String count);

  /// No description provided for @usageLineSessions.
  ///
  /// In en, this message translates to:
  /// **'{count} recent sessions'**
  String usageLineSessions(String count);

  /// No description provided for @usageLineOneSession.
  ///
  /// In en, this message translates to:
  /// **'1 recent session'**
  String get usageLineOneSession;

  /// No description provided for @desktopFeatureNeedsUpdate.
  ///
  /// In en, this message translates to:
  /// **'Update DJL on your computer to use this'**
  String get desktopFeatureNeedsUpdate;

  /// No description provided for @composerPopupGroupSuggested.
  ///
  /// In en, this message translates to:
  /// **'For {provider}'**
  String composerPopupGroupSuggested(String provider);

  /// No description provided for @composerPopupGroupBuiltIn.
  ///
  /// In en, this message translates to:
  /// **'Built-in'**
  String get composerPopupGroupBuiltIn;

  /// No description provided for @composerPopupGroupClaude.
  ///
  /// In en, this message translates to:
  /// **'Claude'**
  String get composerPopupGroupClaude;

  /// No description provided for @composerPopupGroupCodex.
  ///
  /// In en, this message translates to:
  /// **'Codex'**
  String get composerPopupGroupCodex;

  /// No description provided for @composerPopupGroupShared.
  ///
  /// In en, this message translates to:
  /// **'Shared'**
  String get composerPopupGroupShared;

  /// No description provided for @composerPopupGroupOtherSkills.
  ///
  /// In en, this message translates to:
  /// **'Other skills'**
  String get composerPopupGroupOtherSkills;

  /// No description provided for @composerPopupGroupAgents.
  ///
  /// In en, this message translates to:
  /// **'Agents'**
  String get composerPopupGroupAgents;

  /// No description provided for @composerPopupGroupPlugins.
  ///
  /// In en, this message translates to:
  /// **'Plugins'**
  String get composerPopupGroupPlugins;

  /// No description provided for @composerPopupGroupMcp.
  ///
  /// In en, this message translates to:
  /// **'MCP'**
  String get composerPopupGroupMcp;

  /// No description provided for @composerPopupGroupServers.
  ///
  /// In en, this message translates to:
  /// **'Servers'**
  String get composerPopupGroupServers;

  /// No description provided for @composerPopupGroupSubagents.
  ///
  /// In en, this message translates to:
  /// **'Subagents'**
  String get composerPopupGroupSubagents;

  /// No description provided for @composerPopupGroupFiles.
  ///
  /// In en, this message translates to:
  /// **'Files'**
  String get composerPopupGroupFiles;

  /// No description provided for @composerPopupGroupCommands.
  ///
  /// In en, this message translates to:
  /// **'Commands'**
  String get composerPopupGroupCommands;

  /// No description provided for @composerPopupGroupModels.
  ///
  /// In en, this message translates to:
  /// **'Models'**
  String get composerPopupGroupModels;

  /// No description provided for @composerPopupSourcePlugin.
  ///
  /// In en, this message translates to:
  /// **'Plugin'**
  String get composerPopupSourcePlugin;

  /// No description provided for @composerPopupSourceProject.
  ///
  /// In en, this message translates to:
  /// **'Project'**
  String get composerPopupSourceProject;

  /// No description provided for @composerPopupSourcePersonal.
  ///
  /// In en, this message translates to:
  /// **'Personal'**
  String get composerPopupSourcePersonal;

  /// No description provided for @composerPopupSourceSubagent.
  ///
  /// In en, this message translates to:
  /// **'Delegate to subagent'**
  String get composerPopupSourceSubagent;

  /// No description provided for @composerPopupTierApproveEach.
  ///
  /// In en, this message translates to:
  /// **'Approve each'**
  String get composerPopupTierApproveEach;

  /// No description provided for @composerPopupTierFull.
  ///
  /// In en, this message translates to:
  /// **'Full'**
  String get composerPopupTierFull;

  /// No description provided for @composerPopupTierReadOnly.
  ///
  /// In en, this message translates to:
  /// **'Read-only'**
  String get composerPopupTierReadOnly;

  /// No description provided for @composerPopupMcpServerOf.
  ///
  /// In en, this message translates to:
  /// **'{plugin} MCP server'**
  String composerPopupMcpServerOf(String plugin);

  /// No description provided for @composerPopupCommandClear.
  ///
  /// In en, this message translates to:
  /// **'Start a fresh chat'**
  String get composerPopupCommandClear;

  /// No description provided for @composerPopupCommandModel.
  ///
  /// In en, this message translates to:
  /// **'Switch the model for this chat'**
  String get composerPopupCommandModel;

  /// No description provided for @composerPopupCommandPlan.
  ///
  /// In en, this message translates to:
  /// **'Switch this chat into plan mode'**
  String get composerPopupCommandPlan;

  /// No description provided for @composerPopupCommandDefault.
  ///
  /// In en, this message translates to:
  /// **'Switch back to normal chat mode'**
  String get composerPopupCommandDefault;

  /// No description provided for @composerPopupCommandFast.
  ///
  /// In en, this message translates to:
  /// **'Turn fast mode on or off'**
  String get composerPopupCommandFast;

  /// No description provided for @composerPopupCommandFork.
  ///
  /// In en, this message translates to:
  /// **'Continue in a new chat'**
  String get composerPopupCommandFork;

  /// No description provided for @composerPopupLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get composerPopupLoading;

  /// No description provided for @composerPopupEmpty.
  ///
  /// In en, this message translates to:
  /// **'No matches'**
  String get composerPopupEmpty;

  /// No description provided for @composerPopupError.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load from your computer. Tap to retry.'**
  String get composerPopupError;

  /// No description provided for @composerPopupSearchFiles.
  ///
  /// In en, this message translates to:
  /// **'Type to search files'**
  String get composerPopupSearchFiles;

  /// No description provided for @multipostMenuItem.
  ///
  /// In en, this message translates to:
  /// **'Post to social media'**
  String get multipostMenuItem;

  /// No description provided for @multipostTextHint.
  ///
  /// In en, this message translates to:
  /// **'What do you want to post?'**
  String get multipostTextHint;

  /// No description provided for @multipostAddVideo.
  ///
  /// In en, this message translates to:
  /// **'Choose a video'**
  String get multipostAddVideo;

  /// No description provided for @multipostAccountsFrom.
  ///
  /// In en, this message translates to:
  /// **'Accounts from'**
  String get multipostAccountsFrom;

  /// No description provided for @multipostScheduledFor.
  ///
  /// In en, this message translates to:
  /// **'Goes out at {time}. Keep DJL open on your computer then.'**
  String multipostScheduledFor(String time);

  /// No description provided for @multipostScheduleInPast.
  ///
  /// In en, this message translates to:
  /// **'Choose a time in the future.'**
  String get multipostScheduleInPast;

  /// No description provided for @multipostUploading.
  ///
  /// In en, this message translates to:
  /// **'Uploading {percent}%'**
  String multipostUploading(int percent);

  /// No description provided for @multipostCancelUpload.
  ///
  /// In en, this message translates to:
  /// **'Cancel upload'**
  String get multipostCancelUpload;

  /// No description provided for @multipostConnectOnComputer.
  ///
  /// In en, this message translates to:
  /// **'Connect accounts on your computer'**
  String get multipostConnectOnComputer;

  /// No description provided for @multipostConnectOnComputerBody.
  ///
  /// In en, this message translates to:
  /// **'Sign in to your social accounts in DJL on your computer. They show up here.'**
  String get multipostConnectOnComputerBody;

  /// No description provided for @multipostOpenAccounts.
  ///
  /// In en, this message translates to:
  /// **'Open on computer'**
  String get multipostOpenAccounts;

  /// No description provided for @multipostFinishOnComputer.
  ///
  /// In en, this message translates to:
  /// **'Finish on your computer'**
  String get multipostFinishOnComputer;

  /// No description provided for @multipostOffline.
  ///
  /// In en, this message translates to:
  /// **'Your computer is offline. Posting needs it on.'**
  String get multipostOffline;

  /// No description provided for @multipostDesktopClosed.
  ///
  /// In en, this message translates to:
  /// **'Open DJL on your computer to post.'**
  String get multipostDesktopClosed;

  /// No description provided for @multipostTooLarge.
  ///
  /// In en, this message translates to:
  /// **'This file is over 100 MB. Choose a smaller one.'**
  String get multipostTooLarge;

  /// No description provided for @multipostUnsupportedFile.
  ///
  /// In en, this message translates to:
  /// **'Choose a photo or video.'**
  String get multipostUnsupportedFile;

  /// No description provided for @multipostHeicUnsupported.
  ///
  /// In en, this message translates to:
  /// **'This photo format can\'t be posted from this phone. Choose a JPEG or PNG.'**
  String get multipostHeicUnsupported;

  /// No description provided for @multipostQueued.
  ///
  /// In en, this message translates to:
  /// **'Waiting to post to {name}…'**
  String multipostQueued(String name);

  /// No description provided for @multipostCheckAgain.
  ///
  /// In en, this message translates to:
  /// **'Check again'**
  String get multipostCheckAgain;

  /// No description provided for @multipostWhyPermission.
  ///
  /// In en, this message translates to:
  /// **'This post no longer has your OK. Press Try again.'**
  String get multipostWhyPermission;

  /// No description provided for @multipostAutopilot.
  ///
  /// In en, this message translates to:
  /// **'Autopilot'**
  String get multipostAutopilot;

  /// No description provided for @multipostAutopilotTitle.
  ///
  /// In en, this message translates to:
  /// **'Turn on Autopilot for {name}?'**
  String multipostAutopilotTitle(String name);

  /// No description provided for @multipostAutopilotBody.
  ///
  /// In en, this message translates to:
  /// **'Your agents can post to this account without asking you each time.'**
  String get multipostAutopilotBody;

  /// No description provided for @multipostAutopilotDaily.
  ///
  /// In en, this message translates to:
  /// **'Up to {count} posts a day'**
  String multipostAutopilotDaily(int count);

  /// No description provided for @multipostAutopilotExpiry.
  ///
  /// In en, this message translates to:
  /// **'Turns itself off after 30 days'**
  String get multipostAutopilotExpiry;

  /// No description provided for @multipostAutopilotOnBadge.
  ///
  /// In en, this message translates to:
  /// **'Autopilot on'**
  String get multipostAutopilotOnBadge;

  /// No description provided for @multipostCardTitle.
  ///
  /// In en, this message translates to:
  /// **'Ready to post'**
  String get multipostCardTitle;

  /// No description provided for @multipostCardPost.
  ///
  /// In en, this message translates to:
  /// **'Post'**
  String get multipostCardPost;

  /// No description provided for @multipostCardWaiting.
  ///
  /// In en, this message translates to:
  /// **'Nothing goes out until you press Post.'**
  String get multipostCardWaiting;

  /// No description provided for @multipostCardReviewOnComputer.
  ///
  /// In en, this message translates to:
  /// **'This post has details the phone can\'t show. Review and post it on your computer.'**
  String get multipostCardReviewOnComputer;

  /// No description provided for @multipostDraftChanged.
  ///
  /// In en, this message translates to:
  /// **'This post changed on your computer. Here is the latest version.'**
  String get multipostDraftChanged;

  /// No description provided for @multipostDontPost.
  ///
  /// In en, this message translates to:
  /// **'Don\'t post'**
  String get multipostDontPost;

  /// No description provided for @multipostTryAgain.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get multipostTryAgain;

  /// No description provided for @multipostNow.
  ///
  /// In en, this message translates to:
  /// **'Now'**
  String get multipostNow;

  /// No description provided for @multipostTitle.
  ///
  /// In en, this message translates to:
  /// **'Post to social media'**
  String get multipostTitle;

  /// No description provided for @multipostAddMedia.
  ///
  /// In en, this message translates to:
  /// **'Add photos or a video'**
  String get multipostAddMedia;

  /// No description provided for @multipostPostTo.
  ///
  /// In en, this message translates to:
  /// **'Post to'**
  String get multipostPostTo;

  /// No description provided for @multipostResults.
  ///
  /// In en, this message translates to:
  /// **'Results'**
  String get multipostResults;

  /// No description provided for @multipostPostNow.
  ///
  /// In en, this message translates to:
  /// **'Post now'**
  String get multipostPostNow;

  /// No description provided for @multipostSchedule.
  ///
  /// In en, this message translates to:
  /// **'Schedule'**
  String get multipostSchedule;

  /// No description provided for @multipostWarnTooLong.
  ///
  /// In en, this message translates to:
  /// **'Too long for {name} by {count} characters. Shorten it, or {name} may cut it off.'**
  String multipostWarnTooLong(String name, int count);

  /// No description provided for @multipostWarnTooManyTags.
  ///
  /// In en, this message translates to:
  /// **'{name} allows {count} hashtags. Remove a few so the post is not rejected.'**
  String multipostWarnTooManyTags(String name, int count);

  /// No description provided for @multipostSkippedNeedsVideo.
  ///
  /// In en, this message translates to:
  /// **'{name} was skipped: it needs a video.'**
  String multipostSkippedNeedsVideo(String name);

  /// No description provided for @multipostSkippedNeedsMedia.
  ///
  /// In en, this message translates to:
  /// **'{name} was skipped: it needs a photo or video.'**
  String multipostSkippedNeedsMedia(String name);

  /// No description provided for @multipostSkippedUnsupported.
  ///
  /// In en, this message translates to:
  /// **'{name} was skipped: it only takes articles or podcasts. Use the advanced editor.'**
  String multipostSkippedUnsupported(String name);

  /// No description provided for @multipostPosting.
  ///
  /// In en, this message translates to:
  /// **'Posting to {name}…'**
  String multipostPosting(String name);

  /// No description provided for @multipostPosted.
  ///
  /// In en, this message translates to:
  /// **'Your post is live on {name}.'**
  String multipostPosted(String name);

  /// No description provided for @multipostScheduledLine.
  ///
  /// In en, this message translates to:
  /// **'Scheduled for {name}: {time}. Keep DJL open then.'**
  String multipostScheduledLine(String name, String time);

  /// No description provided for @multipostNeedsYou.
  ///
  /// In en, this message translates to:
  /// **'Your {name} post needs you.'**
  String multipostNeedsYou(String name);

  /// No description provided for @multipostFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t post to {name}.'**
  String multipostFailed(String name);

  /// No description provided for @multipostUndo.
  ///
  /// In en, this message translates to:
  /// **'Posting to {name} in {count}…'**
  String multipostUndo(String name, int count);

  /// No description provided for @multipostRetrying.
  ///
  /// In en, this message translates to:
  /// **'The connection dropped. Trying {name} again in {count}…'**
  String multipostRetrying(String name, int count);

  /// No description provided for @multipostViewIt.
  ///
  /// In en, this message translates to:
  /// **'View it'**
  String get multipostViewIt;

  /// No description provided for @multipostWhyLimit.
  ///
  /// In en, this message translates to:
  /// **'Autopilot reached today\'s limit for this account. Raise the limit in Accounts, or try again tomorrow.'**
  String get multipostWhyLimit;

  /// No description provided for @multipostWhyAccount.
  ///
  /// In en, this message translates to:
  /// **'This account needs you to sign in again.'**
  String get multipostWhyAccount;

  /// No description provided for @multipostWhyConnection.
  ///
  /// In en, this message translates to:
  /// **'DJL lost its connection while posting. Check your internet, then try again.'**
  String get multipostWhyConnection;

  /// No description provided for @multipostWhyClosed.
  ///
  /// In en, this message translates to:
  /// **'The posting window closed before the post was finished. Try again and leave it open.'**
  String get multipostWhyClosed;

  /// No description provided for @multipostWhyMedia.
  ///
  /// In en, this message translates to:
  /// **'The photo or video couldn\'t be added. Try again, or use a different file.'**
  String get multipostWhyMedia;

  /// No description provided for @multipostWhyUnknown.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong while posting. Try again.'**
  String get multipostWhyUnknown;

  /// No description provided for @multipostAutopilotTurnOn.
  ///
  /// In en, this message translates to:
  /// **'Turn on Autopilot'**
  String get multipostAutopilotTurnOn;

  /// No description provided for @botsTab.
  ///
  /// In en, this message translates to:
  /// **'Buddies'**
  String get botsTab;

  /// No description provided for @botsPinned.
  ///
  /// In en, this message translates to:
  /// **'Pinned'**
  String get botsPinned;

  /// No description provided for @botsYourTeam.
  ///
  /// In en, this message translates to:
  /// **'Your team'**
  String get botsYourTeam;

  /// No description provided for @botsHidden.
  ///
  /// In en, this message translates to:
  /// **'Hidden buddies'**
  String get botsHidden;

  /// No description provided for @botsWorking.
  ///
  /// In en, this message translates to:
  /// **'Working…'**
  String get botsWorking;

  /// No description provided for @botsNeedsAnswer.
  ///
  /// In en, this message translates to:
  /// **'Needs your answer'**
  String get botsNeedsAnswer;

  /// No description provided for @botsFailed.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong'**
  String get botsFailed;

  /// No description provided for @botsDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get botsDone;

  /// No description provided for @botsEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No buddies yet'**
  String get botsEmptyTitle;

  /// No description provided for @botsEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Create buddies on your computer.'**
  String get botsEmptyBody;

  /// No description provided for @botsConnectBody.
  ///
  /// In en, this message translates to:
  /// **'Your buddies live on your computer. They appear here once it is connected.'**
  String get botsConnectBody;

  /// No description provided for @botsLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load your buddies'**
  String get botsLoadFailed;

  /// No description provided for @botsChat.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get botsChat;

  /// No description provided for @botsHiddenCount.
  ///
  /// In en, this message translates to:
  /// **'Hidden buddies · {count}'**
  String botsHiddenCount(int count);

  /// No description provided for @botsOpenSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings for {name}'**
  String botsOpenSettings(String name);

  /// No description provided for @botsPin.
  ///
  /// In en, this message translates to:
  /// **'Pin'**
  String get botsPin;

  /// No description provided for @botsUnpin.
  ///
  /// In en, this message translates to:
  /// **'Unpin'**
  String get botsUnpin;

  /// No description provided for @botsHide.
  ///
  /// In en, this message translates to:
  /// **'Hide'**
  String get botsHide;

  /// No description provided for @botsShow.
  ///
  /// In en, this message translates to:
  /// **'Show in list'**
  String get botsShow;

  /// No description provided for @botsProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get botsProfile;

  /// No description provided for @botsName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get botsName;

  /// No description provided for @botsNamePlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Give it a name'**
  String get botsNamePlaceholder;

  /// No description provided for @botsWhatItDoes.
  ///
  /// In en, this message translates to:
  /// **'What it does'**
  String get botsWhatItDoes;

  /// No description provided for @botsWhatItDoesPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'One line, like “Finds and checks facts for you”'**
  String get botsWhatItDoesPlaceholder;

  /// No description provided for @botsLook.
  ///
  /// In en, this message translates to:
  /// **'Look'**
  String get botsLook;

  /// No description provided for @botsEmoji.
  ///
  /// In en, this message translates to:
  /// **'Emoji'**
  String get botsEmoji;

  /// No description provided for @botsColor.
  ///
  /// In en, this message translates to:
  /// **'Color'**
  String get botsColor;

  /// No description provided for @botsMascot.
  ///
  /// In en, this message translates to:
  /// **'{name} mascot'**
  String botsMascot(String name);

  /// No description provided for @botsPersonality.
  ///
  /// In en, this message translates to:
  /// **'Personality'**
  String get botsPersonality;

  /// No description provided for @botsPersonalityHint.
  ///
  /// In en, this message translates to:
  /// **'Who {name} is, how it talks, and what it must never do.'**
  String botsPersonalityHint(String name);

  /// No description provided for @botsPersonalityEmpty.
  ///
  /// In en, this message translates to:
  /// **'No personality yet. Open to write one.'**
  String get botsPersonalityEmpty;

  /// No description provided for @botsMemory.
  ///
  /// In en, this message translates to:
  /// **'Memory'**
  String get botsMemory;

  /// No description provided for @botsMemoryHint.
  ///
  /// In en, this message translates to:
  /// **'What {name} has learned about you. It adds to this itself.'**
  String botsMemoryHint(String name);

  /// No description provided for @botsMemoryEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing learned yet.'**
  String get botsMemoryEmpty;

  /// No description provided for @botsTidy.
  ///
  /// In en, this message translates to:
  /// **'Tidy memory every night'**
  String get botsTidy;

  /// No description provided for @botsTidyHint.
  ///
  /// In en, this message translates to:
  /// **'At 3:00 {name} merges duplicates and drops stale lines. It never adds new facts.'**
  String botsTidyHint(String name);

  /// No description provided for @botsAi.
  ///
  /// In en, this message translates to:
  /// **'AI'**
  String get botsAi;

  /// No description provided for @botsNoModel.
  ///
  /// In en, this message translates to:
  /// **'Not set'**
  String get botsNoModel;

  /// No description provided for @botsBehavior.
  ///
  /// In en, this message translates to:
  /// **'Behavior'**
  String get botsBehavior;

  /// No description provided for @botsAskBeforeActing.
  ///
  /// In en, this message translates to:
  /// **'Ask before acting'**
  String get botsAskBeforeActing;

  /// No description provided for @botsAskBeforeActingHint.
  ///
  /// In en, this message translates to:
  /// **'{name} asks you before it changes files or runs commands. Applies to new chats and to its routines.'**
  String botsAskBeforeActingHint(String name);

  /// No description provided for @botsComputerUse.
  ///
  /// In en, this message translates to:
  /// **'Computer use'**
  String get botsComputerUse;

  /// No description provided for @botsComputerUseHint.
  ///
  /// In en, this message translates to:
  /// **'Lets {name} see your screen and use apps and websites on this computer.'**
  String botsComputerUseHint(String name);

  /// No description provided for @botsVoice.
  ///
  /// In en, this message translates to:
  /// **'Voice'**
  String get botsVoice;

  /// No description provided for @botsReadAloud.
  ///
  /// In en, this message translates to:
  /// **'Read replies aloud'**
  String get botsReadAloud;

  /// No description provided for @botsReadAloudHint.
  ///
  /// In en, this message translates to:
  /// **'Your computer reads {name}’s replies aloud.'**
  String botsReadAloudHint(String name);

  /// No description provided for @botsSpeed.
  ///
  /// In en, this message translates to:
  /// **'Speed'**
  String get botsSpeed;

  /// No description provided for @botsRoutines.
  ///
  /// In en, this message translates to:
  /// **'Routines'**
  String get botsRoutines;

  /// No description provided for @botsRoutinesEmpty.
  ///
  /// In en, this message translates to:
  /// **'{name} has no routines yet. Add one to have it work on a schedule.'**
  String botsRoutinesEmpty(String name);

  /// No description provided for @botsRoutineNew.
  ///
  /// In en, this message translates to:
  /// **'New routine'**
  String get botsRoutineNew;

  /// No description provided for @botsRoutineScheduled.
  ///
  /// In en, this message translates to:
  /// **'Scheduled'**
  String get botsRoutineScheduled;

  /// No description provided for @botsRoutinePaused.
  ///
  /// In en, this message translates to:
  /// **'Paused'**
  String get botsRoutinePaused;

  /// No description provided for @botsRoutineRunNow.
  ///
  /// In en, this message translates to:
  /// **'Run now'**
  String get botsRoutineRunNow;

  /// No description provided for @botsRoutineStarted.
  ///
  /// In en, this message translates to:
  /// **'Started'**
  String get botsRoutineStarted;

  /// No description provided for @botsRoutineDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get botsRoutineDelete;

  /// No description provided for @botsRoutineDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete this routine?'**
  String get botsRoutineDeleteTitle;

  /// No description provided for @botsRoutineDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'It stops running. What {name} already posted stays in its chat.'**
  String botsRoutineDeleteBody(String name);

  /// No description provided for @botsRoutineToggle.
  ///
  /// In en, this message translates to:
  /// **'{name} runs on schedule'**
  String botsRoutineToggle(String name);

  /// No description provided for @botsRoutineMore.
  ///
  /// In en, this message translates to:
  /// **'More for {name}'**
  String botsRoutineMore(String name);

  /// No description provided for @botsScheduleDaily.
  ///
  /// In en, this message translates to:
  /// **'Daily at {time}'**
  String botsScheduleDaily(String time);

  /// No description provided for @botsScheduleWeekdays.
  ///
  /// In en, this message translates to:
  /// **'Weekdays at {time}'**
  String botsScheduleWeekdays(String time);

  /// No description provided for @botsScheduleWeekly.
  ///
  /// In en, this message translates to:
  /// **'{day} at {time}'**
  String botsScheduleWeekly(String day, String time);

  /// No description provided for @botsScheduleEvery.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Every hour} other{Every {count} hours}}'**
  String botsScheduleEvery(int count);

  /// No description provided for @botsScheduleOnce.
  ///
  /// In en, this message translates to:
  /// **'{date} at {time}'**
  String botsScheduleOnce(String date, String time);

  /// No description provided for @botsRoutineWhat.
  ///
  /// In en, this message translates to:
  /// **'What should {name} do?'**
  String botsRoutineWhat(String name);

  /// No description provided for @botsRoutinePlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Check the news about our competitors and summarize what changed'**
  String get botsRoutinePlaceholder;

  /// No description provided for @botsRoutineHint.
  ///
  /// In en, this message translates to:
  /// **'{name} does this on its own, on schedule, and posts the result in its chat.'**
  String botsRoutineHint(String name);

  /// No description provided for @botsRoutineSchedule.
  ///
  /// In en, this message translates to:
  /// **'Schedule'**
  String get botsRoutineSchedule;

  /// No description provided for @botsRoutineFrequency.
  ///
  /// In en, this message translates to:
  /// **'Frequency'**
  String get botsRoutineFrequency;

  /// No description provided for @botsRoutineOnce.
  ///
  /// In en, this message translates to:
  /// **'Once'**
  String get botsRoutineOnce;

  /// No description provided for @botsRoutineDaily.
  ///
  /// In en, this message translates to:
  /// **'Daily'**
  String get botsRoutineDaily;

  /// No description provided for @botsRoutineWeekdays.
  ///
  /// In en, this message translates to:
  /// **'Weekdays'**
  String get botsRoutineWeekdays;

  /// No description provided for @botsRoutineWeekly.
  ///
  /// In en, this message translates to:
  /// **'Weekly'**
  String get botsRoutineWeekly;

  /// No description provided for @botsRoutineEveryFew.
  ///
  /// In en, this message translates to:
  /// **'Every few hours'**
  String get botsRoutineEveryFew;

  /// No description provided for @botsRoutineTime.
  ///
  /// In en, this message translates to:
  /// **'Time'**
  String get botsRoutineTime;

  /// No description provided for @botsRoutineDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get botsRoutineDate;

  /// No description provided for @botsRoutineDay.
  ///
  /// In en, this message translates to:
  /// **'Day'**
  String get botsRoutineDay;

  /// No description provided for @botsRoutineHours.
  ///
  /// In en, this message translates to:
  /// **'Hours between runs'**
  String get botsRoutineHours;

  /// No description provided for @botsRoutineFewerHours.
  ///
  /// In en, this message translates to:
  /// **'Fewer hours'**
  String get botsRoutineFewerHours;

  /// No description provided for @botsRoutineMoreHours.
  ///
  /// In en, this message translates to:
  /// **'More hours'**
  String get botsRoutineMoreHours;

  /// No description provided for @botsRoutineClock.
  ///
  /// In en, this message translates to:
  /// **'Times follow your computer’s clock.'**
  String get botsRoutineClock;

  /// No description provided for @botsRoutineCreate.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get botsRoutineCreate;

  /// No description provided for @botsRoutineCreateAnyway.
  ///
  /// In en, this message translates to:
  /// **'Create anyway'**
  String get botsRoutineCreateAnyway;

  /// No description provided for @botsFullAccessTitle.
  ///
  /// In en, this message translates to:
  /// **'Full access'**
  String get botsFullAccessTitle;

  /// No description provided for @botsFullAccessBody.
  ///
  /// In en, this message translates to:
  /// **'{name} acts without asking, so scheduled runs can make changes without per-step approval.'**
  String botsFullAccessBody(String name);

  /// No description provided for @botsSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get botsSaved;

  /// No description provided for @botsSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get botsSave;

  /// No description provided for @botsMenuNewChatWith.
  ///
  /// In en, this message translates to:
  /// **'New chat with…'**
  String get botsMenuNewChatWith;

  /// No description provided for @botsMenuShowHidden.
  ///
  /// In en, this message translates to:
  /// **'Show hidden buddies'**
  String get botsMenuShowHidden;

  /// No description provided for @botsMenuHideHidden.
  ///
  /// In en, this message translates to:
  /// **'Hide hidden buddies'**
  String get botsMenuHideHidden;

  /// No description provided for @botsPickTitle.
  ///
  /// In en, this message translates to:
  /// **'Start a chat with'**
  String get botsPickTitle;

  /// No description provided for @botsClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get botsClose;

  /// No description provided for @botsTurnOn.
  ///
  /// In en, this message translates to:
  /// **'Turn on'**
  String get botsTurnOn;

  /// No description provided for @botsMemoryChangedTitle.
  ///
  /// In en, this message translates to:
  /// **'Memory changed since you opened it.'**
  String get botsMemoryChangedTitle;

  /// No description provided for @botsMemoryChangedBody.
  ///
  /// In en, this message translates to:
  /// **'{name} wrote to its memory while you were editing. Saving yours replaces what it wrote.'**
  String botsMemoryChangedBody(String name);

  /// No description provided for @botsMemoryOverwrite.
  ///
  /// In en, this message translates to:
  /// **'Overwrite'**
  String get botsMemoryOverwrite;

  /// No description provided for @botsMemoryKeepTheirs.
  ///
  /// In en, this message translates to:
  /// **'Keep theirs'**
  String get botsMemoryKeepTheirs;

  /// No description provided for @botsMemorySaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t save the memory. Try again.'**
  String get botsMemorySaveFailed;

  /// No description provided for @botsRoutineIdeas.
  ///
  /// In en, this message translates to:
  /// **'Ideas'**
  String get botsRoutineIdeas;

  /// No description provided for @botsRoutineIdeaSeoCheck.
  ///
  /// In en, this message translates to:
  /// **'Weekly SEO check'**
  String get botsRoutineIdeaSeoCheck;

  /// No description provided for @botsRoutineIdeaSeoCheckPrompt.
  ///
  /// In en, this message translates to:
  /// **'Check my website\'s SEO (the address is in your memory; if it isn\'t, ask me once and remember it): page titles, descriptions, headings, broken links and slow pages. End with the three fixes that will help most, in order. If Semrush is connected, add where my main keywords rank.'**
  String get botsRoutineIdeaSeoCheckPrompt;

  /// No description provided for @botsRoutineIdeaSalesDigest.
  ///
  /// In en, this message translates to:
  /// **'Daily sales digest'**
  String get botsRoutineIdeaSalesDigest;

  /// No description provided for @botsRoutineIdeaSalesDigestPrompt.
  ///
  /// In en, this message translates to:
  /// **'Sum up yesterday\'s sales and payments from my connected payments app (Stripe, Square or PayPal). Flag refunds, failed payments and anything unusual, and compare with the same day last week. If none is connected, tell me which one to connect. List failed payments, but never retry them.'**
  String get botsRoutineIdeaSalesDigestPrompt;

  /// No description provided for @botsRoutineIdeaFollowUps.
  ///
  /// In en, this message translates to:
  /// **'Follow-ups'**
  String get botsRoutineIdeaFollowUps;

  /// No description provided for @botsRoutineIdeaFollowUpsPrompt.
  ///
  /// In en, this message translates to:
  /// **'List the leads and customers I should get back to today, with a short draft message for each. Don\'t send anything.'**
  String get botsRoutineIdeaFollowUpsPrompt;

  /// No description provided for @botsRoutineIdeaWeeklyPosts.
  ///
  /// In en, this message translates to:
  /// **'Post ideas for the week'**
  String get botsRoutineIdeaWeeklyPosts;

  /// No description provided for @botsRoutineIdeaWeeklyPostsPrompt.
  ///
  /// In en, this message translates to:
  /// **'Plan this week\'s social posts: three ideas, each with a hook, the post text and the best day to publish.'**
  String get botsRoutineIdeaWeeklyPostsPrompt;

  /// No description provided for @botsRoutineIdeaCompetitors.
  ///
  /// In en, this message translates to:
  /// **'Competitor watch'**
  String get botsRoutineIdeaCompetitors;

  /// No description provided for @botsRoutineIdeaCompetitorsPrompt.
  ///
  /// In en, this message translates to:
  /// **'Check my competitors\' websites, prices and announcements for changes this week, and tell me what\'s worth reacting to. My competitors are in your memory; if they aren\'t, ask me once and remember them.'**
  String get botsRoutineIdeaCompetitorsPrompt;

  /// No description provided for @botsRoutineIdeaReplaceTitle.
  ///
  /// In en, this message translates to:
  /// **'Replace what you wrote?'**
  String get botsRoutineIdeaReplaceTitle;

  /// No description provided for @botsRoutineIdeaReplaceBody.
  ///
  /// In en, this message translates to:
  /// **'The idea\'s instructions take the place of yours.'**
  String get botsRoutineIdeaReplaceBody;

  /// No description provided for @botsRoutineIdeaReplace.
  ///
  /// In en, this message translates to:
  /// **'Replace'**
  String get botsRoutineIdeaReplace;

  /// No description provided for @botsRoutineResultTitle.
  ///
  /// In en, this message translates to:
  /// **'Latest result'**
  String get botsRoutineResultTitle;

  /// No description provided for @botsRoutineResultAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs a look'**
  String get botsRoutineResultAttention;

  /// No description provided for @botsRoutineResultAlert.
  ///
  /// In en, this message translates to:
  /// **'Alert'**
  String get botsRoutineResultAlert;

  /// No description provided for @botsRoutineResultUp.
  ///
  /// In en, this message translates to:
  /// **'{label} {value}, up {percent} since the last run'**
  String botsRoutineResultUp(String label, String value, String percent);

  /// No description provided for @botsRoutineResultDown.
  ///
  /// In en, this message translates to:
  /// **'{label} {value}, down {percent} since the last run'**
  String botsRoutineResultDown(String label, String value, String percent);

  /// No description provided for @botsRoutineResultSame.
  ///
  /// In en, this message translates to:
  /// **'{label} {value}, no change since the last run'**
  String botsRoutineResultSame(String label, String value);

  /// No description provided for @botsRoutineResultUpNoPercent.
  ///
  /// In en, this message translates to:
  /// **'{label} {value}, up since the last run'**
  String botsRoutineResultUpNoPercent(String label, String value);

  /// No description provided for @botsRoutineResultDownNoPercent.
  ///
  /// In en, this message translates to:
  /// **'{label} {value}, down since the last run'**
  String botsRoutineResultDownNoPercent(String label, String value);

  /// No description provided for @botDraftsTitle.
  ///
  /// In en, this message translates to:
  /// **'Buddy drafts'**
  String get botDraftsTitle;

  /// No description provided for @botDraftApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get botDraftApprove;

  /// No description provided for @botDraftEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get botDraftEdit;

  /// No description provided for @botDraftSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get botDraftSkip;

  /// No description provided for @botDraftTo.
  ///
  /// In en, this message translates to:
  /// **'To: {recipient}'**
  String botDraftTo(String recipient);

  /// No description provided for @botDraftKindEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get botDraftKindEmail;

  /// No description provided for @botDraftKindPost.
  ///
  /// In en, this message translates to:
  /// **'Post'**
  String get botDraftKindPost;

  /// No description provided for @botDraftKindMessage.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get botDraftKindMessage;

  /// No description provided for @botDraftKindInvoice.
  ///
  /// In en, this message translates to:
  /// **'Invoice'**
  String get botDraftKindInvoice;

  /// No description provided for @botDraftKindOther.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get botDraftKindOther;

  /// No description provided for @botDraftUnknownBot.
  ///
  /// In en, this message translates to:
  /// **'A buddy'**
  String get botDraftUnknownBot;

  /// No description provided for @botDraftEditTitle.
  ///
  /// In en, this message translates to:
  /// **'Edit before approving'**
  String get botDraftEditTitle;

  /// No description provided for @botDraftEditHint.
  ///
  /// In en, this message translates to:
  /// **'The buddy sends exactly this text.'**
  String get botDraftEditHint;

  /// No description provided for @botDraftApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved. The buddy will send it now.'**
  String get botDraftApproved;

  /// No description provided for @botDraftSkipped.
  ///
  /// In en, this message translates to:
  /// **'Skipped. The buddy won\'t send it.'**
  String get botDraftSkipped;

  /// No description provided for @botsBusinessProfile.
  ///
  /// In en, this message translates to:
  /// **'Business profile'**
  String get botsBusinessProfile;

  /// No description provided for @botsBusinessIntro.
  ///
  /// In en, this message translates to:
  /// **'Every buddy reads this before it works, so none of them has to ask for your site or customers again.'**
  String get botsBusinessIntro;

  /// No description provided for @botsBusinessSite.
  ///
  /// In en, this message translates to:
  /// **'Website'**
  String get botsBusinessSite;

  /// No description provided for @botsBusinessWhat.
  ///
  /// In en, this message translates to:
  /// **'What the business does'**
  String get botsBusinessWhat;

  /// No description provided for @botsBusinessProducts.
  ///
  /// In en, this message translates to:
  /// **'Products and prices'**
  String get botsBusinessProducts;

  /// No description provided for @botsBusinessCustomers.
  ///
  /// In en, this message translates to:
  /// **'Customers'**
  String get botsBusinessCustomers;

  /// No description provided for @botsBusinessCompetitors.
  ///
  /// In en, this message translates to:
  /// **'Competitors'**
  String get botsBusinessCompetitors;

  /// No description provided for @botsBusinessTone.
  ///
  /// In en, this message translates to:
  /// **'Tone of voice'**
  String get botsBusinessTone;

  /// No description provided for @botsBusinessNotes.
  ///
  /// In en, this message translates to:
  /// **'Anything else'**
  String get botsBusinessNotes;

  /// No description provided for @botsBusinessSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved. Every buddy uses it from its next message.'**
  String get botsBusinessSaved;

  /// No description provided for @botsBusinessSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t save the business profile'**
  String get botsBusinessSaveFailed;

  /// No description provided for @botsBusinessLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t load the business profile'**
  String get botsBusinessLoadFailed;

  /// No description provided for @desktopBotHandoffFrom.
  ///
  /// In en, this message translates to:
  /// **'From {name}'**
  String desktopBotHandoffFrom(String name);

  /// No description provided for @botsNewBot.
  ///
  /// In en, this message translates to:
  /// **'New buddy'**
  String get botsNewBot;

  /// No description provided for @botsNewBotPick.
  ///
  /// In en, this message translates to:
  /// **'Pick a starting point'**
  String get botsNewBotPick;

  /// No description provided for @botsNewBotReview.
  ///
  /// In en, this message translates to:
  /// **'Make it yours'**
  String get botsNewBotReview;

  /// No description provided for @botsNewBotCreate.
  ///
  /// In en, this message translates to:
  /// **'Create buddy'**
  String get botsNewBotCreate;

  /// No description provided for @botsNewBotPlugins.
  ///
  /// In en, this message translates to:
  /// **'Works best with'**
  String get botsNewBotPlugins;

  /// No description provided for @botsNewBotConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected'**
  String get botsNewBotConnected;

  /// No description provided for @botsNewBotRoutines.
  ///
  /// In en, this message translates to:
  /// **'Set up these routines'**
  String get botsNewBotRoutines;

  /// No description provided for @botsNewBotRoutinesHint.
  ///
  /// In en, this message translates to:
  /// **'They run on a schedule and post in the buddy\'s chat. You can change or pause them later.'**
  String get botsNewBotRoutinesHint;

  /// No description provided for @botsNewBotBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get botsNewBotBack;

  /// No description provided for @botsNewBotConnect.
  ///
  /// In en, this message translates to:
  /// **'Connect on your computer'**
  String get botsNewBotConnect;

  /// No description provided for @botsNewBotConnectOpened.
  ///
  /// In en, this message translates to:
  /// **'Opened on your computer. Connect it there.'**
  String get botsNewBotConnectOpened;

  /// No description provided for @botsNewBotConnectNoDesktop.
  ///
  /// In en, this message translates to:
  /// **'Open DJL on your computer to connect it.'**
  String get botsNewBotConnectNoDesktop;

  /// No description provided for @botsNewBotCreated.
  ///
  /// In en, this message translates to:
  /// **'{name} is ready.'**
  String botsNewBotCreated(String name);

  /// No description provided for @botsEmptyBodyNew.
  ///
  /// In en, this message translates to:
  /// **'Pick a template to make your first one.'**
  String get botsEmptyBodyNew;

  /// No description provided for @botsNewBotRoutinesFailed.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Couldn\'t set up {count} routine. Add it in the buddy\'s Routines.} other{Couldn\'t set up {count} routines. Add them in the buddy\'s Routines.}}'**
  String botsNewBotRoutinesFailed(int count);

  /// No description provided for @botsTemplateAssistantName.
  ///
  /// In en, this message translates to:
  /// **'Assistant'**
  String get botsTemplateAssistantName;

  /// No description provided for @botsTemplateAssistantDescription.
  ///
  /// In en, this message translates to:
  /// **'Everyday help with plans, emails and questions.'**
  String get botsTemplateAssistantDescription;

  /// No description provided for @botsTemplateAssistantStarter1.
  ///
  /// In en, this message translates to:
  /// **'Plan my week'**
  String get botsTemplateAssistantStarter1;

  /// No description provided for @botsTemplateAssistantStarter2.
  ///
  /// In en, this message translates to:
  /// **'Draft a polite reply to this email'**
  String get botsTemplateAssistantStarter2;

  /// No description provided for @botsTemplateAssistantStarter3.
  ///
  /// In en, this message translates to:
  /// **'Explain this in simple words'**
  String get botsTemplateAssistantStarter3;

  /// No description provided for @botsTemplateResearcherName.
  ///
  /// In en, this message translates to:
  /// **'Researcher'**
  String get botsTemplateResearcherName;

  /// No description provided for @botsTemplateResearcherDescription.
  ///
  /// In en, this message translates to:
  /// **'Finds and checks facts, with sources.'**
  String get botsTemplateResearcherDescription;

  /// No description provided for @botsTemplateResearcherStarter1.
  ///
  /// In en, this message translates to:
  /// **'What changed in AI this week?'**
  String get botsTemplateResearcherStarter1;

  /// No description provided for @botsTemplateResearcherStarter2.
  ///
  /// In en, this message translates to:
  /// **'Compare these three products'**
  String get botsTemplateResearcherStarter2;

  /// No description provided for @botsTemplateResearcherStarter3.
  ///
  /// In en, this message translates to:
  /// **'Find sources for this claim'**
  String get botsTemplateResearcherStarter3;

  /// No description provided for @botsTemplateWriterName.
  ///
  /// In en, this message translates to:
  /// **'Writer'**
  String get botsTemplateWriterName;

  /// No description provided for @botsTemplateWriterDescription.
  ///
  /// In en, this message translates to:
  /// **'Drafts and polishes posts, articles and documents.'**
  String get botsTemplateWriterDescription;

  /// No description provided for @botsTemplateWriterStarter1.
  ///
  /// In en, this message translates to:
  /// **'Write a blog post about my product'**
  String get botsTemplateWriterStarter1;

  /// No description provided for @botsTemplateWriterStarter2.
  ///
  /// In en, this message translates to:
  /// **'Make this shorter and clearer'**
  String get botsTemplateWriterStarter2;

  /// No description provided for @botsTemplateWriterStarter3.
  ///
  /// In en, this message translates to:
  /// **'Turn my notes into a Word document'**
  String get botsTemplateWriterStarter3;

  /// No description provided for @botsTemplateDeveloperName.
  ///
  /// In en, this message translates to:
  /// **'Developer'**
  String get botsTemplateDeveloperName;

  /// No description provided for @botsTemplateDeveloperDescription.
  ///
  /// In en, this message translates to:
  /// **'Builds and fixes code, and explains what it changed.'**
  String get botsTemplateDeveloperDescription;

  /// No description provided for @botsTemplateDeveloperStarter1.
  ///
  /// In en, this message translates to:
  /// **'Fix this error'**
  String get botsTemplateDeveloperStarter1;

  /// No description provided for @botsTemplateDeveloperStarter2.
  ///
  /// In en, this message translates to:
  /// **'Review my last change'**
  String get botsTemplateDeveloperStarter2;

  /// No description provided for @botsTemplateDeveloperStarter3.
  ///
  /// In en, this message translates to:
  /// **'Build a small landing page'**
  String get botsTemplateDeveloperStarter3;

  /// No description provided for @botsTemplateAnalystName.
  ///
  /// In en, this message translates to:
  /// **'Data analyst'**
  String get botsTemplateAnalystName;

  /// No description provided for @botsTemplateAnalystDescription.
  ///
  /// In en, this message translates to:
  /// **'Turns spreadsheets into answers and dashboards.'**
  String get botsTemplateAnalystDescription;

  /// No description provided for @botsTemplateAnalystStarter1.
  ///
  /// In en, this message translates to:
  /// **'Summarize this spreadsheet'**
  String get botsTemplateAnalystStarter1;

  /// No description provided for @botsTemplateAnalystStarter2.
  ///
  /// In en, this message translates to:
  /// **'Chart sales by month'**
  String get botsTemplateAnalystStarter2;

  /// No description provided for @botsTemplateAnalystStarter3.
  ///
  /// In en, this message translates to:
  /// **'Build a dashboard from this CSV'**
  String get botsTemplateAnalystStarter3;

  /// No description provided for @botsTemplateAnalystRoutineWeeklyMetrics.
  ///
  /// In en, this message translates to:
  /// **'Weekly metrics recap, Mondays at 9:00'**
  String get botsTemplateAnalystRoutineWeeklyMetrics;

  /// No description provided for @botsTemplateAnalystRoutineNameWeeklyMetrics.
  ///
  /// In en, this message translates to:
  /// **'Weekly metrics recap'**
  String get botsTemplateAnalystRoutineNameWeeklyMetrics;

  /// No description provided for @botsTemplatePresenterName.
  ///
  /// In en, this message translates to:
  /// **'Presenter'**
  String get botsTemplatePresenterName;

  /// No description provided for @botsTemplatePresenterDescription.
  ///
  /// In en, this message translates to:
  /// **'Makes slide decks from your notes.'**
  String get botsTemplatePresenterDescription;

  /// No description provided for @botsTemplatePresenterStarter1.
  ///
  /// In en, this message translates to:
  /// **'Make 8 slides from these notes'**
  String get botsTemplatePresenterStarter1;

  /// No description provided for @botsTemplatePresenterStarter2.
  ///
  /// In en, this message translates to:
  /// **'Turn this report into a pitch deck'**
  String get botsTemplatePresenterStarter2;

  /// No description provided for @botsTemplatePresenterStarter3.
  ///
  /// In en, this message translates to:
  /// **'Add speaker notes to my slides'**
  String get botsTemplatePresenterStarter3;

  /// No description provided for @botsTemplateSocialName.
  ///
  /// In en, this message translates to:
  /// **'Social media'**
  String get botsTemplateSocialName;

  /// No description provided for @botsTemplateSocialDescription.
  ///
  /// In en, this message translates to:
  /// **'Plans and drafts posts for your accounts.'**
  String get botsTemplateSocialDescription;

  /// No description provided for @botsTemplateSocialStarter1.
  ///
  /// In en, this message translates to:
  /// **'Plan a week of posts'**
  String get botsTemplateSocialStarter1;

  /// No description provided for @botsTemplateSocialStarter2.
  ///
  /// In en, this message translates to:
  /// **'Write a launch post'**
  String get botsTemplateSocialStarter2;

  /// No description provided for @botsTemplateSocialStarter3.
  ///
  /// In en, this message translates to:
  /// **'Rewrite this for Xiaohongshu'**
  String get botsTemplateSocialStarter3;

  /// No description provided for @botsTemplateComputerName.
  ///
  /// In en, this message translates to:
  /// **'Computer helper'**
  String get botsTemplateComputerName;

  /// No description provided for @botsTemplateComputerDescription.
  ///
  /// In en, this message translates to:
  /// **'Does tasks in apps and websites on this computer.'**
  String get botsTemplateComputerDescription;

  /// No description provided for @botsTemplateComputerStarter1.
  ///
  /// In en, this message translates to:
  /// **'Fill in this form for me'**
  String get botsTemplateComputerStarter1;

  /// No description provided for @botsTemplateComputerStarter2.
  ///
  /// In en, this message translates to:
  /// **'Find the cheapest flight to Tokyo next month'**
  String get botsTemplateComputerStarter2;

  /// No description provided for @botsTemplateComputerStarter3.
  ///
  /// In en, this message translates to:
  /// **'Tidy my Downloads folder'**
  String get botsTemplateComputerStarter3;

  /// No description provided for @botsTemplateTranslatorName.
  ///
  /// In en, this message translates to:
  /// **'Translator'**
  String get botsTemplateTranslatorName;

  /// No description provided for @botsTemplateTranslatorDescription.
  ///
  /// In en, this message translates to:
  /// **'Translates between Chinese, English and more, naturally.'**
  String get botsTemplateTranslatorDescription;

  /// No description provided for @botsTemplateTranslatorStarter1.
  ///
  /// In en, this message translates to:
  /// **'Translate this into English'**
  String get botsTemplateTranslatorStarter1;

  /// No description provided for @botsTemplateTranslatorStarter2.
  ///
  /// In en, this message translates to:
  /// **'Make this sound natural in Chinese'**
  String get botsTemplateTranslatorStarter2;

  /// No description provided for @botsTemplateTranslatorStarter3.
  ///
  /// In en, this message translates to:
  /// **'Translate and keep the formatting'**
  String get botsTemplateTranslatorStarter3;

  /// No description provided for @botsTemplateSeoName.
  ///
  /// In en, this message translates to:
  /// **'SEO coach'**
  String get botsTemplateSeoName;

  /// No description provided for @botsTemplateSeoDescription.
  ///
  /// In en, this message translates to:
  /// **'Grows your search traffic with audits, keywords and briefs.'**
  String get botsTemplateSeoDescription;

  /// No description provided for @botsTemplateSeoStarter1.
  ///
  /// In en, this message translates to:
  /// **'Audit my homepage for SEO'**
  String get botsTemplateSeoStarter1;

  /// No description provided for @botsTemplateSeoStarter2.
  ///
  /// In en, this message translates to:
  /// **'Find 5 keywords I can win'**
  String get botsTemplateSeoStarter2;

  /// No description provided for @botsTemplateSeoStarter3.
  ///
  /// In en, this message translates to:
  /// **'Write a brief for my next blog post'**
  String get botsTemplateSeoStarter3;

  /// No description provided for @botsTemplateSeoRoutineWeeklyAudit.
  ///
  /// In en, this message translates to:
  /// **'Weekly SEO check, Mondays at 9:00'**
  String get botsTemplateSeoRoutineWeeklyAudit;

  /// No description provided for @botsTemplateSeoRoutineNameWeeklyAudit.
  ///
  /// In en, this message translates to:
  /// **'Weekly SEO check'**
  String get botsTemplateSeoRoutineNameWeeklyAudit;

  /// No description provided for @botsTemplateSeoRoutineWeeklyBriefs.
  ///
  /// In en, this message translates to:
  /// **'Two content briefs, Fridays at 10:00'**
  String get botsTemplateSeoRoutineWeeklyBriefs;

  /// No description provided for @botsTemplateSeoRoutineNameWeeklyBriefs.
  ///
  /// In en, this message translates to:
  /// **'Content briefs'**
  String get botsTemplateSeoRoutineNameWeeklyBriefs;

  /// No description provided for @botsTemplateGrowthName.
  ///
  /// In en, this message translates to:
  /// **'Growth marketer'**
  String get botsTemplateGrowthName;

  /// No description provided for @botsTemplateGrowthDescription.
  ///
  /// In en, this message translates to:
  /// **'Plans posts, emails and experiments that bring in customers.'**
  String get botsTemplateGrowthDescription;

  /// No description provided for @botsTemplateGrowthStarter1.
  ///
  /// In en, this message translates to:
  /// **'Plan this week\'s posts'**
  String get botsTemplateGrowthStarter1;

  /// No description provided for @botsTemplateGrowthStarter2.
  ///
  /// In en, this message translates to:
  /// **'Write a launch email'**
  String get botsTemplateGrowthStarter2;

  /// No description provided for @botsTemplateGrowthStarter3.
  ///
  /// In en, this message translates to:
  /// **'Give me three cheap growth experiments'**
  String get botsTemplateGrowthStarter3;

  /// No description provided for @botsTemplateGrowthRoutineWeeklyPlan.
  ///
  /// In en, this message translates to:
  /// **'Weekly marketing plan, Mondays at 10:00'**
  String get botsTemplateGrowthRoutineWeeklyPlan;

  /// No description provided for @botsTemplateGrowthRoutineNameWeeklyPlan.
  ///
  /// In en, this message translates to:
  /// **'Weekly marketing plan'**
  String get botsTemplateGrowthRoutineNameWeeklyPlan;

  /// No description provided for @botsTemplateGrowthRoutineWeeklyResults.
  ///
  /// In en, this message translates to:
  /// **'Weekly results recap, Fridays at 16:00'**
  String get botsTemplateGrowthRoutineWeeklyResults;

  /// No description provided for @botsTemplateGrowthRoutineNameWeeklyResults.
  ///
  /// In en, this message translates to:
  /// **'Weekly results recap'**
  String get botsTemplateGrowthRoutineNameWeeklyResults;

  /// No description provided for @botsTemplateSalesName.
  ///
  /// In en, this message translates to:
  /// **'Sales assistant'**
  String get botsTemplateSalesName;

  /// No description provided for @botsTemplateSalesDescription.
  ///
  /// In en, this message translates to:
  /// **'Researches leads, drafts outreach and keeps follow-ups on time.'**
  String get botsTemplateSalesDescription;

  /// No description provided for @botsTemplateSalesStarter1.
  ///
  /// In en, this message translates to:
  /// **'Research this company before my call'**
  String get botsTemplateSalesStarter1;

  /// No description provided for @botsTemplateSalesStarter2.
  ///
  /// In en, this message translates to:
  /// **'Draft a cold email for my product'**
  String get botsTemplateSalesStarter2;

  /// No description provided for @botsTemplateSalesStarter3.
  ///
  /// In en, this message translates to:
  /// **'Who should I follow up with today?'**
  String get botsTemplateSalesStarter3;

  /// No description provided for @botsTemplateSalesRoutineDailyFollowUps.
  ///
  /// In en, this message translates to:
  /// **'Follow-up drafts, weekdays at 8:30'**
  String get botsTemplateSalesRoutineDailyFollowUps;

  /// No description provided for @botsTemplateSalesRoutineNameDailyFollowUps.
  ///
  /// In en, this message translates to:
  /// **'Follow-up drafts'**
  String get botsTemplateSalesRoutineNameDailyFollowUps;

  /// No description provided for @botsTemplateMoneyName.
  ///
  /// In en, this message translates to:
  /// **'Money manager'**
  String get botsTemplateMoneyName;

  /// No description provided for @botsTemplateMoneyDescription.
  ///
  /// In en, this message translates to:
  /// **'Watches sales, payments and invoices, and flags what needs you.'**
  String get botsTemplateMoneyDescription;

  /// No description provided for @botsTemplateMoneyStarter1.
  ///
  /// In en, this message translates to:
  /// **'How were sales last week?'**
  String get botsTemplateMoneyStarter1;

  /// No description provided for @botsTemplateMoneyStarter2.
  ///
  /// In en, this message translates to:
  /// **'List my unpaid invoices'**
  String get botsTemplateMoneyStarter2;

  /// No description provided for @botsTemplateMoneyStarter3.
  ///
  /// In en, this message translates to:
  /// **'Which customers stopped buying?'**
  String get botsTemplateMoneyStarter3;

  /// No description provided for @botsTemplateMoneyRoutineDailyDigest.
  ///
  /// In en, this message translates to:
  /// **'Money digest, daily at 8:00'**
  String get botsTemplateMoneyRoutineDailyDigest;

  /// No description provided for @botsTemplateMoneyRoutineNameDailyDigest.
  ///
  /// In en, this message translates to:
  /// **'Money digest'**
  String get botsTemplateMoneyRoutineNameDailyDigest;

  /// No description provided for @botsTemplateMoneyRoutineWeeklyUnpaid.
  ///
  /// In en, this message translates to:
  /// **'Unpaid invoices, Fridays at 16:00'**
  String get botsTemplateMoneyRoutineWeeklyUnpaid;

  /// No description provided for @botsTemplateMoneyRoutineNameWeeklyUnpaid.
  ///
  /// In en, this message translates to:
  /// **'Unpaid invoices'**
  String get botsTemplateMoneyRoutineNameWeeklyUnpaid;

  /// No description provided for @chatsFilterAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get chatsFilterAll;

  /// No description provided for @chatsEmptyRunning.
  ///
  /// In en, this message translates to:
  /// **'Nothing is running right now.'**
  String get chatsEmptyRunning;

  /// No description provided for @chatsEmptyNeedsYou.
  ///
  /// In en, this message translates to:
  /// **'Nothing is waiting on you.'**
  String get chatsEmptyNeedsYou;

  /// No description provided for @chatsFilterYourTurn.
  ///
  /// In en, this message translates to:
  /// **'Your turn'**
  String get chatsFilterYourTurn;

  /// No description provided for @chatsFilterWorking.
  ///
  /// In en, this message translates to:
  /// **'Working'**
  String get chatsFilterWorking;

  /// No description provided for @chatsFilterToCheck.
  ///
  /// In en, this message translates to:
  /// **'To check'**
  String get chatsFilterToCheck;

  /// No description provided for @chatsViewSimple.
  ///
  /// In en, this message translates to:
  /// **'Simple'**
  String get chatsViewSimple;

  /// No description provided for @chatsViewDetailed.
  ///
  /// In en, this message translates to:
  /// **'Detailed'**
  String get chatsViewDetailed;

  /// No description provided for @chatsSectionNow.
  ///
  /// In en, this message translates to:
  /// **'Now'**
  String get chatsSectionNow;

  /// No description provided for @chatsSectionRecent.
  ///
  /// In en, this message translates to:
  /// **'Recent'**
  String get chatsSectionRecent;

  /// No description provided for @chatsFinished.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 finished} other{{count} finished}}'**
  String chatsFinished(int count);

  /// No description provided for @chatsApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get chatsApprove;

  /// No description provided for @chatsAskWhy.
  ///
  /// In en, this message translates to:
  /// **'Ask why'**
  String get chatsAskWhy;

  /// No description provided for @chatsOpenChat.
  ///
  /// In en, this message translates to:
  /// **'Open chat'**
  String get chatsOpenChat;

  /// No description provided for @chatsReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get chatsReady;

  /// No description provided for @chatsAgentWorking.
  ///
  /// In en, this message translates to:
  /// **'{agent} is working'**
  String chatsAgentWorking(String agent);

  /// No description provided for @chatsAskAgent.
  ///
  /// In en, this message translates to:
  /// **'Ask {agent} to…'**
  String chatsAskAgent(String agent);

  /// No description provided for @chatsEmptyToCheck.
  ///
  /// In en, this message translates to:
  /// **'Nothing to check yet.'**
  String get chatsEmptyToCheck;

  /// No description provided for @chatsStartersTitle.
  ///
  /// In en, this message translates to:
  /// **'Try one'**
  String get chatsStartersTitle;

  /// No description provided for @chatsStarterTests.
  ///
  /// In en, this message translates to:
  /// **'Run the tests and fix what fails'**
  String get chatsStarterTests;

  /// No description provided for @chatsStarterChanges.
  ///
  /// In en, this message translates to:
  /// **'Review my uncommitted changes'**
  String get chatsStarterChanges;

  /// No description provided for @chatsStarterExplain.
  ///
  /// In en, this message translates to:
  /// **'Explain how this project is put together'**
  String get chatsStarterExplain;

  /// No description provided for @chatsStarterReleaseNotes.
  ///
  /// In en, this message translates to:
  /// **'Write release notes from recent commits'**
  String get chatsStarterReleaseNotes;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>[
    'en',
    'es',
    'fr',
    'ja',
    'ko',
    'zh',
  ].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when language+script codes are specified.
  switch (locale.languageCode) {
    case 'zh':
      {
        switch (locale.scriptCode) {
          case 'Hant':
            return AppLocalizationsZhHant();
        }
        break;
      }
  }

  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'es':
      return AppLocalizationsEs();
    case 'fr':
      return AppLocalizationsFr();
    case 'ja':
      return AppLocalizationsJa();
    case 'ko':
      return AppLocalizationsKo();
    case 'zh':
      return AppLocalizationsZh();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
