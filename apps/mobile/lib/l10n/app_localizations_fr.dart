// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AppLocalizationsFr extends AppLocalizations {
  AppLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appName => 'DJL';

  @override
  String get commonCancel => 'Annuler';

  @override
  String get commonTryAgain => 'Réessayer';

  @override
  String get chatUiAccessAskTitle => 'Demander l’approbation';

  @override
  String get chatUiAccessAskDetail =>
      'Toujours demander avant de modifier des fichiers externes ou d’utiliser Internet';

  @override
  String get chatUiAccessAutoTitle => 'Approuver pour moi';

  @override
  String get chatUiAccessAutoDetail =>
      'Ne demander que pour les actions jugées potentiellement risquées';

  @override
  String get chatUiAccessFullTitle => 'Accès complet';

  @override
  String get chatUiAccessFullDetail =>
      'Accès complet à l’ordinateur (risque élevé)';

  @override
  String get chatUiAccessHint =>
      'Modifie la façon dont Codex demande l’autorisation';

  @override
  String get chatUiAccessFullConfirmTitle =>
      'Autoriser l’accès complet à l’ordinateur ?';

  @override
  String get chatUiAccessFullConfirmBody =>
      'L’agent pourra modifier des fichiers et exécuter des commandes hors de l’espace de travail sans demander d’approbation.';

  @override
  String get chatUiAccessFullConfirm => 'Autoriser l’accès complet';

  @override
  String get chatUiAttentionNoMatches => 'Aucun élément correspondant';

  @override
  String get chatUiAttentionAllCaughtUp => 'Vous êtes à jour';

  @override
  String get chatUiAttentionNoMatchesHint =>
      'Essayez un autre projet, une autre discussion ou un autre statut.';

  @override
  String get chatUiAttentionEmptyHint =>
      'Les approbations, les questions des agents, les exécutions en échec et le travail terminé apparaîtront ici.';

  @override
  String get chatUiAttentionNeedsYou => 'VOUS ATTEND';

  @override
  String get chatUiAttentionReadyToReview => 'PRÊT À VÉRIFIER';

  @override
  String get chatUiAgoNow => 'à l’instant';

  @override
  String chatUiAgoMinutes(int minutes) {
    return 'il y a $minutes min';
  }

  @override
  String chatUiAgoHours(int hours) {
    return 'il y a $hours h';
  }

  @override
  String chatUiAgoDays(int days) {
    return 'il y a $days j';
  }

  @override
  String get chatUiAttentionTitle => 'À traiter';

  @override
  String get chatUiAttentionConnectionChanged =>
      'La connexion a changé. Revenez en arrière pour rouvrir « À traiter ».';

  @override
  String get chatUiAttentionSearch => 'Rechercher dans « À traiter »';

  @override
  String get appSavedConnectionsUnreadable =>
      'Impossible de lire les connexions enregistrées. Elles ont été conservées.';

  @override
  String get appRestoreMacsFailed =>
      'Impossible de restaurer les ordinateurs enregistrés. Déverrouillez votre appareil et réessayez.';

  @override
  String get appLinkedConversationFailed =>
      'Impossible d’ouvrir la discussion liée. Vérifiez votre connexion et réessayez.';

  @override
  String get appLinkedAccountUnavailable =>
      'Les informations du compte ne sont pas encore disponibles. Réessayez d’ouvrir la discussion liée une fois chargées.';

  @override
  String get appAccountStillLoading =>
      'Les informations du compte sont en cours de chargement. Veuillez réessayer.';

  @override
  String get appRenameChat => 'Renommer la discussion';

  @override
  String get appRenameChatPlaceholder => 'Titre';

  @override
  String get appSave => 'Enregistrer';

  @override
  String get appOpenNavigation => 'Ouvrir la navigation';

  @override
  String get appAccountUnavailable =>
      'Les informations du compte ne sont pas disponibles.';

  @override
  String get appRetryAccount => 'Recharger le compte';

  @override
  String get appImages => 'Images';

  @override
  String get appNotifications => 'Notifications';

  @override
  String get appRetryLinkedConversation => 'Rouvrir la discussion liée';

  @override
  String get coreBack => 'Retour';

  @override
  String get coreMenu => 'Menu';

  @override
  String get coreChatActions => 'Actions de la discussion';

  @override
  String get coreSessionEnded =>
      'Votre session a expiré. Veuillez vous reconnecter.';

  @override
  String coreCloudRequestFailed(int status) {
    return 'La requête DJL Cloud a échoué ($status).';
  }

  @override
  String get coreAccountChanged => 'Le compte a changé.';

  @override
  String get corePleaseSignIn => 'Veuillez vous connecter.';

  @override
  String get coreNoAccessToken => 'DJL Cloud n’a renvoyé aucun jeton d’accès.';

  @override
  String get coreCloudTimeout => 'DJL Cloud a mis trop de temps à répondre.';

  @override
  String get coreCloudUnreachable =>
      'Impossible de joindre DJL Cloud. Vérifiez votre connexion.';

  @override
  String get corePleaseSignInAgain => 'Veuillez vous reconnecter.';

  @override
  String get coreInvalidPushRegistration =>
      'Inscription aux notifications non valide.';

  @override
  String get corePushNotAcknowledged => 'L’inscription n’a pas été confirmée.';

  @override
  String get coreCloudResponseUnreadable =>
      'Cette version n’a pas pu lire la réponse de DJL Cloud.';

  @override
  String get coreInvalidDesktopEnvelope =>
      'Message de l’ordinateur non valide ou rejoué.';

  @override
  String get coreDesktopMessageUnauthenticated =>
      'Impossible d’authentifier le message de l’ordinateur.';

  @override
  String get gitThreadChangedReopenAction =>
      'L’activité de la discussion a changé. Relancez cette action de branche ou d’arbre de travail.';

  @override
  String get gitWaitForThread =>
      'Attendez la fin de cette discussion avant de changer de branche ou d’arbre de travail.';

  @override
  String get gitWaitForOperation =>
      'Attendez la fin de l’opération Git en cours avant de changer de branche ou d’arbre de travail.';

  @override
  String get gitNotRepositorySentence => 'Ce dossier n’est pas un dépôt Git.';

  @override
  String get gitNotRepository => 'Ce dossier n’est pas un dépôt Git';

  @override
  String get gitNoLongerRepository =>
      'Ce dossier n’est plus un dépôt Git. Actualisez avant de créer une branche ou un arbre de travail.';

  @override
  String get gitContinue => 'Continuer';

  @override
  String get gitOk => 'OK';

  @override
  String get gitCreate => 'Créer';

  @override
  String get gitClose => 'Fermer';

  @override
  String get gitDone => 'Terminé';

  @override
  String get gitGenerating => 'Génération…';

  @override
  String get gitGenerateMessage => 'Générer le message';

  @override
  String get gitCommitAllTitle => 'Valider toutes les modifications';

  @override
  String get gitCommitPublishTitle => 'Valider et publier les modifications';

  @override
  String get gitCommitMessageLabel => 'Message de commit';

  @override
  String get gitPublishBranchTitle => 'Publier cette branche ?';

  @override
  String get gitPublishCommitPushBody =>
      'Valider toutes les modifications et pousser cette branche vers son dépôt distant.';

  @override
  String get gitPublishFeatureBranchPrBody =>
      'Préparer une branche de fonctionnalité, valider toutes les modifications, pousser la branche et créer une pull request sur GitHub.';

  @override
  String get gitPublishCommitPrBody =>
      'Valider toutes les modifications, pousser la branche et créer une pull request sur GitHub.';

  @override
  String get gitCommitCreateSwitch => 'Valider, créer et basculer';

  @override
  String get gitCreateManagedWorktree => 'Créer un arbre de travail géré';

  @override
  String get gitCreateWorktree => 'Créer un arbre de travail';

  @override
  String get gitBranchName => 'Nom de la branche';

  @override
  String get gitBaseBranch => 'Branche de base';

  @override
  String get gitMoveCurrentChanges => 'Déplacer les modifications';

  @override
  String get gitCopyCurrentChanges => 'Copier les modifications';

  @override
  String get gitLeaveChangesHere => 'Laisser les modifications ici';

  @override
  String get gitInitializeTitle => 'Initialiser Git ?';

  @override
  String get gitInitializeBody =>
      'Créer un dépôt Git dans cet espace de travail.';

  @override
  String get gitPushTitle => 'Pousser la branche ?';

  @override
  String get gitPushBody =>
      'Pousser les modifications validées vers le dépôt distant configuré.';

  @override
  String get gitLocalChangesNeedAttention =>
      'Des modifications locales demandent votre attention';

  @override
  String get gitUpdateRepositoryTitle => 'Mettre à jour le dépôt ?';

  @override
  String get gitDirtyAndBehindBody =>
      'Vous avez des modifications locales et la branche distante a avancé. Ne récupérez avec rebase que si vous êtes prêt à réconcilier ces modifications.';

  @override
  String get gitPullBody =>
      'Récupérer les commits distants dans cette branche.';

  @override
  String get gitPullAndRebase => 'Récupérer et rebaser';

  @override
  String get gitUpdate => 'Mettre à jour';

  @override
  String get gitTransferChangesTitle => 'Transférer les modifications';

  @override
  String get gitTargetWorkspacePath => 'Chemin de l’espace de travail cible';

  @override
  String get gitRemoveWorktreeTitle => 'Supprimer cet arbre de travail ?';

  @override
  String get gitRemoveWorktreeBody =>
      'Supprimer l’arbre de travail géré de cette branche. L’ordinateur refusera de supprimer la copie de travail principale.';

  @override
  String get gitDiscardTitle => 'Abandonner les modifications locales ?';

  @override
  String get gitDiscardBody =>
      'Abandonner les modifications locales des fichiers et réinitialiser cette branche sur sa version distante.';

  @override
  String get gitPrDraftTitle => 'Brouillon de pull request';

  @override
  String get gitCopyDraft => 'Copier le brouillon';

  @override
  String get gitCreatePrTitle => 'Créer une pull request ?';

  @override
  String get gitCreatePrBody =>
      'L’ordinateur poussera cette branche si nécessaire, générera un titre et une description à partir des modifications validées, puis créera la pull request sur GitHub.';

  @override
  String get gitNoChangesToShow => 'Aucune modification du dépôt à afficher.';

  @override
  String get gitBranchSwitchFailed => 'Échec du changement de branche';

  @override
  String get gitBranchOpenElsewhere =>
      'Impossible de changer de branche : elle est déjà ouverte dans un autre arbre de travail.';

  @override
  String get gitErrorTitle => 'Erreur Git';

  @override
  String get gitOpenPr => 'Ouvrir la PR';

  @override
  String get gitLoadingChanges => 'Chargement des modifications';

  @override
  String get gitLoadingChangesEllipsis => 'Chargement des modifications…';

  @override
  String get gitChangesUnavailable => 'Modifications indisponibles';

  @override
  String get gitNoChanges => 'Aucune modification';

  @override
  String get gitDesktopChanged =>
      'L’ordinateur connecté a changé. Rouvrez Git depuis son espace de travail.';

  @override
  String get gitChooseWorkspace =>
      'Choisissez un espace de travail sur l’ordinateur avant d’utiliser Git.';

  @override
  String get gitWorking => 'En cours…';

  @override
  String get gitRetryStatus => 'Recharger l’état Git';

  @override
  String get gitWorktreeUnavailable => 'Arbre de travail indisponible';

  @override
  String get gitActionsLabel => 'Actions Git';

  @override
  String get gitRefreshStatus => 'Actualiser l’état Git';

  @override
  String get gitShowMenu => 'Afficher le menu';

  @override
  String get gitInitializeRepository => 'Initialiser le dépôt';

  @override
  String get gitCreateBranch => 'Créer une branche';

  @override
  String get gitTransferToWorkspace =>
      'Transférer les modifications vers l’espace de travail';

  @override
  String get gitRemoveManagedWorktree => 'Supprimer l’arbre de travail géré';

  @override
  String get gitGeneratePrDraft => 'Générer un brouillon de PR';

  @override
  String get gitCreatePullRequest => 'Créer une pull request';

  @override
  String get gitCommitAndPushMenu => 'Valider et pousser';

  @override
  String get gitCommitPushCreatePrMenu => 'Valider, pousser et créer une PR';

  @override
  String get gitDiscardAndReset =>
      'Abandonner et revenir à la version distante';

  @override
  String get gitWorktreeReady => 'Arbre de travail prêt';

  @override
  String get gitOpenChat => 'Ouvrir la discussion';

  @override
  String get gitOpenPullRequest => 'Ouvrir la pull request';

  @override
  String get gitDetachedHead => 'HEAD détachée';

  @override
  String get gitNoUpstream => 'Aucune branche amont';

  @override
  String gitAheadBehind(int ahead, int behind) {
    return '$ahead en avance · $behind en retard';
  }

  @override
  String get gitCommitChanges => 'Valider les modifications';

  @override
  String get gitPush => 'Pousser';

  @override
  String get gitPullTitle => 'Récupérer les modifications ?';

  @override
  String get gitPull => 'Récupérer';

  @override
  String get gitViewDiff => 'Voir les différences';

  @override
  String get gitCurrentBranch => 'Branche actuelle';

  @override
  String get gitBranchFallback => 'Branche';

  @override
  String get gitWriterModel => 'Modèle de rédaction Git';

  @override
  String get gitConnectCodexModel =>
      'Connectez un modèle Codex sur votre ordinateur pour générer les messages de commit et les brouillons de PR.';

  @override
  String gitChangedFilesCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count fichiers modifiés',
      one: '$count fichier modifié',
    );
    return '$_temp0';
  }

  @override
  String get gitActionInitialize => 'Initialiser Git';

  @override
  String get gitActionChanges => 'Modifications';

  @override
  String get gitActionCommit => 'Valider';

  @override
  String get gitActionCommitAndPush => 'Valider et pousser';

  @override
  String get gitActionCommitPushPr => 'Valider, pousser et PR';

  @override
  String get gitActionCreatePr => 'Créer une PR';

  @override
  String get gitSectionSetup => 'Configuration';

  @override
  String get gitSectionWrite => 'Écriture';

  @override
  String get gitStatusNotInitialized => 'Git n’est pas initialisé';

  @override
  String get gitStatusUpToDate => 'Dépôt à jour';

  @override
  String get gitStatusAheadOnly => 'Branche locale en avance sur la distante';

  @override
  String get gitStatusBehindOnly => 'Branche distante en avance sur la locale';

  @override
  String get gitStatusDiverged => 'Les branches locale et distante ont divergé';

  @override
  String get gitStatusDirty =>
      'Le dépôt local contient des modifications non validées';

  @override
  String get gitStatusDirtyAndBehind =>
      'Modifications locales présentes et branche distante en avance';

  @override
  String get gitStatusNoUpstream => 'Branche pas encore publiée';

  @override
  String get gitStatusDetachedHead => 'Branche actuelle indisponible';

  @override
  String get gitStatusUnavailable => 'État du dépôt indisponible';

  @override
  String gitReviewLocalCommits(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count commits locaux',
      one: '$count commit local',
    );
    return '$_temp0';
  }

  @override
  String get gitReviewTheCurrentBranch => 'la branche actuelle';

  @override
  String gitReviewCreatingFrom(String name, String source) {
    return 'Vous créez « $name » à partir de $source. Emportez vos modifications locales sur la nouvelle branche, ou validez d’abord puis créez et basculez.';
  }

  @override
  String gitReviewCommitsStayPrefix(
    String base,
    String commits,
    String message,
  ) {
    return '$base contient déjà $commits absents du dépôt distant. Ces commits restent dans l’historique de $base. $message';
  }

  @override
  String get gitReviewFilesWithChanges =>
      'Fichiers avec des modifications locales :';

  @override
  String gitReviewMoreFiles(int count) {
    return '+$count autres fichiers';
  }

  @override
  String gitReviewBringChangesTitle(String name) {
    return 'Emporter les modifications locales sur « $name » ?';
  }

  @override
  String get gitReviewCarryToNewBranch => 'Emporter sur la nouvelle branche';

  @override
  String gitReviewCommitsStayTitle(String base) {
    return 'Les commits locaux restent sur $base';
  }

  @override
  String gitReviewBranchCommitsStay(String base, String commits, String name) {
    return '$base contient déjà $commits absents du dépôt distant. Créer « $name » maintenant fait partir la nouvelle branche du HEAD actuel, mais ces commits restent dans l’historique de $base.';
  }

  @override
  String get gitReviewCreateAnyway => 'Créer quand même';

  @override
  String get gitReviewManagedWorktreeNoun => 'un arbre de travail géré';

  @override
  String gitReviewQuotedName(String name) {
    return '« $name »';
  }

  @override
  String get gitReviewCopyTitle =>
      'Copier les modifications locales de la branche actuelle';

  @override
  String get gitReviewMoveTitle =>
      'Déplacer les modifications locales de la branche actuelle';

  @override
  String get gitReviewVerbCopy => 'copier';

  @override
  String get gitReviewVerbMove => 'déplacer';

  @override
  String gitReviewOnlyCurrentBranch(
    String target,
    String verb,
    String current,
  ) {
    return 'La création de $target ne peut $verb des modifications locales que depuis la branche actuelle. Choisissez « $current » comme branche de base ou nettoyez les modifications locales avant de créer l’arbre de travail.';
  }

  @override
  String gitReviewCopiedInto(String worktree) {
    return ' Les modifications locales seront aussi copiées dans $worktree ; les fichiers ignorés restent ici.';
  }

  @override
  String gitReviewMovedInto(String worktree) {
    return ' Les modifications locales seront déplacées dans $worktree ; les fichiers ignorés restent ici.';
  }

  @override
  String get gitReviewTheManagedWorktree => 'l’arbre de travail géré';

  @override
  String get gitReviewTheNewWorktree => 'le nouvel arbre de travail';

  @override
  String gitReviewWorktreeCommitsStay(
    String base,
    String commits,
    String target,
    String from,
    String suffix,
  ) {
    return '$base contient déjà $commits absents du dépôt distant. Créer $target depuis $from part du HEAD actuel, mais ces commits restent aussi dans l’historique de $base.$suffix';
  }

  @override
  String get gitBadgeOpenWorktree => 'Ouvrir l’arbre de travail';

  @override
  String get gitBadgeOpenElsewhere => 'Ouvert ailleurs';

  @override
  String get gitActionCompleted => 'Action Git terminée.';

  @override
  String gitActionFailed(String error) {
    return '$error Actualisez avant de relancer une action dont le résultat est inconnu.';
  }

  @override
  String get gitDismissMenu => 'Fermer le menu';

  @override
  String get gitDiffPatch => 'Patch';

  @override
  String gitDiffLine(int line) {
    return 'Ligne $line';
  }

  @override
  String gitDiffLines(int first, int last) {
    return 'Lignes $first à $last';
  }

  @override
  String get gitDismissBranchPicker => 'Fermer le sélecteur de branche';

  @override
  String get gitBadgeCurrent => 'Actuelle';

  @override
  String get gitBadgeDefault => 'Par défaut';

  @override
  String get gitCloseBranchPicker => 'Fermer le sélecteur de branche';

  @override
  String get gitBranchPickerStale =>
      'La discussion ou l’ordinateur a changé. Fermez puis rouvrez le sélecteur de branche.';

  @override
  String get gitSearchBranches => 'Rechercher une branche';

  @override
  String get gitClearBranchSearch => 'Effacer la recherche';

  @override
  String get gitBranches => 'Branches';

  @override
  String get gitNoBranchesFound => 'Aucune branche trouvée';

  @override
  String get gitNoBranchesHint =>
      'Essayez une autre recherche ou actualisez la liste des branches.';

  @override
  String gitCreateAndCheckout(String name) {
    return 'Créer et basculer sur « $name »';
  }

  @override
  String get gitNewBranchEllipsis => 'Nouvelle branche…';

  @override
  String get gitSwitching => 'Changement…';

  @override
  String get gitRefreshing => 'Actualisation…';

  @override
  String get gitReloadBranchList => 'Recharger la liste des branches';

  @override
  String get gitCloseWorktreeReview => 'Fermer l’aperçu de l’arbre de travail';

  @override
  String get gitHandoffTitle =>
      'Transférer la discussion vers un arbre de travail';

  @override
  String get gitForkTitle =>
      'Dupliquer la discussion dans un nouvel arbre de travail';

  @override
  String get gitHandoff => 'Transférer';

  @override
  String get gitFork => 'Dupliquer';

  @override
  String get gitHandoffMessage =>
      'Créer une branche dans un nouvel arbre de travail et basculer dessus pour continuer en parallèle. Le nom de la branche reçoit le préfixe djl/.';

  @override
  String get gitForkMessage =>
      'Créer une branche dans un nouvel arbre de travail et basculer dessus, puis dupliquer cette discussion dans cette copie sous forme de nouvelle discussion.';

  @override
  String get gitStartsFromBase => 'Part de cette branche de base.';

  @override
  String get gitLoadingWorktreeBranches =>
      'Chargement des branches de l’arbre de travail';

  @override
  String get gitPreparingWorktree => 'Préparation de l’arbre de travail';

  @override
  String get gitNewBranch => 'Nouvelle branche';

  @override
  String get gitNewBranchBody =>
      'La branche sera créée localement et activée. Les modifications non validées restent dans cette copie de travail.';

  @override
  String get gitThreadChangedReopenGit =>
      'L’activité de la discussion a changé. Fermez puis rouvrez cette action Git.';

  @override
  String get gitRepositoryChanges => 'Modifications du dépôt';

  @override
  String gitFilesChanged(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count fichiers modifiés',
      one: '$count fichier modifié',
    );
    return '$_temp0';
  }

  @override
  String get gitExpandAll => 'Tout déplier';

  @override
  String get gitCollapseAll => 'Tout replier';

  @override
  String gitPatchIndex(int index, int total) {
    return 'Patch $index sur $total';
  }

  @override
  String get chatUiComposerOptions => 'Options de saisie';

  @override
  String get chatUiStopDictation => 'Arrêter la dictée';

  @override
  String get chatUiStartDictation => 'Démarrer la dictée';

  @override
  String get chatUiResumeQueued => 'Reprendre les messages en attente';

  @override
  String get chatUiStopTurn => 'Arrêter la réponse';

  @override
  String get chatUiSendToDesktop => 'Envoyer à l’ordinateur';

  @override
  String get chatUiStartingRun => 'Démarrage';

  @override
  String get chatUiRemoveImage => 'Retirer l’image';

  @override
  String get chatUiAttachedImage => 'Image jointe';

  @override
  String chatUiDesktopImage(String source) {
    return 'Image de l’ordinateur : $source';
  }

  @override
  String get chatUiImagePreviewUnavailable => 'Aperçu de l’image indisponible';

  @override
  String get chatUiAddDesktopContext => 'Ajouter du contexte de l’ordinateur';

  @override
  String get chatUiEmptyGeneralTitle => 'Sur quoi travaillons-nous ?';

  @override
  String get chatUiEmptyFolderPrefix => 'Que faisons-nous dans ';

  @override
  String get chatUiEmptyFolderSuffix => ' ?';

  @override
  String get chatUiEmptyGreeting => 'Bonjour ! Comment puis-je vous aider ?';

  @override
  String get chatUiEncryptedCaption =>
      'Chats with your computer are end-to-end encrypted';

  @override
  String get chatUiUserMessage => 'Message de l’utilisateur';

  @override
  String get chatUiAssistantMessage => 'Message de l’assistant';

  @override
  String get chatUiThreadActions => 'Actions de la discussion';

  @override
  String get chatUiBranchesAndWorktrees => 'Branches et arbres de travail';

  @override
  String get chatUiGitActions => 'Actions Git';

  @override
  String get chatUiWorking => 'En cours…';

  @override
  String get chatUiThinking => 'Réflexion…';

  @override
  String get chatUiScrollToLatest => 'Aller au dernier message';

  @override
  String get chatUiSavedToPhotos => 'Enregistrée dans Photos.';

  @override
  String get chatUiShareImageFailed =>
      'Impossible de partager cette image. Veuillez réessayer.';

  @override
  String get chatUiSaveImageFailed =>
      'Impossible d’enregistrer cette image. Veuillez réessayer.';

  @override
  String get chatUiLoadImageFailed => 'Impossible de charger cette image.';

  @override
  String get chatUiRetry => 'Réessayer';

  @override
  String get chatUiImageReopenWorkspace =>
      'Reconnectez-vous ou rouvrez cette image depuis son espace de travail.';

  @override
  String get chatUiImageReopenChat =>
      'Rouvrez cette image depuis sa discussion jumelée.';

  @override
  String chatUiOpenImage(String name) {
    return 'Ouvrir l’image $name';
  }

  @override
  String get chatUiClose => 'Fermer';

  @override
  String get chatUiShare => 'Partager';

  @override
  String get chatUiSaveToPhotos => 'Enregistrer dans Photos';

  @override
  String get chatUiModelsGroup => 'Modèles';

  @override
  String get chatUiRefreshModels => 'Actualiser les modèles';

  @override
  String get chatUiDone => 'OK';

  @override
  String get chatUiLoadingModels => 'Chargement des modèles';

  @override
  String get chatUiNoModels => 'Aucun modèle disponible';

  @override
  String get chatUiNoModelsHint =>
      'Connectez un fournisseur dans DJL sur votre ordinateur, puis actualisez la liste des modèles.';

  @override
  String get chatUiNoMatchingModels => 'Aucun modèle correspondant';

  @override
  String get chatUiSearchModels => 'Rechercher un fournisseur ou un modèle';

  @override
  String get chatUiClearModelSearch => 'Effacer la recherche';

  @override
  String get chatUiNavCloudChat => 'Discussion Cloud';

  @override
  String get chatUiNavRemote => 'À distance';

  @override
  String get chatUiNavSearchFailed =>
      'Impossible de rechercher dans les discussions.';

  @override
  String get chatUiNavRetrySearch => 'Relancer la recherche';

  @override
  String get chatUiNavSearching => 'Recherche en cours…';

  @override
  String get chatUiNavPinned => 'Épinglées';

  @override
  String get chatUiNavPinnedEmpty =>
      'Gardez vos discussions favorites à portée de main.\nTouchez longuement une discussion pour l’épingler.';

  @override
  String get chatUiNavRecent => 'Discussions récentes';

  @override
  String get chatUiNavRecentEmpty => 'Vos discussions apparaîtront ici.';

  @override
  String get chatUiNoMatchingChats => 'Aucune discussion correspondante';

  @override
  String get chatUiCloseSearch => 'Fermer la recherche';

  @override
  String get chatUiSearchChats => 'Rechercher';

  @override
  String get chatUiChatButton => 'Discussion';

  @override
  String get chatUiNewChat => 'Nouvelle discussion';

  @override
  String get chatUiSettings => 'Paramètres';

  @override
  String get chatUiMoreActions => 'Plus d’actions';

  @override
  String get chatUiMenuNewChat => 'Nouvelle discussion';

  @override
  String get chatUiMenuQuickChat => 'Discussion rapide';

  @override
  String get chatUiMenuNewProject => 'Nouveau projet';

  @override
  String get chatUiMenuConnections => 'Connexions';

  @override
  String get chatUiMenuSecurePairing => 'Détails du jumelage sécurisé';

  @override
  String get chatUiMenuYourMac => 'Votre ordinateur';

  @override
  String get chatUiMenuActiveChats => 'Discussions actives';

  @override
  String get chatUiArchivedChats => 'Discussions archivées';

  @override
  String get chatUiMenuRefresh => 'Actualiser';

  @override
  String get chatUiMenuDisconnect => 'Se déconnecter';

  @override
  String get chatUiOpenNavigation => 'Ouvrir la navigation';

  @override
  String get chatUiSearchConversations => 'Rechercher dans les discussions';

  @override
  String get chatUiDismissSearch => 'Fermer la recherche';

  @override
  String get chatUiStatusConnecting => 'Connexion…';

  @override
  String get chatUiStatusDeviceOffline => 'Appareil hors ligne';

  @override
  String chatUiStatusDeviceOfflineSince(String time) {
    return 'En veille ou hors ligne depuis $time';
  }

  @override
  String get chatUiStatusOffline => 'Hors ligne';

  @override
  String chatUiConnectionStatus(String status) {
    return 'État de la connexion : $status';
  }

  @override
  String get chatUiGroups => 'Groupes';

  @override
  String get homeTabChats => 'Discussions';

  @override
  String get homeGreetingMorning => 'Bonjour';

  @override
  String get homeGreetingAfternoon => 'Bonjour';

  @override
  String get homeGreetingEvening => 'Bonsoir';

  @override
  String get chatUiExpandAll => 'Tout déplier';

  @override
  String get chatUiCollapseAll => 'Tout replier';

  @override
  String chatUiCollapseChildChats(String title) {
    return 'Replier les sous-discussions de $title';
  }

  @override
  String chatUiExpandChildChats(String title) {
    return 'Déplier les sous-discussions de $title';
  }

  @override
  String get chatUiDesktopChatActions =>
      'Actions de la discussion sur l’ordinateur';

  @override
  String get chatUiArchiveProject => 'Archiver le projet';

  @override
  String get chatUiRemoveFromPhone => 'Retirer du téléphone';

  @override
  String chatUiArchiveProjectTitle(String name) {
    return 'Archiver « $name » ?';
  }

  @override
  String get chatUiArchiveProjectBody =>
      'Toutes les discussions actives de ce projet seront archivées.';

  @override
  String chatUiRemoveProjectTitle(String name) {
    return 'Retirer « $name » de ce téléphone ?';
  }

  @override
  String get chatUiRemoveProjectBody =>
      'Les discussions de ce projet seront supprimées uniquement de DJL sur ce téléphone. Rien n’est supprimé de votre ordinateur ni de l’observateur Codex.';

  @override
  String chatUiExpandProject(String name) {
    return 'Déplier le projet $name';
  }

  @override
  String chatUiCollapseProject(String name) {
    return 'Replier le projet $name';
  }

  @override
  String chatUiNewChatIn(String name) {
    return 'Nouvelle discussion dans $name';
  }

  @override
  String get chatUiNewGroup => 'Nouveau groupe';

  @override
  String get chatUiGroupButton => 'Groupe';

  @override
  String get chatUiOfflineSavedChats => 'Hors ligne · discussions enregistrées';

  @override
  String get chatUiReconnect => 'Reconnecter';

  @override
  String get chatUiNoMatchingChatsPeriod => 'Aucune discussion correspondante.';

  @override
  String get chatUiNoStudioThreads => 'Aucune discussion Travail';

  @override
  String get chatUiNoProjectChats => 'Aucune discussion Code';

  @override
  String get desktopAttentionApproval => 'Approbation requise';

  @override
  String get desktopAttentionQuestion => 'L’agent a une question';

  @override
  String get desktopAttentionFailedRun => 'Échec de l’exécution';

  @override
  String get desktopAttentionBlockedGoal => 'Objectif à vérifier';

  @override
  String get desktopAttentionCompletedRun => 'Prêt à vérifier';

  @override
  String get desktopFailurePermission =>
      'Vérifiez l’accès demandé ou changez le mode d’accès de cette discussion, puis relancez l’exécution.';

  @override
  String get desktopFailureSignIn =>
      'Reconnectez-vous sur votre ordinateur, puis relancez l’exécution.';

  @override
  String get desktopFailureTimeout =>
      'Vérifiez la connexion à l’ordinateur, puis relancez l’exécution.';

  @override
  String get desktopFailureNetwork =>
      'Vérifiez que l’ordinateur et le relais sont en ligne, puis relancez l’exécution.';

  @override
  String get desktopFailureCheck =>
      'Ouvrez la discussion pour examiner la vérification en échec, corrigez-la et réessayez.';

  @override
  String get desktopFailureGeneric =>
      'Ouvrez la discussion pour revoir la dernière étape, corrigez le problème et réessayez.';

  @override
  String desktopAttentionAllowCommand(String command) {
    return 'Autoriser Codex à exécuter « $command » ?';
  }

  @override
  String get desktopAttentionAwaitingPermission =>
      'Codex attend votre autorisation pour continuer.';

  @override
  String get desktopAttentionAnswerAgent =>
      'Ouvrez la discussion pour répondre à l’agent.';

  @override
  String get desktopGoalBlocked =>
      'L’objectif est bloqué. Ouvrez la discussion pour voir ce dont l’agent a besoin.';

  @override
  String get desktopGoalUsageLimited =>
      'Les limites d’utilisation ont mis cet objectif en pause. Relisez la discussion avant de le reprendre.';

  @override
  String get desktopGoalBudgetLimited =>
      'L’objectif a atteint son budget. Examinez le résultat avant de décider de la suite.';

  @override
  String get desktopRunFinishedReview =>
      'L’exécution est terminée. Examinez le résultat et les fichiers modifiés avant de continuer.';

  @override
  String get desktopScopeStudio => 'Travail';

  @override
  String get desktopScopeProjects => 'Code';

  @override
  String get desktopNoProject => 'Sans projet';

  @override
  String get desktopGroupPinned => 'Épinglées';

  @override
  String get desktopUntitledChat => 'Discussion sans titre';

  @override
  String get desktopComposerTooManyImages =>
      'Choisissez quatre images au maximum.';

  @override
  String get desktopContextIncomplete =>
      'Un contexte sélectionné est incomplet. Retirez-le et sélectionnez-le à nouveau.';

  @override
  String get desktopApproveForMeUnsupported =>
      '« Approuver pour moi » n’est pas pris en charge par cet environnement. Mettez à jour Codex sur votre ordinateur et réessayez.';

  @override
  String get desktopEnterChatName => 'Saisissez un nom de discussion.';

  @override
  String get desktopContextPickerStale =>
      'L’ordinateur connecté a changé. Rouvrez le sélecteur de contexte.';

  @override
  String get desktopNoSkillList =>
      'L’ordinateur n’a renvoyé aucune liste de compétences.';

  @override
  String get desktopNoPluginList =>
      'L’ordinateur n’a renvoyé aucune liste de plugins.';

  @override
  String get desktopNoFileMatches =>
      'L’ordinateur n’a renvoyé aucun fichier correspondant.';

  @override
  String get desktopPairedDisconnectedOrChanged =>
      'L’ordinateur jumelé est déconnecté ou a changé.';

  @override
  String get desktopPairedChangedRefreshOverview =>
      'L’ordinateur jumelé a changé. Actualisez sa vue d’ensemble.';

  @override
  String get desktopPairedChangedRefreshChats =>
      'L’ordinateur jumelé a changé. Actualisez ses discussions.';

  @override
  String get desktopIdentityMismatch =>
      'L’identité de l’ordinateur ou le protocole sécurisé ne correspond pas au jumelage.';

  @override
  String get desktopHandshakeUnverified =>
      'Impossible de vérifier la signature de l’échange sécurisé avec l’ordinateur.';

  @override
  String get desktopHandshakeTimedOut =>
      'L’échange sécurisé avec l’ordinateur a expiré.';

  @override
  String get desktopSecureConnectionRefused =>
      'L’ordinateur a refusé la connexion sécurisée.';

  @override
  String get desktopHandshakeInterrupted =>
      'Connexion à l’ordinateur interrompue pendant l’échange sécurisé.';

  @override
  String get desktopSecureConnectionRejected =>
      'Connexion sécurisée à l’ordinateur refusée.';

  @override
  String get desktopInvalidFrame => 'Trame de l’ordinateur non valide.';

  @override
  String get desktopSecureTransportFailed =>
      'Échec du transport sécurisé avec l’ordinateur.';

  @override
  String get desktopUnencryptedRejected =>
      'Le trafic non chiffré de l’ordinateur a été rejeté.';

  @override
  String get desktopPayloadDecodeFailed =>
      'Impossible de décoder une partie des données de l’ordinateur.';

  @override
  String get desktopRequestFailed => 'La requête à l’ordinateur a échoué.';

  @override
  String get desktopIsDisconnected => 'L’ordinateur est déconnecté.';

  @override
  String get desktopConnectionChanged =>
      'La connexion à l’ordinateur a changé.';

  @override
  String get desktopRequestTimedOut =>
      'La requête à l’ordinateur a expiré. Son résultat est inconnu ; actualisez avant de réessayer.';

  @override
  String get desktopDisconnectedRefresh =>
      'Ordinateur déconnecté ; actualisez avant de relancer une action.';

  @override
  String get desktopVerifiedHostRequired =>
      'Un hôte vérifié enregistré est requis.';

  @override
  String get desktopResponseFailed =>
      'L’ordinateur n’a pas pu terminer cette réponse. Vérifiez les paramètres du fournisseur et réessayez.';

  @override
  String get desktopWaitBeforeMovingProject =>
      'Attendez la fin de l’opération en cours avant de déplacer le projet de la discussion.';

  @override
  String get desktopProviderUnavailable =>
      'Le fournisseur de cette discussion n’est pas disponible. Connectez-le sur votre ordinateur ou choisissez-en un autre.';

  @override
  String get desktopReopenBeforeRestore =>
      'Rouvrez cette discussion pour vérifier l’échange avant de restaurer les modifications.';

  @override
  String get desktopSwitchCancelled =>
      'Changement annulé. Choisissez un appareil auquel vous reconnecter.';

  @override
  String get desktopSelectionClearUnconfirmed =>
      'Impossible de confirmer que la sélection enregistrée a été effacée. Déverrouillez votre appareil et choisissez un ordinateur enregistré pour récupérer.';

  @override
  String get desktopLinkIdentityUnavailable =>
      'L’identité de l’ordinateur enregistrée pour ce lien n’est pas disponible. Ouvrez la discussion depuis un ordinateur vérifié.';

  @override
  String get desktopChooseMatchingMac =>
      'Choisissez l’ordinateur enregistré correspondant à ce lien. Son identité vérifiée doit correspondre.';

  @override
  String get desktopWaitingForMac =>
      'En attente de l’ordinateur sélectionné. Réessayez quand il sera disponible.';

  @override
  String get desktopLinkedConversationUnavailable =>
      'La discussion liée sur l’ordinateur n’est pas disponible.';

  @override
  String get desktopLinkedConversationLoadFailed =>
      'Impossible de charger la discussion liée. Réessayez sur l’ordinateur sélectionné.';

  @override
  String get desktopDevicePreferencesLoadFailed =>
      'Impossible de charger les préférences locales de l’appareil. Déverrouillez votre appareil et réessayez.';

  @override
  String get desktopSavedDesktopsOpenFailed =>
      'Impossible d’ouvrir les ordinateurs enregistrés. Déverrouillez votre appareil et réessayez.';

  @override
  String get desktopModelUnavailable =>
      'Le modèle sélectionné n’est pas disponible. Choisissez un modèle disponible.';

  @override
  String get desktopStopRunsUnconfirmed =>
      'L’arrêt des exécutions n’a pas pu être confirmé ; elles tournent peut-être encore sur l’autre ordinateur.';

  @override
  String get desktopPairingIdentityReadFailed =>
      'Impossible de lire votre identité de jumelage sécurisé. Déverrouillez votre appareil, puis choisissez Reconnecter.';

  @override
  String get desktopRuntimeOtherHistory =>
      'L’environnement a renvoyé l’historique d’une autre discussion.';

  @override
  String get desktopLinkedHistoryUnverified =>
      'Impossible de vérifier l’historique de la discussion liée.';

  @override
  String get desktopIdleChatAndProjectRequired =>
      'Une discussion inactive et un projet valide sont requis.';

  @override
  String get desktopProjectChangeUnverified =>
      'L’environnement n’a pas confirmé le changement de projet de cette discussion.';

  @override
  String get desktopForkUnidentified =>
      'L’environnement n’a pas identifié la copie créée. Actualisez avant de réessayer.';

  @override
  String get desktopForkNotSeparate =>
      'L’environnement n’a pas créé de discussion distincte.';

  @override
  String get desktopForkUnsupported =>
      'Cet environnement ne permet pas de dupliquer les discussions. Mettez à jour DJL sur votre ordinateur et réessayez.';

  @override
  String get desktopReadSettingsFirst =>
      'Chargez les paramètres enregistrés avant de créer une discussion.';

  @override
  String get desktopConnectMacWithModels =>
      'Connectez un ordinateur disposant de modèles avant de créer une discussion.';

  @override
  String get desktopChatCreatedElsewhere =>
      'L’ordinateur a créé la discussion dans un autre dossier de projet. Votre brouillon local a été conservé.';

  @override
  String get desktopDraftContextOtherFolder =>
      'Le contexte du brouillon appartient à un autre dossier de projet. Retirez-le et sélectionnez à nouveau le contexte.';

  @override
  String get desktopQueuedPlanModelRequired =>
      'Choisissez un modèle disponible compatible avec le mode planification avant d’envoyer ce brouillon en attente.';

  @override
  String get desktopChooseModelFirst =>
      'Choisissez d’abord un modèle disponible sur l’ordinateur.';

  @override
  String get desktopRunChangedBeforeQueue =>
      'L’exécution en cours a changé avant l’envoi de la file d’attente. Actualisez avant de reprendre.';

  @override
  String get desktopRunChangedBeforeSteer =>
      'L’exécution en cours a changé. Actualisez avant de réorienter.';

  @override
  String get desktopModelBeforeLeavingPlan =>
      'Choisissez un modèle disponible avant de quitter le mode planification.';

  @override
  String get desktopPlanModeUnsupported =>
      'Le mode planification n’est pas pris en charge par cet environnement. Message envoyé normalement.';

  @override
  String get desktopRunIdPending =>
      'L’exécution en cours n’a pas encore publié son identifiant. Réessayez dans un instant.';

  @override
  String get desktopRuntimeOtherTurnPage =>
      'L’environnement a renvoyé les échanges d’une autre discussion.';

  @override
  String get desktopRuntimeNoTurnState =>
      'L’environnement n’a pas renvoyé l’état de cette discussion.';

  @override
  String get desktopRuntimeInvalidTurnState =>
      'L’environnement a renvoyé un état non valide.';

  @override
  String get desktopRetryApprovalUnacknowledged =>
      'L’ordinateur n’a pas confirmé l’approbation de la nouvelle tentative.';

  @override
  String get desktopDeviceFallbackName => 'Appareil';

  @override
  String get desktopServerThisComputer => 'Cet ordinateur';

  @override
  String get desktopServerReadOnly => 'Lecture seule';

  @override
  String get desktopServerApproveOnComputer => 'Approuver sur l’ordinateur';

  @override
  String get desktopWorkOnMenu => 'Où travailler';

  @override
  String desktopMachineAdd(String name) {
    return 'Ajouter $name';
  }

  @override
  String get desktopMachineAddDetail => 'Aucun code à saisir';

  @override
  String get desktopDeviceChangeUnconfirmed =>
      'Impossible de confirmer la modification. Vérifiez le nom enregistré et réessayez. Si cet appareil a été oublié ou remplacé, fermez puis rouvrez l’éditeur.';

  @override
  String get desktopPreferencesReloadFailed =>
      'Impossible de confirmer ou de recharger les préférences locales. Déverrouillez votre appareil et réessayez avant d’enregistrer à nouveau.';

  @override
  String get desktopRunChangedBeforePlan =>
      'L’exécution en cours a changé. Actualisez avant de mettre en œuvre ce plan.';

  @override
  String get desktopQueueMessageArrived =>
      'Le message est arrivé. Examinez son résultat avant de reprendre les messages en attente.';

  @override
  String get desktopQueueDeliveryUnconfirmed =>
      'L’envoi des messages en attente n’a pas été confirmé. Rouvrez cette discussion avant de réessayer.';

  @override
  String get desktopRequestFromEarlierSession =>
      'Cette demande provient d’une session précédente de l’ordinateur. Actualisez la discussion.';

  @override
  String get desktopUndoReconnect =>
      'Reconnectez-vous à votre ordinateur avant de revoir l’annulation.';

  @override
  String get desktopUndoReopen =>
      'Rouvrez cette discussion pour vérifier la réponse avant d’annuler les modifications.';

  @override
  String get desktopUndoRepoBusy =>
      'Une discussion est en cours dans ce dépôt. Patientez avant d’annuler une réponse.';

  @override
  String get desktopUndoWaitResponse =>
      'Attendez la fin de la réponse en cours avant d’annuler les modifications.';

  @override
  String get desktopUndoPersistFailed =>
      'Impossible d’enregistrer le résultat de l’annulation.';

  @override
  String get desktopUndoRepoUnverified =>
      'Impossible de vérifier le dépôt de la réponse. Reconnectez-vous et vérifiez à nouveau.';

  @override
  String get desktopReconnectToRefreshModels =>
      'Reconnectez l’ordinateur pour actualiser les modèles.';

  @override
  String get desktopAccessModeNotApplied =>
      'L’ordinateur n’a pas appliqué le mode d’accès demandé.';

  @override
  String get desktopSubagentOfflineCached => 'Hors ligne · détails en cache';

  @override
  String get desktopSubagentLoading => 'Chargement des détails de l’agent';

  @override
  String get desktopSubagentLoaded => 'Détails chargés';

  @override
  String get desktopSubagentIdentityUnknown => 'Identité de l’agent inconnue';

  @override
  String get desktopSubagentLoadFailed =>
      'Impossible de charger les détails de l’agent';

  @override
  String get desktopSavedDeviceChanged =>
      'Cet appareil enregistré a changé. Choisissez-le à nouveau.';

  @override
  String get desktopMacIdentityMismatch =>
      'L’identité de l’ordinateur sélectionné ne correspond pas.';

  @override
  String get desktopOfflineChatsOpenFailed =>
      'Impossible d’ouvrir les discussions hors ligne. Déverrouillez votre appareil ou reconnectez-vous pour les charger.';

  @override
  String get desktopOfflineChatsSaveFailed =>
      'Impossible d’enregistrer les discussions hors ligne. Déverrouillez votre appareil et réessayez.';

  @override
  String get desktopChoosePairedDesktop => 'Choisissez un ordinateur jumelé.';

  @override
  String get desktopSavedLocallyUnconfirmed =>
      'Enregistré sur cet appareil. La modification sur votre ordinateur n’a pas pu être confirmée ; actualisez avant de réessayer.';

  @override
  String get desktopImageEmptyOrTooLarge =>
      'L’image sélectionnée est vide ou trop lourde. Choisissez une image plus petite.';

  @override
  String get desktopImageUnsupported =>
      'Le fichier sélectionné n’est pas une image prise en charge.';

  @override
  String get desktopImageResizeFailed =>
      'Cet appareil n’a pas pu redimensionner l’image. Choisissez une image de 1600 pixels au maximum.';

  @override
  String get desktopImageTooLarge =>
      'L’image sélectionnée est trop lourde. Choisissez une image plus petite.';

  @override
  String get desktopContextFolderChanged =>
      'Le dossier du projet a changé. Retirez le contexte existant ou revenez à son dossier d’origine.';

  @override
  String get desktopPickerOpenFailed =>
      'Impossible d’ouvrir le sélecteur. Veuillez réessayer.';

  @override
  String get desktopWorktreeStale =>
      'L’ordinateur connecté ou la discussion a changé. Relancez cette action d’arbre de travail.';

  @override
  String get desktopNotGitRepository => 'Ce dossier n’est plus un dépôt Git.';

  @override
  String get desktopBranchAlreadyExists => 'La branche existe déjà';

  @override
  String get desktopWorktreeUnidentified =>
      'L’ordinateur n’a pas identifié de nouvel arbre de travail. Actualisez avant de réessayer.';

  @override
  String get desktopForkUnverified =>
      'Le résultat de la duplication n’a pas pu être vérifié.';

  @override
  String get desktopHandoffUnverified =>
      'L’ordinateur n’a pas confirmé la destination du transfert. Vérifiez les deux dossiers avant de réessayer.';

  @override
  String get desktopWorktreePathUnavailable =>
      'Le chemin de l’arbre de travail n’est pas disponible.';

  @override
  String get desktopLocalCheckoutUnresolved =>
      'Impossible de trouver la copie locale associée à cet arbre de travail.';

  @override
  String get desktopWorktreeHandoffFailed =>
      'Échec du transfert vers l’arbre de travail';

  @override
  String get desktopWorktreeForkFailed =>
      'Échec de la duplication dans l’arbre de travail';

  @override
  String desktopAccessModeNotAppliedBy(String method) {
    return '$method n’a pas appliqué le mode d’accès sélectionné.';
  }

  @override
  String desktopApprovalReviewerNotApplied(String method) {
    return '$method n’a pas appliqué le vérificateur d’approbation sélectionné.';
  }

  @override
  String desktopApprovalPolicyNotApplied(String method) {
    return '$method n’a pas appliqué la règle d’approbation sélectionnée.';
  }

  @override
  String desktopSandboxNotApplied(String method) {
    return '$method n’a pas appliqué les autorisations de bac à sable sélectionnées.';
  }

  @override
  String desktopForkResultUnknown(String error) {
    return '$error Le résultat de la duplication est peut-être inconnu. Actualisez avant de réessayer.';
  }

  @override
  String desktopSendResultUnknown(String error) {
    return '$error Le résultat de l’envoi est peut-être inconnu. Actualisez la discussion avant de réessayer.';
  }

  @override
  String desktopQueuePaused(String reason) {
    return 'File d’attente en pause : $reason';
  }

  @override
  String desktopWorktreeExists(String branch) {
    return 'Un arbre de travail existe déjà pour « $branch ». Choisissez un autre nom.';
  }

  @override
  String desktopRollbackFailed(String reason) {
    return 'Les modifications suivies n’ont pas pu être restaurées automatiquement : $reason. Vérifiez les deux dossiers avant de réessayer.';
  }

  @override
  String desktopWorktreeKeptAt(String path) {
    return 'Le nouvel arbre de travail a été conservé dans $path. Vérifiez-le avant de réessayer.';
  }

  @override
  String get desktopWorktreeMayExist =>
      'Un arbre de travail a peut-être été créé. Il a été conservé ; actualisez et examinez-le avant de réessayer.';

  @override
  String get pairingEnterTenCharCode =>
      'Saisissez le code à dix caractères affiché dans les paramètres « À distance » de l’ordinateur.';

  @override
  String get pairingSecureRelayRequired =>
      'Le jumelage nécessite une URL de relais sécurisée.';

  @override
  String get pairingPairedMac => 'Ordinateur jumelé';

  @override
  String pairingDeviceLimit(int count, String connections) {
    return 'Vous pouvez jumeler jusqu’à $count ordinateurs. Retirez-en un dans $connections pour en ajouter un autre.';
  }

  @override
  String get pairingNotAPairingCode =>
      'Ce n’est pas un QR code ni un code de jumelage DJL.';

  @override
  String get pairingUpdateDesktop =>
      'Mettez à jour DJL sur votre ordinateur : ce jumelage utilise un autre protocole.';

  @override
  String get pairingProofMismatch =>
      'Le code de jumelage ou le code QR ne correspond pas. Générez-en un nouveau et réessayez.';

  @override
  String get pairingInvalidIdentifier =>
      'Identifiant d’appareil ou de session non valide.';

  @override
  String get pairingInvalidIdentityKey =>
      'Clé d’identité de l’ordinateur non valide.';

  @override
  String get pairingCodeExpired =>
      'Ce code de jumelage a expiré. Générez-en un nouveau sur votre ordinateur.';

  @override
  String get pairingPrefsUnavailable =>
      'Les préférences de l’appareil enregistrées ne sont pas disponibles.';

  @override
  String get pairingDeviceChangedReopen =>
      'Cet appareil enregistré a changé. Fermez puis rouvrez l’éditeur.';

  @override
  String get pairingRecoverSelectionFailed =>
      'Impossible de récupérer la sélection enregistrée. Déverrouillez votre appareil et réessayez avant de choisir un ordinateur.';

  @override
  String get pairingDeviceChangedChooseAgain =>
      'L’appareil enregistré a changé. Choisissez-le à nouveau.';

  @override
  String get pairingConfirmSavedFailed =>
      'Impossible de confirmer l’enregistrement de l’ordinateur sélectionné. Déverrouillez votre appareil et choisissez un ordinateur enregistré pour récupérer.';

  @override
  String get pairingRelayDifferentIdentity =>
      'Le relais de confiance a renvoyé une autre identité d’ordinateur. Jumelez à nouveau.';

  @override
  String get pairingRelayTemporarilyUnavailable =>
      'Le relais de l’ordinateur est temporairement indisponible.';

  @override
  String get pairingRelayInvalidResponse =>
      'Le relais de l’ordinateur a renvoyé une réponse non valide.';

  @override
  String get pairingTrustedComputerOffline =>
      'L’ordinateur de confiance est hors ligne.';

  @override
  String get pairingServiceUnavailable =>
      'Le service de jumelage de l’ordinateur n’est pas disponible.';

  @override
  String get pairingRelayUnreachable =>
      'Impossible de joindre le relais de l’ordinateur.';

  @override
  String get pairingRelayUnsupportedMethod =>
      'Le relais ne prend pas en charge cette méthode de jumelage.';

  @override
  String get pairingRelayRequired => 'Une URL de relais est requise.';

  @override
  String get pairingEnterOneTimeCode => 'Saisissez le code à usage unique';

  @override
  String get pairingFindCodeHint =>
      'Votre code se trouve dans DJL sur ordinateur, sous Paramètres → À distance.';

  @override
  String get pairingCodeLabel => 'Code de jumelage';

  @override
  String get pairingRelayConfigured => 'Relais configuré';

  @override
  String get pairingRelaySettings => 'Paramètres du relais';

  @override
  String get pairingInProgress => 'Jumelage…';

  @override
  String get pairingPair => 'Jumeler';

  @override
  String get pairingSecureDetailsTitle => 'Détails du jumelage sécurisé';

  @override
  String get pairingSecureDetailsBody =>
      'Sur votre ordinateur, ouvrez DJL → Paramètres → À distance, copiez le code de jumelage, puis collez-le ici.';

  @override
  String get pairingPasteCode => 'Coller le code de jumelage';

  @override
  String get pairingPayloadHint => 'RMX1:… ou JSON du QR code';

  @override
  String get pairingPairSecurely => 'Jumeler en toute sécurité';

  @override
  String get pairingRelayUrlLabel => 'URL du relais de l’ordinateur';

  @override
  String get pairingSwitchDeviceTitle => 'Changer d’appareil ?';

  @override
  String get pairingSwitchDeviceBody =>
      'DJL va tenter d’arrêter les exécutions en cours sur cet ordinateur et de recharger les discussions de l’autre appareil.';

  @override
  String get pairingSwitch => 'Changer';

  @override
  String get pairingCancellingSwitch => 'Annulation du changement…';

  @override
  String get pairingSwitchingDevice => 'Changement d’appareil…';

  @override
  String get pairingCancelSwitch => 'Annuler le changement';

  @override
  String get pairingChooseMatchingMac =>
      'Choisissez l’ordinateur enregistré qui correspond à l’identité vérifiée de ce lien.';

  @override
  String get pairingChooseMacForLink =>
      'Choisissez un ordinateur enregistré pour ouvrir la discussion liée.';

  @override
  String get pairingOpeningLinkedConversation =>
      'Ouverture de la discussion liée sur l’ordinateur…';

  @override
  String get pairingRetryDesktopLink => 'Réessayer le lien';

  @override
  String get pairingCancelDesktopLink => 'Annuler le lien';

  @override
  String get pairingMatchesLinkIdentity =>
      'Correspond à l’identité vérifiée de ce lien';

  @override
  String get pairingDifferentIdentity => 'Identité d’ordinateur différente';

  @override
  String get pairingSavedVerifiedIdentity =>
      'Identité d’ordinateur enregistrée et vérifiée';

  @override
  String get pairingReconnect => 'Reconnecter';

  @override
  String get pairingConnections => 'Connexions';

  @override
  String get pairingScanQrCode => 'Scanner le QR code';

  @override
  String get pairingPairWithCode => 'Jumeler avec un code';

  @override
  String get pairingConnectToDesktop => 'Se connecter à DJL sur ordinateur';

  @override
  String get pairingChooseSavedMac => 'Choisir un ordinateur enregistré';

  @override
  String get pairingFirstPairingHint =>
      'Ouvrez DJL sur votre Mac ou votre PC Windows ou Linux, puis allez dans Paramètres → À distance.';

  @override
  String get pairingGetDesktop => 'Obtenir DJL pour Mac, Windows ou Linux';

  @override
  String get pairingScanTitle => 'Scanner le QR code de DJL';

  @override
  String get pairingCameraDenied =>
      'L’accès à l’appareil photo est refusé. Vous pouvez coller le code de jumelage à la place.';

  @override
  String get pairingScanUnsupported =>
      'Le scan de QR code n’est pas disponible sur cet appareil. Vous pouvez coller le code de jumelage à la place.';

  @override
  String get pairingCameraUnavailable =>
      'L’appareil photo n’est pas disponible. Vous pouvez coller le code de jumelage à la place.';

  @override
  String get pairingSwitchDevice => 'Changer d’appareil';

  @override
  String get pairingSwitchTo => 'Passer à';

  @override
  String get pairingStatusSwitching => 'Changement…';

  @override
  String get pairingStatusConnected => 'Connecté';

  @override
  String get pairingStatusSelected => 'Sélectionné';

  @override
  String get pairingStatusPrevious => 'Précédent';

  @override
  String get pairingStatusSaved => 'Enregistré';

  @override
  String get pairingForget => 'Oublier';

  @override
  String get pairingForgetDeviceTitle => 'Oublier cet appareil ?';

  @override
  String pairingForgetDeviceBody(String name) {
    return '$name sera retiré de ce téléphone. Scannez à nouveau son QR code pour vous reconnecter.';
  }

  @override
  String get pairingActiveBadge => 'Actif';

  @override
  String pairingShowInMenu(String name) {
    return 'Afficher $name dans le menu des appareils';
  }

  @override
  String get pairingMenuVisibilityUnavailable =>
      'Affichage dans le menu indisponible';

  @override
  String get pairingClose => 'Fermer';

  @override
  String get pairingActiveDevice => 'Appareil actif';

  @override
  String pairingActiveDeviceNamed(String name) {
    return 'Appareil actif, $name';
  }

  @override
  String pairingDevicesInMenu(int count) {
    return '$count appareils dans le menu';
  }

  @override
  String get pairingDevices => 'Appareils';

  @override
  String get pairingNoDevices => 'Aucun appareil jumelé pour l’instant.';

  @override
  String get pairingScanQr => 'Scanner un QR code';

  @override
  String get pairingForgetDesktop => 'Oublier l’ordinateur';

  @override
  String get pairingRecencyNow => 'à l’instant';

  @override
  String pairingRecencyMinutes(int count) {
    return '$count min';
  }

  @override
  String pairingRecencyHours(int count) {
    return '$count h';
  }

  @override
  String pairingRecencyDays(int count) {
    return '$count j';
  }

  @override
  String pairingRecencyAgo(String age) {
    return 'il y a $age';
  }

  @override
  String pairingRecencyIn(String age) {
    return 'dans $age';
  }

  @override
  String get chatUiCloseNavigation => 'Fermer la navigation';

  @override
  String get chatUiRuntime => 'Environnement';

  @override
  String get chatUiContinueIn => 'Continuer dans';

  @override
  String get chatUiLocal => 'Local';

  @override
  String get chatUiWorktree => 'Arbre de travail';

  @override
  String get chatUiCurrentBranch => 'Branche actuelle';

  @override
  String get chatUiCollapseProjectControls => 'Replier les options du projet';

  @override
  String get chatUiExpandProjectControls => 'Déplier les options du projet';

  @override
  String get chatUiQueuedMessages => 'Messages en attente';

  @override
  String get chatUiQueuedHint =>
      'Affiche les messages de suivi en attente dans une feuille';

  @override
  String get chatUiQueued => 'En attente';

  @override
  String get chatUiQueuedNeedsPlanModel =>
      'Choisissez un modèle compatible avec le mode planification avant de placer ce brouillon dans la zone de saisie.';

  @override
  String chatUiImageCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count images',
      one: '$count image',
    );
    return '$_temp0';
  }

  @override
  String get chatUiAttachedContext => 'Contexte joint';

  @override
  String get chatUiMoveDraftToInput =>
      'Placer le brouillon dans la zone de saisie';

  @override
  String get chatUiSteerQueued => 'Réorienter avec le message en attente';

  @override
  String get chatUiSteer => 'Réorienter';

  @override
  String get chatUiDeleteQueued => 'Supprimer le message en attente';

  @override
  String get chatUiCopyResponse => 'Copier la réponse';

  @override
  String get chatUiCopied => 'Copié';

  @override
  String get chatUiLoading => 'Chargement…';

  @override
  String get chatUiSelectModel => 'Choisir un modèle';

  @override
  String get chatUiSpeed => 'Vitesse';

  @override
  String get chatUiSpeedFast => 'Rapide';

  @override
  String get chatUiChatControls => 'Options de la discussion';

  @override
  String get chatUiControlsConnectionChanged =>
      'La connexion a changé. Rouvrez les options de la discussion.';

  @override
  String get chatUiEffort => 'Effort';

  @override
  String get chatUiEffortFaster => 'Plus rapide';

  @override
  String get chatUiEffortSmarter => 'Plus intelligent';

  @override
  String get chatUiEffortRecommended => 'Recommandé';

  @override
  String get chatUiAboutEffort => 'À propos de l’effort';

  @override
  String get chatUiEffortNote =>
      'Un effort plus élevé réfléchit plus longtemps avant de répondre. Ultracode permet aussi à Claude de planifier seul des flux de travail en plusieurs étapes.';

  @override
  String get chatUiEffortNoteBasic =>
      'Un effort plus élevé réfléchit plus longtemps avant de répondre.';

  @override
  String get chatUiCopySessionId => 'Copier l’ID de session';

  @override
  String get chatUiRenameChat => 'Renommer la discussion';

  @override
  String get chatUiUnpinChat => 'Désépingler';

  @override
  String get chatUiPinChat => 'Épingler';

  @override
  String get chatUiUnarchiveChat => 'Désarchiver';

  @override
  String get chatUiArchiveChat => 'Archiver';

  @override
  String get chatUiRemoveFromDevice => 'Retirer de cet appareil';

  @override
  String get chatUiSessionIdCopied => 'ID de session copié.';

  @override
  String get chatUiRemoveChatTitle =>
      'Retirer cette discussion de cet appareil ?';

  @override
  String get chatUiRemoveChatBodyArchived =>
      'La discussion reste sur votre ordinateur. Les discussions des sous-agents sont archivées localement.';

  @override
  String get chatUiRemoveChatBody =>
      'La discussion reste sur votre ordinateur, où elle sera aussi archivée. Les discussions des sous-agents sont archivées localement.';

  @override
  String get chatUiRemoveChat => 'Retirer la discussion';

  @override
  String get chatUiChatName => 'Nom de la discussion';

  @override
  String get chatUiSaveName => 'Enregistrer le nom';

  @override
  String get chatUiCopyPathFailed =>
      'Impossible de copier le chemin. Réessayez.';

  @override
  String get chatUiConversationChanged => 'La discussion a changé';

  @override
  String get chatUiCloseLocation => 'Fermer l’emplacement';

  @override
  String get chatUiThreadLabel => 'Discussion';

  @override
  String get chatUiRenameConversation => 'Renommer la discussion';

  @override
  String get chatUiPathLabel => 'Chemin';

  @override
  String get chatUiPathCopied => 'Chemin copié';

  @override
  String get chatUiCopyPath => 'Copier le chemin';

  @override
  String get chatUiLocationStale =>
      'Fermez cette feuille et rouvrez l’emplacement de la discussion.';

  @override
  String get chatUiMoreThreadActions => 'Autres actions';

  @override
  String chatUiPreviousMessages(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count messages précédents',
      one: '$count message précédent',
    );
    return '$_temp0';
  }

  @override
  String chatUiMoreToolCalls(int count) {
    return '+$count appels d’outils';
  }

  @override
  String chatUiRanCommands(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count commandes exécutées',
      one: '$count commande exécutée',
    );
    return '$_temp0';
  }

  @override
  String chatUiCommandsFailed(int count) {
    return '$count en échec';
  }

  @override
  String chatUiCommandsStopped(int count) {
    return '$count arrêtées';
  }

  @override
  String get chatUiCollapsePreviousMessages =>
      'Replier les messages précédents';

  @override
  String get chatUiExpandPreviousMessages => 'Déplier les messages précédents';

  @override
  String get chatUiCollapseCommands => 'Replier les commandes';

  @override
  String get chatUiExpandCommands => 'Déplier les commandes';

  @override
  String get chatUiCollapseToolCalls => 'Replier les appels d’outils';

  @override
  String get chatUiExpandToolCalls => 'Déplier les appels d’outils';

  @override
  String get chatUiQuestions => 'Questions';

  @override
  String chatUiQuestionPage(int page, int total) {
    return '$page sur $total';
  }

  @override
  String get chatUiQuestionResponseUnknown =>
      'Une réponse précédente a peut-être été envoyée. Vérifiez l’état sur l’ordinateur avant de répondre à nouveau.';

  @override
  String get chatUiBack => 'Retour';

  @override
  String get chatUiQuestionClosing => 'Fermeture…';

  @override
  String get chatUiQuestionEsc => 'Échap';

  @override
  String get chatUiNext => 'Suivant';

  @override
  String get chatUiResponseSent => 'Réponse envoyée';

  @override
  String get chatUiSendingDots => 'Envoi…';

  @override
  String get chatUiSend => 'Envoyer';

  @override
  String chatUiSelectUpTo(int limit) {
    return 'Choisissez-en jusqu’à $limit';
  }

  @override
  String get chatUiOtherAnswer => 'Autre réponse';

  @override
  String get chatUiYourAnswer => 'Votre réponse';

  @override
  String get settingsFontSystem => 'Système';

  @override
  String get settingsUnlockReason =>
      'Déverrouillez DJL et vos sessions de code à distance.';

  @override
  String get settingsUsageWeekly => 'Hebdomadaire';

  @override
  String settingsUsageWeeks(int count) {
    return '$count sem.';
  }

  @override
  String settingsUsageDays(int count) {
    return '$count j';
  }

  @override
  String settingsUsageHours(int count) {
    return '$count h';
  }

  @override
  String settingsUsageMinutes(int count) {
    return '$count min';
  }

  @override
  String get settingsThemeSystem => 'Système';

  @override
  String get settingsThemeLight => 'Clair';

  @override
  String get settingsThemeDark => 'Sombre';

  @override
  String get settingsAppearance => 'Apparence';

  @override
  String get settingsFont => 'Police';

  @override
  String get settingsLiquidGlass => 'Liquid Glass';

  @override
  String get settingsHaptics => 'Retour haptique';

  @override
  String get settingsNewChats => 'Nouvelles discussions';

  @override
  String get settingsNewChatMode => 'Commencer en';

  @override
  String get settingsHapticsDetail =>
      'De légères vibrations quand vous appuyez, choisissez et envoyez.';

  @override
  String get settingsTheme => 'Thème';

  @override
  String get settingsNotifications => 'Notifications';

  @override
  String get settingsInAppAlertsFooter =>
      'Afficher une bannière quand la tâche d’une autre discussion se termine.';

  @override
  String get settingsInAppAlerts => 'Alertes dans l’app';

  @override
  String get settingsVoice => 'Voix';

  @override
  String get settingsVoiceFooter =>
      'Relisez la dictée avant l’envoi. Les réponses utilisent la voix de votre appareil.';

  @override
  String get settingsSpeakReplies => 'Lire les nouvelles réponses à voix haute';

  @override
  String get settingsRetryReading => 'Recharger les paramètres';

  @override
  String get settingsErrorPartialSave =>
      'Certains paramètres par défaut ont peut-être été enregistrés en partie. Vérifiez les choix rechargés et réessayez.';

  @override
  String get settingsErrorPartialReload =>
      'Les paramètres par défaut ont peut-être été enregistrés en partie. Impossible de recharger les préférences. Rechargez d’abord les paramètres.';

  @override
  String get settingsErrorRead =>
      'Impossible de lire les paramètres enregistrés. Réessayez pour conserver vos préférences.';

  @override
  String get settingsErrorSave =>
      'Impossible d’enregistrer ce paramètre. Votre choix précédent est conservé. Réessayez.';

  @override
  String settingsUsageResets(String when) {
    return 'réinitialisation $when';
  }

  @override
  String get settingsUsage => 'Utilisation';

  @override
  String get settingsUsageFooter =>
      'Limites d’utilisation du compte, issues de votre appareil jumelé.';

  @override
  String get settingsUsageLoading => 'Chargement des limites actuelles…';

  @override
  String get settingsUsageConnect =>
      'Connectez votre appareil jumelé pour charger les limites actuelles.';

  @override
  String get settingsUsageUnavailable =>
      'Les limites d’utilisation ne sont pas disponibles pour ce compte.';

  @override
  String settingsUsageLeft(int percent) {
    return '$percent % restants';
  }

  @override
  String get settingsUsageStale =>
      'Dernières limites connues. Reconnectez-vous ou actualisez pour les mettre à jour.';

  @override
  String get settingsUsageRefreshTooltip => 'Actualiser l’utilisation';

  @override
  String get settingsUsageRefreshing => 'Actualisation…';

  @override
  String get settingsUsageRefresh => 'Actualiser';

  @override
  String get settingsUsageRuntimeUnavailable =>
      'Les limites d’utilisation ne sont pas disponibles pour cet environnement.';

  @override
  String get settingsUsageLoadFailed =>
      'Impossible de charger les limites actuelles. Réessayez.';

  @override
  String get settingsTitle => 'Paramètres';

  @override
  String get settingsOpenCloudChat => 'Ouvrir la discussion DJL Cloud';

  @override
  String get settingsSignInCloud => 'Se connecter à DJL Cloud';

  @override
  String get settingsCloudSubtitle =>
      'Discussions, images et tâches en arrière-plan, sans votre ordinateur';

  @override
  String get settingsDevicePermissions => 'Autorisations de l’appareil';

  @override
  String get settingsDevice => 'Appareil';

  @override
  String get settingsMyMacs => 'Mes ordinateurs';

  @override
  String get settingsLocked => 'DJL est verrouillé';

  @override
  String get settingsPreparing => 'Préparation de DJL';

  @override
  String get settingsStartFailed => 'Impossible de démarrer DJL';

  @override
  String get settingsPrivateNote =>
      'Vos sessions à distance restent privées quand vous vous absentez.';

  @override
  String get settingsRetryStartup => 'Relancer le démarrage';

  @override
  String get settingsUnlockHint =>
      'Authentification par Face ID, Touch ID ou le code de votre appareil';

  @override
  String get settingsUnlocking => 'Déverrouillage…';

  @override
  String get settingsUnlock => 'Déverrouiller DJL';

  @override
  String get settingsLockSetup =>
      'Configurez Face ID, Touch ID ou un code d’appareil pour déverrouiller DJL.';

  @override
  String get settingsLockStillLocked =>
      'DJL est toujours verrouillé. Déverrouillez DJL pour continuer.';

  @override
  String get settingsLockCancelled =>
      'L’authentification a été annulée ou n’est pas disponible. Déverrouillez DJL pour continuer.';

  @override
  String get settingsBridgeUnknown => 'Inconnu';

  @override
  String get settingsBridgeInstalled => 'Installé';

  @override
  String get settingsBridgeUpToDate => 'À jour';

  @override
  String get settingsBridgeUpdateAvailable => 'Mise à jour disponible';

  @override
  String get settingsBridgeDifferentBuild => 'Autre build';

  @override
  String get settingsBridgeConnectHint =>
      'Connectez-vous à votre ordinateur pour voir sa version de DJL.';

  @override
  String get settingsBridgeStaleHint =>
      'Dernière version connue. Reconnectez-vous pour vérifier à nouveau.';

  @override
  String get settingsBridgeMatches =>
      'DJL sur votre ordinateur correspond à la dernière version.';

  @override
  String get settingsBridgeNewer =>
      'Une nouvelle version de DJL est disponible. Mettez à jour DJL sur votre ordinateur.';

  @override
  String get settingsBridgeDifferent =>
      'Votre ordinateur utilise un autre build que la dernière version.';

  @override
  String get settingsBridgeStatus => 'État';

  @override
  String settingsBridgeLastKnown(String status) {
    return 'Dernier état connu · $status';
  }

  @override
  String get settingsVersion => 'Version';

  @override
  String get settingsBridgeLatest => 'Dernière';

  @override
  String get settingsBridgeUpdate => 'Mettre à jour DJL sur votre ordinateur';

  @override
  String get settingsBridgeCheck => 'Rechercher une mise à jour de DJL';

  @override
  String settingsElapsedDays(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: '$days jours',
      one: '$days jour',
    );
    return '$_temp0';
  }

  @override
  String settingsElapsedHours(int hours, int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      hours,
      locale: localeName,
      other: '$hours h',
      one: '$hours h',
    );
    return '$_temp0 $minutes min';
  }

  @override
  String settingsElapsedMinutes(int minutes, int seconds) {
    return '$minutes min $seconds s';
  }

  @override
  String settingsElapsedSeconds(int seconds) {
    return '$seconds s';
  }

  @override
  String get settingsArchived => 'Archivées';

  @override
  String get settingsArchivedChats => 'Discussions archivées';

  @override
  String settingsArchivedSaved(int count) {
    return '$count enregistrées localement';
  }

  @override
  String get settingsArchivedActions => 'Actions sur les discussions archivées';

  @override
  String get settingsUnarchive => 'Désarchiver';

  @override
  String get settingsRemoveFromPhone => 'Retirer du téléphone';

  @override
  String get settingsRemove => 'Retirer';

  @override
  String get settingsNoArchived => 'Aucune discussion archivée';

  @override
  String settingsRemoveTitle(String title) {
    return 'Retirer « $title » de ce téléphone ?';
  }

  @override
  String get settingsRemoveBody =>
      'La discussion est seulement retirée de DJL sur ce téléphone. Rien n’est supprimé de votre ordinateur jumelé.';

  @override
  String get settingsCloudRefreshFailed =>
      'Impossible d’actualiser le compte et les paramètres Cloud.';

  @override
  String get settingsLinkFailed => 'Impossible d’ouvrir ce lien. Réessayez.';

  @override
  String get settingsOpenNotificationsFailed =>
      'Impossible d’ouvrir les réglages des notifications. Réessayez.';

  @override
  String get settingsAlertsUnavailable => 'Indisponible';

  @override
  String get settingsAlertsOff => 'Désactivées';

  @override
  String get settingsAlertsEnabled => 'Activées';

  @override
  String get settingsAlertsNotEnabled => 'Non activées';

  @override
  String get settingsBack => 'Retour';

  @override
  String get settingsOpenNavigation => 'Ouvrir la navigation';

  @override
  String get settingsRetry => 'Réessayer';

  @override
  String get settingsAccount => 'Compte';

  @override
  String get settingsDjlAccount => 'Compte DJL';

  @override
  String get settingsAvailableCredits => 'Crédits disponibles';

  @override
  String get settingsConversations => 'Discussions';

  @override
  String get settingsArchivedChatsRow => 'Discussions archivées';

  @override
  String get settingsRemoteAccess => 'Accès à distance';

  @override
  String get settingsBackgroundAlerts => 'Alertes en arrière-plan';

  @override
  String get settingsEnableBackgroundAlerts =>
      'Activer les alertes en arrière-plan';

  @override
  String get settingsOpenNotificationSettings =>
      'Ouvrir les réglages des notifications';

  @override
  String get settingsVoiceIos =>
      'La dictée reste sur votre iPhone. Relisez le texte avant l’envoi. Les réponses utilisent la voix de l’iPhone.';

  @override
  String get settingsVoiceDevice =>
      'La dictée reste sur votre appareil. Relisez le texte avant l’envoi. Les réponses utilisent la voix de votre appareil.';

  @override
  String get settingsAbout => 'À propos';

  @override
  String get settingsTerms => 'Conditions';

  @override
  String get settingsPrivacy => 'Confidentialité';

  @override
  String get settingsRetryLocalPrefs => 'Recharger les préférences locales';

  @override
  String get settingsDeviceNameOnPhone => 'Nom de l’appareil sur ce téléphone';

  @override
  String get settingsEditDeviceNameTooltip => 'Modifier le nom de l’appareil';

  @override
  String get settingsClose => 'Fermer';

  @override
  String get settingsEditDeviceNameTitle => 'Modifier le nom de l’appareil';

  @override
  String get settingsDeviceName => 'Nom de l’appareil';

  @override
  String get settingsNicknameNote =>
      'Ce nom reste sur ce téléphone et s’affiche partout où cet appareil apparaît.';

  @override
  String get settingsDeviceChanged =>
      'Cet appareil enregistré a changé. Fermez puis rouvrez l’éditeur.';

  @override
  String get settingsUseDefault => 'Nom par défaut';

  @override
  String get settingsSave => 'Enregistrer';

  @override
  String get settingsAboutFooter =>
      'Chats with your paired computer are end-to-end encrypted. DJL Cloud chats are encrypted in transit and stored on DJL servers.';

  @override
  String get settingsHowDjlWorks => 'Fonctionnement de DJL';

  @override
  String get settingsChatSupport => 'Contact et assistance';

  @override
  String get settingsPrivacyPolicy => 'Politique de confidentialité';

  @override
  String get settingsTermsOfUse => 'Conditions d’utilisation';

  @override
  String get settingsAboutDjl => 'À propos de DJL';

  @override
  String get settingsOpenSource => 'Open source';

  @override
  String get settingsMitLicense => 'Licence MIT';

  @override
  String get hostYourMac => 'Votre ordinateur';

  @override
  String get hostUpdating =>
      'DJL se met à jour sur votre ordinateur. Ce téléphone se reconnectera dès son retour.';

  @override
  String get hostCheckingVersion =>
      'Vérification de la version de DJL sur votre ordinateur…';

  @override
  String hostNowVersion(String version) {
    return 'DJL est maintenant en version $version sur votre ordinateur.';
  }

  @override
  String hostStillVersion(String version) {
    return 'DJL est toujours en version $version sur votre ordinateur. Il est peut-être déjà à jour.';
  }

  @override
  String get hostConnectedFooter =>
      'Your chats reach DJL on your computer through the DJL relay, end-to-end encrypted. The relay cannot read them.';

  @override
  String get hostReconnectFooter =>
      'Ouvrez DJL sur votre ordinateur pour vous reconnecter.';

  @override
  String get hostDjlVersion => 'Version de DJL';

  @override
  String get hostCheckFailedNow =>
      'Impossible de vérifier votre ordinateur pour le moment.';

  @override
  String get hostReconnecting => 'Reconnexion…';

  @override
  String get hostWakeScreen => 'Réveiller l’écran';

  @override
  String get hostWakeScreenDetail =>
      'Allume l’écran de votre ordinateur pendant que DJL fonctionne.';

  @override
  String get hostKeepAwake => 'Garder l’ordinateur éveillé';

  @override
  String get hostKeepAwakeDetail =>
      'Empêche votre ordinateur de se mettre en veille tant que DJL est ouvert. Idéal quand il est en charge.';

  @override
  String get hostUpdates => 'Mises à jour';

  @override
  String get hostUpdateDjl => 'Mettre à jour DJL';

  @override
  String get hostUpdateDjlDetail =>
      'Installe la dernière version de DJL sur votre ordinateur, puis se reconnecte.';

  @override
  String get hostNotConnected => 'Non connecté';

  @override
  String get hostConnectedChecking => 'Connecté · vérification';

  @override
  String get hostConnected => 'Connecté';

  @override
  String hostStatusLabel(String status) {
    return 'DJL sur votre ordinateur, $status';
  }

  @override
  String get hostDjlOnYourMac => 'DJL sur votre ordinateur';

  @override
  String get hostUpdateTitle => 'Mettre à jour DJL sur votre ordinateur ?';

  @override
  String hostUpdateCurrent(String version) {
    return 'DJL $version est installé sur votre ordinateur.';
  }

  @override
  String get hostUpdateBody =>
      'DJL redémarre sur votre ordinateur pour installer la dernière version. Ce téléphone se déconnecte un instant, puis se reconnecte tout seul.';

  @override
  String get hostUpdate => 'Mettre à jour';

  @override
  String get hostContinueOnDesktop => 'Continuer sur l’ordinateur';

  @override
  String get hostContinueTitle => 'Continuer sur l’ordinateur ?';

  @override
  String get hostContinueBody =>
      'Ouvrir cette discussion dans DJL sur votre ordinateur.';

  @override
  String get hostContinue => 'Continuer';

  @override
  String get hostActionFinished => 'Action terminée.';

  @override
  String get hostErrorUnsupported =>
      'DJL sur votre ordinateur ne peut pas encore faire cela. Mettez à jour DJL sur votre ordinateur.';

  @override
  String get hostErrorRefused =>
      'Votre ordinateur a refusé. Vérifiez DJL sur votre ordinateur et réessayez.';

  @override
  String get hostErrorUncertain =>
      'Impossible de savoir si cela a fonctionné. Vérifiez votre ordinateur avant de réessayer.';

  @override
  String get hostCheckFailed =>
      'Impossible de vérifier votre ordinateur. Réessayez.';

  @override
  String get hostCheckingFirst =>
      'Vérification de votre ordinateur en cours. Réessayez dans un instant.';

  @override
  String get hostConnectFirst => 'Connectez-vous d’abord à votre ordinateur.';

  @override
  String get hostNotConfirmed =>
      'Votre ordinateur n’a pas confirmé. Vérifiez-le avant de réessayer.';

  @override
  String get hostOpenedOnMac => 'Ouvert dans DJL sur votre ordinateur.';

  @override
  String get hostReconnectFirst =>
      'Reconnectez-vous d’abord à votre ordinateur.';

  @override
  String get hostReachFailed =>
      'Impossible de joindre DJL sur votre ordinateur. Vérifiez qu’il est ouvert, puis réessayez.';

  @override
  String get hostWaking => 'L’écran de votre ordinateur se réveille.';

  @override
  String get hostPrefReadFailed =>
      'Impossible de lire la préférence enregistrée. Réessayez.';

  @override
  String get hostPrefSaveFailed =>
      'Impossible d’enregistrer cette préférence. Votre choix précédent est conservé. Réessayez.';

  @override
  String get hostPrefUnconfirmed =>
      'Enregistré sur ce téléphone, mais votre ordinateur ne l’a pas encore confirmé.';

  @override
  String get pushTitle => 'Notifications push';

  @override
  String get pushUnsupported =>
      'Ce téléphone ne peut pas encore recevoir de notifications push de DJL. Ouvrez DJL pour voir quand un agent a terminé.';

  @override
  String get pushDenied =>
      'Les notifications de DJL sont désactivées dans les Réglages de votre téléphone.';

  @override
  String get pushReady =>
      'Recevez une notification quand un agent a terminé ou attend votre réponse.';

  @override
  String get pushSimulator =>
      'Ce simulateur ne peut pas recevoir de notifications push.';

  @override
  String get pushUnavailableVersion =>
      'Les notifications push ne sont pas disponibles dans cette version.';

  @override
  String get pushFailed =>
      'Impossible d’activer les notifications. Réessayez une fois en ligne.';

  @override
  String get pushUnavailableNow =>
      'Les notifications push ne sont pas disponibles pour le moment.';

  @override
  String get pushReadFailed =>
      'Impossible de lire la préférence de notification. Réessayez.';

  @override
  String get pushUpdateFailed =>
      'Impossible de modifier la préférence de notification. Réessayez.';

  @override
  String get whatsNewTitle => 'Nouveautés';

  @override
  String get whatsNewIntro => 'Voici les nouveautés de DJL.';

  @override
  String get whatsNewOnce =>
      'Ce message ne s’affiche qu’une fois par version de l’app.';

  @override
  String get whatsNewGotIt => 'Compris';

  @override
  String get whatsNewDismiss => 'Fermer les nouveautés';

  @override
  String get whatsNew100Design => 'Un design noir et blanc plus apaisé.';

  @override
  String get whatsNew100Groups =>
      'Discussions de groupe : parlez à plusieurs agents à la fois et suivez leurs réponses en direct.';

  @override
  String get whatsNew100Files =>
      'Envoyez des fichiers et des photos dans une discussion de groupe.';

  @override
  String get whatsNew100Mac =>
      'Les discussions vont directement à DJL sur votre ordinateur.';

  @override
  String get accountSomethingWrong => 'Un problème est survenu';

  @override
  String get accountTypeDeleteToConfirm => 'Saisissez DELETE pour confirmer.';

  @override
  String get accountOk => 'OK';

  @override
  String get accountDone => 'OK';

  @override
  String get accountEmail => 'E-mail';

  @override
  String get accountPlan => 'Forfait';

  @override
  String get accountCredits => 'Crédits';

  @override
  String get accountUsageFooter =>
      'Une réinitialisation en réserve remet les deux limites à zéro et relance votre semaine. Les réserves expirent 90 jours après leur attribution.';

  @override
  String get accountFiveHourLimit => 'Limite sur 5 heures';

  @override
  String get accountWeeklyLimit => 'Limite hebdomadaire';

  @override
  String get accountBankedResets => 'Réinitialisations en réserve';

  @override
  String accountNextExpires(String date, String year) {
    return 'Prochaine expiration : $date $year';
  }

  @override
  String get accountNone => 'Aucune';

  @override
  String accountUseOne(int count) {
    return 'En utiliser 1 sur $count';
  }

  @override
  String get accountDeleteFooter =>
      'La suppression de votre compte efface vos discussions, fichiers et crédits. Vous avez 30 jours pour changer d’avis en contactant l’assistance.';

  @override
  String get accountSignOut => 'Se déconnecter';

  @override
  String get accountDelete => 'Supprimer le compte';

  @override
  String accountUsedPercent(int percent) {
    return '$percent % utilisés';
  }

  @override
  String get accountResetsNow => 'Réinitialisation maintenant';

  @override
  String get accountResetsTomorrow => 'Réinitialisation demain';

  @override
  String get accountResetsYesterday => 'Réinitialisé hier';

  @override
  String get accountResetsNextWeek => 'Réinitialisation la semaine prochaine';

  @override
  String get accountResetsLastWeek => 'Réinitialisé la semaine dernière';

  @override
  String accountResetsIn(String quantity) {
    return 'Réinitialisation dans $quantity';
  }

  @override
  String accountResetsAgo(String quantity) {
    return 'Réinitialisé il y a $quantity';
  }

  @override
  String accountSeconds(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count secondes',
      one: '$count seconde',
    );
    return '$_temp0';
  }

  @override
  String accountMinutes(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count minutes',
      one: '$count minute',
    );
    return '$_temp0';
  }

  @override
  String accountHours(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count heures',
      one: '$count heure',
    );
    return '$_temp0';
  }

  @override
  String accountDays(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count jours',
      one: '$count jour',
    );
    return '$_temp0';
  }

  @override
  String accountWeeks(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count semaines',
      one: '$count semaine',
    );
    return '$_temp0';
  }

  @override
  String get accountDeleteTitle => 'Supprimer votre compte ?';

  @override
  String get accountDeleteBody =>
      'Cette action est irréversible au-delà de 30 jours. Saisissez DELETE pour confirmer.';

  @override
  String get accountTypeDelete => 'Saisissez DELETE';

  @override
  String get accountSignOutTitle => 'Se déconnecter de DJL Cloud ?';

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get notificationsMarkAllRead => 'Tout marquer comme lu';

  @override
  String get notificationsCaughtUp => 'Vous êtes à jour';

  @override
  String get notificationsEmptyHint => 'Les tâches terminées apparaîtront ici.';

  @override
  String get notificationsTaskComplete => 'Tâche terminée';

  @override
  String get notificationsLoadMore => 'Afficher plus';

  @override
  String notificationsStatus(String status) {
    String _temp0 = intl.Intl.selectLogic(status, {
      'succeeded': 'réussie',
      'failed': 'en échec',
      'other': '$status',
    });
    return '$_temp0';
  }

  @override
  String get notificationsTaskStopped => 'Tâche arrêtée';

  @override
  String get notificationsTaskFinished => 'Tâche terminée';

  @override
  String get notificationsOpenResult => 'Ouvrez DJL pour voir le résultat';

  @override
  String get notificationsDismiss => 'Ignorer la notification';

  @override
  String get reportOffensive => 'Offensant ou haineux';

  @override
  String get reportHarmful => 'Nuisible ou dangereux';

  @override
  String get reportWrong => 'Faux ou trompeur';

  @override
  String get reportOther => 'Autre chose';

  @override
  String get reportThanks => 'Merci. Nous allons examiner cette réponse.';

  @override
  String get reportTitle => 'Signaler cette réponse';

  @override
  String get reportRateLimited =>
      'Trop de signalements pour le moment. Réessayez plus tard.';

  @override
  String get reportFailed => 'Impossible d’envoyer le signalement. Réessayez.';

  @override
  String get reportIntro =>
      'DJL examine les signalements pour garantir des réponses sûres. Quel est le problème ?';

  @override
  String get reportDetailsHint => 'Ajouter des détails (facultatif)';

  @override
  String get reportSending => 'Envoi…';

  @override
  String get reportSend => 'Envoyer le signalement';

  @override
  String get attachmentsNoApp =>
      'Aucune app ne peut ouvrir ce fichier ici. Choisissez-en une à laquelle l’envoyer.';

  @override
  String get attachmentsOpenFailed => 'Impossible d’ouvrir ce fichier';

  @override
  String get attachmentsCheckMac =>
      'Vérifiez que votre ordinateur est connecté, puis réessayez.';

  @override
  String get attachmentsImageUnshowable =>
      'Impossible d’afficher cette image ici';

  @override
  String get attachmentsOpenElsewhere => 'Ouvrir dans une autre app';

  @override
  String get attachmentsOpen => 'Ouvrir';

  @override
  String get attachmentsShare => 'Partager';

  @override
  String get imagesSquare => 'Carré';

  @override
  String get imagesLandscape => 'Paysage';

  @override
  String get imagesPortrait => 'Portrait';

  @override
  String get imagesOnePerRequest =>
      'Une image par demande. Vous pouvez quitter la discussion pendant que DJL travaille.';

  @override
  String get imagesCreate => 'Créer une image';

  @override
  String get imagesMakeYours => 'Créez quelque chose qui vous ressemble.';

  @override
  String get imagesDescribe =>
      'Décrivez le sujet, le style et les détails que vous imaginez.';

  @override
  String get imagesPromptHint =>
      'Un atelier paisible dans la lumière du matin…';

  @override
  String get imagesShape => 'Format';

  @override
  String get imagesNotConfigured =>
      'La génération d’images n’est pas encore configurée sur ce serveur. Vos images enregistrées restent disponibles.';

  @override
  String get imagesStarting => 'Démarrage…';

  @override
  String get imagesOpenImage => 'Ouvrir l’image';

  @override
  String get imagesGenerated => 'Image générée';

  @override
  String get imagesOpenChat => 'Ouvrir la discussion';

  @override
  String get imagesActions => 'Actions sur l’image';

  @override
  String get imagesEditInChat => 'Modifier dans la discussion';

  @override
  String get imagesTitle => 'Images';

  @override
  String get imagesYourImages => 'Vos images';

  @override
  String get imagesEmpty =>
      'Créez une image : elle apparaîtra ici, prête à être enregistrée ou partagée.';

  @override
  String get imagesEmptyNotConfigured =>
      'La création d’images n’est pas encore configurée. Les images enregistrées apparaîtront ici.';

  @override
  String get imagesLoadMore => 'Afficher plus';

  @override
  String get imagesYourImage => 'Votre image';

  @override
  String get imagesShare => 'Partager';

  @override
  String get imagesSaveToPhotos => 'Enregistrer dans Photos';

  @override
  String get imagesSaved => 'Enregistrée dans Photos.';

  @override
  String get authSocialNotConfigured =>
      'La connexion n’est pas configurée pour cette app. Continuez avec votre e-mail.';

  @override
  String get authSocialOpenFailed =>
      'Impossible d’ouvrir la connexion. Réessayez.';

  @override
  String get authSignInOptionsFailed =>
      'Impossible de charger les options de connexion.';

  @override
  String get authCloudSignInFailed =>
      'Impossible de se connecter à DJL Cloud. Réessayez.';

  @override
  String get authSecureStorageFailed =>
      'Impossible d’ouvrir le stockage sécurisé. Déverrouillez votre appareil et réessayez.';

  @override
  String get authCheckEmailForCode =>
      'Consultez vos e-mails pour obtenir un code de vérification.';

  @override
  String get authRequestSent => 'Demande envoyée. Consultez vos e-mails.';

  @override
  String get authCloudDataNotCleared =>
      'Certaines données Cloud enregistrées n’ont pas pu être effacées.';

  @override
  String get authLinkOpenFailed => 'Impossible d’ouvrir ce lien. Réessayez.';

  @override
  String get authWelcomeTitle => 'Bienvenue dans DJL';

  @override
  String get authWelcomeSubtitle =>
      'Vos idées, vos discussions et votre ordinateur.\nRéunis dans DJL.';

  @override
  String get authRetrySignInOptions => 'Recharger les options de connexion';

  @override
  String get authLoadingSignInOptions => 'Chargement des options de connexion';

  @override
  String get authContinueWithApple => 'Continuer avec Apple';

  @override
  String get authContinueWithGoogle => 'Continuer avec Google';

  @override
  String get authContinueWithEmail => 'Continuer avec un e-mail';

  @override
  String get authPairWithMac => 'Jumeler avec un ordinateur';

  @override
  String get authNoMacHint =>
      'Pas d’ordinateur ? Connectez-vous pour discuter avec DJL Cloud.';

  @override
  String get authTerms => 'Conditions';

  @override
  String get authPrivacy => 'Confidentialité';

  @override
  String get authVerifyAndContinue => 'Vérifier et continuer';

  @override
  String get authSignIn => 'Se connecter';

  @override
  String get authEmailMeCode => 'Recevoir un code par e-mail';

  @override
  String get authCreateAccount => 'Créer un compte';

  @override
  String get authSignInIncomplete =>
      'Impossible de finaliser la connexion. Réessayez.';

  @override
  String get authPassword => 'Mot de passe';

  @override
  String get authEmailCode => 'Code par e-mail';

  @override
  String get authName => 'Nom';

  @override
  String get authEmail => 'E-mail';

  @override
  String get authSixDigitCode => 'Code à 6 chiffres';

  @override
  String authCodeSent(String email) {
    return 'Nous avons envoyé un code à $email. Il expire dans 10 minutes.';
  }

  @override
  String get authCreateAccountHint =>
      'Au moins 10 caractères. Nous vous enverrons un code par e-mail pour confirmer votre adresse.';

  @override
  String get authResendCode => 'Renvoyer le code';

  @override
  String authResendIn(int seconds) {
    return 'Renvoyer dans $seconds s';
  }

  @override
  String get authUseAnotherEmail => 'Utiliser une autre adresse';

  @override
  String get authForgotPassword => 'Mot de passe oublié ?';

  @override
  String get authResetPassword => 'Réinitialiser le mot de passe';

  @override
  String get authPasswordUpdated => 'Mot de passe mis à jour';

  @override
  String get authSignInWithNewPassword =>
      'Connectez-vous avec votre nouveau mot de passe.';

  @override
  String get authBackToSignIn => 'Retour à la connexion';

  @override
  String get authNewPassword => 'Nouveau mot de passe';

  @override
  String get authRecoveryHint =>
      'Nous enverrons un code de récupération si un compte existe pour cette adresse.';

  @override
  String get authRecoveryCodeHint =>
      'Saisissez votre code de récupération et un mot de passe de 10 à 256 caractères.';

  @override
  String get authSendRecoveryCode => 'Envoyer le code de récupération';

  @override
  String get chatUiWorktreeHandoffFailed =>
      'Échec du transfert vers l’arbre de travail';

  @override
  String get chatUiOk => 'OK';

  @override
  String get chatUiSelectFolder => 'Choisir un dossier';

  @override
  String get chatUiBrowseFolders => 'Parcourir les dossiers locaux…';

  @override
  String get chatUiBranchOpenElsewhere => 'Branche déjà ouverte ailleurs';

  @override
  String chatUiBranchOpenElsewhereChat(String branch) {
    return '« $branch » est déjà extraite dans un autre arbre de travail. Ouvrez cette discussion pour y continuer.';
  }

  @override
  String chatUiBranchOpenElsewhereSidebar(String branch) {
    return '« $branch » est déjà extraite dans un autre arbre de travail. Ouvrez cette discussion depuis la barre latérale pour y continuer.';
  }

  @override
  String get chatUiOpenChat => 'Ouvrir la discussion';

  @override
  String get chatUiWorktreeChatGone =>
      'La discussion de l’arbre de travail n’est plus disponible. Ouvrez-la depuis la barre latérale.';

  @override
  String get chatUiPhotoLibrary => 'Photothèque';

  @override
  String get chatUiTakePhoto => 'Prendre une photo';

  @override
  String get chatUiPlanMode => 'Mode planification';

  @override
  String get chatUiFastMode => 'Mode rapide';

  @override
  String get chatUiImage => 'Image';

  @override
  String get chatUiOpensThreadLocation =>
      'Ouvre l’emplacement de la discussion';

  @override
  String get chatUiDesktopChat => 'Discussion sur l’ordinateur';

  @override
  String get chatUiNewThread => 'Nouvelle discussion';

  @override
  String get chatUiNewThreadHint =>
      'Choisissez ci-dessous qui s’en charge. Chacun utilise votre propre connexion sur votre Mac.';

  @override
  String chatUiTryPrompt(String prompt) {
    return 'Essayez : $prompt';
  }

  @override
  String get chatUiAgentDock => 'Agents';

  @override
  String chatUiAgentChooseModel(String agent, String model) {
    return '$agent, $model. Choisir un modèle';
  }

  @override
  String get chatUiHandOffToDesktop => 'Transférer vers l’ordinateur';

  @override
  String get chatUiHandOffToLocal => 'Transférer en local';

  @override
  String get chatUiHandOffToWorktree => 'Transférer vers un arbre de travail';

  @override
  String get chatUiGoal => 'Objectif';

  @override
  String get chatUiForkChat => 'Dupliquer cette discussion';

  @override
  String get chatUiForkIntoFolder => 'Dupliquer dans un autre dossier';

  @override
  String get chatUiForkIntoWorktree =>
      'Dupliquer dans un nouvel arbre de travail';

  @override
  String get chatUiWorkspaceFiles => 'Fichiers de l’espace de travail';

  @override
  String get chatUiTurnChanges => 'Modifications par tour et restauration';

  @override
  String get chatUiRefreshFromDesktop => 'Actualiser depuis l’ordinateur';

  @override
  String get chatUiDesktopDisconnected =>
      'Ordinateur déconnecté. Votre message n’a pas été renvoyé.';

  @override
  String get chatUiLinkedPositionUnavailable =>
      'La position liée n’est pas disponible dans l’historique chargé.';

  @override
  String get chatUiReviewResponseChanges =>
      'Examiner les modifications exactes de la réponse';

  @override
  String get chatUiResponseUndone => 'Réponse annulée';

  @override
  String get chatUiUndoResponse => 'Annuler cette réponse';

  @override
  String get chatUiApprovalRequired => 'Approbation requise';

  @override
  String get chatUiApprovalSent =>
      'Réponse envoyée. En attente de l’ordinateur.';

  @override
  String get chatUiDecline => 'Refuser';

  @override
  String get chatUiApproveOnce => 'Approuver une fois';

  @override
  String get chatUiBranch => 'Branche';

  @override
  String get chatUiPreparingWorktree => 'Préparation de l’arbre de travail…';

  @override
  String get chatUiNewWorktree => 'Nouvel arbre de travail';

  @override
  String chatUiGoalChip(String status, String elapsed) {
    return 'Objectif $status · $elapsed';
  }

  @override
  String get chatUiReturnToParent => 'Revenir à la discussion parente';

  @override
  String chatUiReturnTo(String title) {
    return 'Revenir à $title';
  }

  @override
  String get chatUiAskDjl => 'Demander à DJL';

  @override
  String get chatUiFollowUp => 'Poursuivre';

  @override
  String get workspaceRestoreFailed =>
      'L’ordinateur n’a pas confirmé la restauration. Actualisez avant de réessayer.';

  @override
  String workspaceRestoredFiles(int count) {
    return '$count fichiers restaurés.';
  }

  @override
  String get workspaceBackupSaved =>
      ' Un point de sauvegarde a été enregistré sur votre ordinateur.';

  @override
  String get workspaceNoLocalFolders =>
      'Aucun dossier local n’est disponible sur cet appareil.';

  @override
  String get workspaceUndoReviewChanged =>
      'La réponse ou la connexion a changé. Rouvrez cet aperçu.';

  @override
  String get workspaceUndoPreviewFailed =>
      'Impossible de prévisualiser le patch exact. Actualisez l’aperçu avant de réessayer.';

  @override
  String get workspaceUndoRepositoryChanged =>
      'La réponse ou le dépôt a changé. Rouvrez cet aperçu.';

  @override
  String get workspaceUndoResultUnknownChanged =>
      'La connexion ou la réponse a changé. Le résultat de l’annulation est inconnu ; actualisez et vérifiez-le.';

  @override
  String get workspaceUndoRefused =>
      'L’ordinateur n’a pas annulé la réponse. Vérifiez les conflits actuels et les fichiers indexés.';

  @override
  String get workspaceUndoResultUnknown =>
      'Le résultat de l’annulation est inconnu. Actualisez et vérifiez le patch exact avant une nouvelle tentative.';

  @override
  String get workspaceUndoSaveAfterSuccessFailed =>
      'L’annulation a réussi, mais l’enregistrement ou l’actualisation du résultat local a échoué. Reconnectez-vous pour vérifier les fichiers.';

  @override
  String get workspaceUndoSaveFailed =>
      'Impossible d’enregistrer le résultat de l’annulation. Reconnectez-vous et vérifiez les fichiers actuels.';

  @override
  String get workspaceUndoTitle => 'Annuler cette réponse';

  @override
  String workspaceUndoWorkspace(String path) {
    return 'Espace de travail : $path';
  }

  @override
  String get workspaceUndoIntro =>
      'Examinez les modifications exactes de cette réponse. Les modifications ultérieures sont conservées là où le patch inverse peut s’appliquer. L’ordinateur vérifie à nouveau les conflits quand vous confirmez.';

  @override
  String get workspaceUndoOverlap =>
      'D’autres réponses touchent ces fichiers. Vérifiez attentivement : l’annulation peut chevaucher des modifications de cette discussion ou d’une autre.';

  @override
  String get workspaceUndoUncertain =>
      'Le résultat d’une annulation précédente est inconnu. Actualisez cet aperçu et examinez les fichiers actuels avant de confirmer une nouvelle tentative.';

  @override
  String get workspaceUndoStale =>
      'Cet aperçu n’est plus à jour. Fermez-le et rouvrez la réponse.';

  @override
  String get workspaceUndoDone => 'Cette réponse a été annulée.';

  @override
  String workspaceUndoStagedBlock(String files) {
    return 'Des fichiers indexés bloquent l’annulation : $files';
  }

  @override
  String workspaceUndoConflict(String conflict) {
    return 'Conflit : $conflict';
  }

  @override
  String get workspaceUndoCannotReverse =>
      'L’ordinateur ne peut pas inverser ce patch sans risque.';

  @override
  String get workspaceClose => 'Fermer';

  @override
  String get workspaceRefreshReview => 'Actualiser l’aperçu';

  @override
  String get workspaceUndoResponse => 'Annuler la réponse';

  @override
  String get workspaceConflictFallback => 'Conflit';

  @override
  String get workspaceAlreadyUndone => 'Cette réponse a déjà été annulée.';

  @override
  String get workspaceStillRunning => 'Cette réponse est toujours en cours.';

  @override
  String get workspaceNoDesktopWorkspace =>
      'La réponse n’a pas d’espace de travail sur l’ordinateur.';

  @override
  String get workspaceNoPatchCaptured =>
      'Aucun patch exact pris en charge n’a été enregistré pour cette réponse.';

  @override
  String get workspaceRestoreTitle =>
      'Restaurer l’espace de travail avant ce tour ?';

  @override
  String get workspaceRestoreBody =>
      'Cette action remplace les fichiers actuels de l’espace de travail et supprime les fichiers non suivis. Vérifiez les fichiers concernés avant de restaurer. L’ordinateur enregistre d’abord un point de sauvegarde.';

  @override
  String get workspaceNoAffectedFiles => 'Aucun fichier concerné.';

  @override
  String get workspaceStagedFiles => 'Fichiers indexés';

  @override
  String get workspaceUntrackedFiles => 'Fichiers non suivis';

  @override
  String get workspaceRestoreFiles => 'Restaurer les fichiers';

  @override
  String get workspaceTurnChanges => 'Modifications par tour';

  @override
  String get workspaceReloadTurnChanges => 'Recharger les modifications';

  @override
  String get workspaceConversationTurn => 'Tour de discussion';

  @override
  String workspaceTurnNumber(int number) {
    return 'Tour $number';
  }

  @override
  String get workspaceNoSavedChanges =>
      'Aucune modification enregistrée pour ce tour.';

  @override
  String get workspaceNoCompletedTurns => 'Aucun tour terminé pour l’instant.';

  @override
  String get workspaceChooseTurn =>
      'Choisissez un tour pour voir les modifications enregistrées de l’espace de travail.';

  @override
  String get workspaceStopBeforeRestore =>
      'Arrêtez le tour en cours avant de restaurer des fichiers.';

  @override
  String get workspacePreviewRestore =>
      'Prévisualiser la restauration avant ce tour';

  @override
  String get workspaceFileFallbackTitle => 'Fichier de l’espace de travail';

  @override
  String get workspaceCopyFileContents => 'Copier le contenu du fichier';

  @override
  String get workspaceFileContentsCopied => 'Contenu du fichier copié.';

  @override
  String get workspaceReloadFile => 'Recharger le fichier';

  @override
  String get workspaceFilePathOnMac => 'Chemin du fichier sur votre ordinateur';

  @override
  String get workspaceSegmentText => 'Texte';

  @override
  String get workspaceSegmentImage => 'Image';

  @override
  String get workspaceOpen => 'Ouvrir';

  @override
  String get workspaceSvgRenderFailed => 'Impossible d’afficher ce SVG.';

  @override
  String get workspaceImageRenderFailed =>
      'Ce format d’image ne peut pas être affiché sur cet appareil.';

  @override
  String get workspaceOpenFileToPreview =>
      'Ouvrez un fichier de l’espace de travail pour le prévisualiser.';

  @override
  String get workspaceSavedToPhotos => 'Enregistrée dans Photos.';

  @override
  String get workspaceImageTitle => 'Image';

  @override
  String get workspaceOk => 'OK';

  @override
  String get workspaceLoadingFile => 'Chargement du fichier';

  @override
  String get workspaceUnableToLoadFile => 'Impossible de charger le fichier.';

  @override
  String get workspaceRetry => 'Réessayer';

  @override
  String get workspaceCloseFilePreview => 'Fermer l’aperçu du fichier';

  @override
  String get workspaceDone => 'OK';

  @override
  String get workspaceFindInFile => 'Rechercher dans le fichier';

  @override
  String workspaceLineCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count lignes',
      one: '$count ligne',
    );
    return '$_temp0';
  }

  @override
  String workspaceByteCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count octets',
      one: '$count octet',
    );
    return '$_temp0';
  }

  @override
  String get workspaceCloseSvgPreview => 'Fermer l’aperçu SVG';

  @override
  String get workspaceReloadSvgPreview => 'Recharger l’aperçu SVG';

  @override
  String get workspaceShare => 'Partager';

  @override
  String get workspaceSaveToPhotos => 'Enregistrer dans Photos';

  @override
  String get workspaceUnableToDisplayImage => 'Impossible d’afficher l’image.';

  @override
  String get workspaceFileContents => 'Contenu du fichier';

  @override
  String get workspaceSearching => 'Recherche…';

  @override
  String workspaceMatchPosition(int index, int total) {
    return '$index sur $total';
  }

  @override
  String get workspacePreviousMatch => 'Résultat précédent';

  @override
  String get workspaceNextMatch => 'Résultat suivant';

  @override
  String get workspaceCloseFind => 'Fermer la recherche';

  @override
  String get workspaceAddLocalFolder => 'Ajouter un dossier local';

  @override
  String get workspaceCreateFolderOnMac => 'Créer un dossier sur l’ordinateur';

  @override
  String get workspaceUse => 'Utiliser';

  @override
  String get workspaceParentFolder => 'Dossier parent';

  @override
  String get workspaceSearchingFolders => 'Recherche de dossiers…';

  @override
  String get workspaceLoading => 'Chargement';

  @override
  String get workspaceNoMatchingFolders =>
      'Aucun dossier correspondant dans ce dossier.';

  @override
  String get workspaceNoChildFolders => 'Aucun sous-dossier ici.';

  @override
  String get workspaceSearchFolders => 'Rechercher un dossier';

  @override
  String get workspaceClearFolderSearch => 'Effacer la recherche';

  @override
  String get workspaceLocations => 'Emplacements';

  @override
  String get workspaceCurrentFolder => 'Dossier actuel';

  @override
  String get workspaceLoadingFolders => 'Chargement des dossiers…';

  @override
  String get workspaceNoFolderSelected => 'Aucun dossier sélectionné.';

  @override
  String get workspaceMatchingFolders => 'Dossiers correspondants';

  @override
  String get workspaceFolders => 'Dossiers';

  @override
  String get workspaceNewFolder => 'Nouveau dossier';

  @override
  String get workspaceNewFolderBody =>
      'Créez ce dossier sur votre appareil et démarrez-y une discussion.';

  @override
  String get workspaceFolderName => 'Nom du dossier';

  @override
  String get workspaceCreate => 'Créer';

  @override
  String get workspaceDesktopChangedPicker =>
      'L’ordinateur connecté a changé. Rouvrez le sélecteur de projet.';

  @override
  String get workspaceDesktopChanged =>
      'L’ordinateur connecté a changé. Rouvrez cet espace de travail.';

  @override
  String get workspaceChooseWorkspaceFirst =>
      'Choisissez d’abord un espace de travail sur votre ordinateur.';

  @override
  String get workspaceNoTextInPreview =>
      'L’aperçu du fichier ne contenait pas de texte. Rechargez-le depuis l’espace de travail.';

  @override
  String get workspaceNoImageInPreview =>
      'L’aperçu de l’image ne contenait pas de données. Rechargez-le depuis l’espace de travail.';

  @override
  String get workspaceRestorePreviewOtherWorkspace =>
      'Cet aperçu de restauration appartient à un autre espace de travail. Prévisualisez-le à nouveau.';

  @override
  String get cloudChatNewChat => 'Nouvelle discussion';

  @override
  String get cloudChatLostConnection =>
      'Connexion perdue. Touchez Reconnecter pour reprendre cette réponse.';

  @override
  String get cloudChatImageToEdit => 'Image à modifier';

  @override
  String get cloudChatNoContent => 'Réponse vide.';

  @override
  String get cloudChatThinking => 'Réflexion…';

  @override
  String get cloudChatResponseStopped => 'Réponse arrêtée.';

  @override
  String get cloudChatResponseFailed => 'La réponse a échoué.';

  @override
  String get cloudChatWaitingForUsageReset =>
      'En attente de la réinitialisation des limites.';

  @override
  String get cloudChatModelChoiceLoadFailed =>
      'Impossible de charger votre choix de modèle. Réessayez.';

  @override
  String get cloudChatModelChoiceSaveFailed =>
      'Impossible d’enregistrer votre choix de modèle. Réessayez.';

  @override
  String get cloudChatDraftSaveFailed =>
      'Impossible d’enregistrer votre brouillon. Gardez le texte ici et réessayez.';

  @override
  String get cloudChatDraftLoadFailed =>
      'Impossible de charger votre brouillon. Réessayez avant de le modifier.';

  @override
  String get cloudChatInterruptedImage =>
      'Une demande d’image interrompue est enregistrée en lieu sûr. Réessayez pour vérifier son résultat.';

  @override
  String get cloudChatInterruptedMessage =>
      'Un message interrompu est enregistré en lieu sûr. Réessayez pour vérifier son résultat.';

  @override
  String get cloudChatModelCannotViewImages =>
      'Choisissez un modèle capable de voir les images avant d’envoyer cette pièce jointe.';

  @override
  String get cloudChatImageGenerationUnavailable =>
      'La génération d’images n’est pas configurée pour ce service.';

  @override
  String get cloudChatUseBankedResetTitle =>
      'Utiliser une réinitialisation en réserve ?';

  @override
  String get cloudChatUseBankedResetBody =>
      'Vos limites sur 5 heures et hebdomadaire repartent de zéro dès maintenant, et votre semaine recommence aujourd’hui.';

  @override
  String get cloudChatUseReset => 'Utiliser';

  @override
  String get cloudChatLimitFreesSoon => 'Votre limite se libère bientôt.';

  @override
  String get cloudChatResetsNow => 'Réinitialisation maintenant.';

  @override
  String get cloudChatResetsTomorrow => 'Réinitialisation demain.';

  @override
  String cloudChatResetsInDays(int days) {
    return 'Réinitialisation dans $days jours.';
  }

  @override
  String cloudChatResetsOn(String date) {
    return 'Réinitialisation le $date.';
  }

  @override
  String get cloudChatResetsInAMoment => 'Réinitialisation dans un instant.';

  @override
  String cloudChatResetsInMinutes(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'Réinitialisation dans $minutes minutes.',
      one: 'Réinitialisation dans $minutes minute.',
    );
    return '$_temp0';
  }

  @override
  String cloudChatResetsInHours(int hours) {
    String _temp0 = intl.Intl.pluralLogic(
      hours,
      locale: localeName,
      other: 'Réinitialisation dans $hours heures.',
      one: 'Réinitialisation dans $hours heure.',
    );
    return '$_temp0';
  }

  @override
  String get cloudChatUsageLimitReached =>
      'Vous avez atteint votre limite d’utilisation';

  @override
  String get cloudChatRetryUsage => 'Recharger l’utilisation';

  @override
  String cloudChatUseBankedReset(int count) {
    return 'Utiliser une réinitialisation en réserve ($count restantes)';
  }

  @override
  String get cloudChatPickerFailed =>
      'Impossible d’ouvrir le sélecteur. Veuillez réessayer.';

  @override
  String get cloudChatModel => 'Modèle';

  @override
  String get cloudChatShareLink => 'Partager le lien';

  @override
  String get cloudChatTaskPrompt => 'Sur quoi DJL doit-il travailler ?';

  @override
  String get cloudChatHowCanIHelp => 'Comment puis-je vous aider ?';

  @override
  String get cloudChatTaskHint =>
      'Lancez une tâche et revenez au résultat quand il est prêt.';

  @override
  String cloudChatStepProgress(String step, String total) {
    return 'Étape $step sur $total';
  }

  @override
  String get cloudChatRetry => 'Réessayer';

  @override
  String get cloudChatRetryDraft => 'Recharger le brouillon';

  @override
  String get cloudChatRetryModelChoice => 'Recharger le choix du modèle';

  @override
  String get cloudChatMessageHint => 'Écrire à DJL';

  @override
  String get cloudChatAttachTooltip => 'Joindre un fichier ou une image';

  @override
  String get cloudChatCreateImage => 'Créer une image';

  @override
  String get cloudChatChooseFile => 'Choisir un fichier';

  @override
  String get cloudChatPhotoLibrary => 'Photothèque';

  @override
  String get cloudChatCamera => 'Appareil photo';

  @override
  String get cloudChatTaskMode => 'Mode tâche';

  @override
  String get cloudChatTask => 'Tâche';

  @override
  String get cloudChatStopDictation => 'Arrêter la dictée';

  @override
  String get cloudChatStartDictation => 'Démarrer la dictée';

  @override
  String get cloudChatStopResponse => 'Arrêter la réponse';

  @override
  String get cloudChatSendMessage => 'Envoyer le message';

  @override
  String get cloudChatEditMessage => 'Modifier le message';

  @override
  String get cloudChatSend => 'Envoyer';

  @override
  String get cloudChatDisableWordWrap => 'Désactiver le retour à la ligne';

  @override
  String get cloudChatEnableWordWrap => 'Activer le retour à la ligne';

  @override
  String get cloudChatCopied => 'Copié';

  @override
  String get cloudChatCopyCode => 'Copier le code';

  @override
  String get cloudChatCodeLabel => 'Code';

  @override
  String get cloudChatEdit => 'Modifier';

  @override
  String get cloudChatPreviousBranch => 'Version précédente';

  @override
  String get cloudChatNextBranch => 'Version suivante';

  @override
  String get cloudChatCopyMessage => 'Copier le message';

  @override
  String get cloudChatRegenerateReply => 'Régénérer la réponse';

  @override
  String get cloudChatStopReading => 'Arrêter la lecture';

  @override
  String get cloudChatReadAloud => 'Lire à voix haute';

  @override
  String get cloudChatReportAnswer => 'Signaler cette réponse';

  @override
  String cloudChatToolResult(String name, String status) {
    return '$name · $status';
  }

  @override
  String get cloudChatToolFailed => 'Échec';

  @override
  String get cloudChatToolDone => 'Terminé';

  @override
  String get cloudChatNeedsNewerVersion =>
      'Ce message contient du contenu qui nécessite une version plus récente.';

  @override
  String get cloudChatImageUnavailableRetry => 'Image indisponible · Réessayer';

  @override
  String get cloudChatConversationImage => 'Image de la discussion';

  @override
  String get cloudChatImageDisplayFailed =>
      'Impossible d’afficher cette image.';

  @override
  String get cloudChatShareFailed =>
      'Impossible d’ouvrir le partage. Réessayez.';

  @override
  String get cloudChatShareLinkCreated => 'Lien de partage créé';

  @override
  String get cloudChatShareLinkBody =>
      'Toute personne disposant du lien peut lire cette discussion dans son état actuel. Les messages envoyés ensuite ne sont pas partagés.';

  @override
  String get cloudChatCopyLink => 'Copier le lien';

  @override
  String get cloudChatShare => 'Partager';

  @override
  String get conversationsPinned => 'Épinglées';

  @override
  String get conversationsPinnedEmpty =>
      'Touchez longuement une discussion pour l’épingler.';

  @override
  String get conversationsRecentEmpty => 'Vos discussions apparaissent ici.';

  @override
  String get conversationsCloudConversationHint => 'Discussion Cloud';

  @override
  String get conversationsChat => 'Discussion';

  @override
  String get conversationsSearchChats => 'Rechercher';

  @override
  String get conversationsRemote => 'À distance';

  @override
  String get conversationsRecentChats => 'Discussions récentes';

  @override
  String get conversationsLoadMore => 'Afficher plus';

  @override
  String get conversationsSettings => 'Paramètres';

  @override
  String get conversationsArchivedChats => 'Discussions archivées';

  @override
  String get conversationsRestore => 'Restaurer';

  @override
  String get conversationsNoArchivedChats => 'Aucune discussion archivée';

  @override
  String get conversationsPin => 'Épingler';

  @override
  String get conversationsUnpin => 'Désépingler';

  @override
  String get conversationsRename => 'Renommer';

  @override
  String get conversationsArchive => 'Archiver';

  @override
  String get conversationsDelete => 'Supprimer';

  @override
  String get conversationsDeleteChatQuestion => 'Supprimer cette discussion ?';

  @override
  String get plansCompleted => 'Terminé';

  @override
  String get plansInProgress => 'En cours';

  @override
  String get plansPending => 'À faire';

  @override
  String get plansOpenActivePlan => 'Ouvrir le plan en cours';

  @override
  String get plansPlan => 'Plan';

  @override
  String plansStepOf(int current, int total) {
    return 'Étape $current sur $total';
  }

  @override
  String plansStepFraction(int current, int total) {
    return 'Étape $current/$total';
  }

  @override
  String plansStatusValue(String status, String position) {
    return '$status, $position';
  }

  @override
  String get plansImage => 'Image';

  @override
  String get plansActivePlan => 'Plan en cours';

  @override
  String get plansDone => 'OK';

  @override
  String get plansNoLongerAvailable => 'Ce plan n’est plus disponible.';

  @override
  String get plansProposedPlan => 'Plan proposé';

  @override
  String get plansCollapsePlan => 'Replier le plan';

  @override
  String get plansExpandPlan => 'Déplier le plan';

  @override
  String get plansCollapse => 'Replier';

  @override
  String get plansExpand => 'Déplier';

  @override
  String get plansStarting => 'Démarrage…';

  @override
  String get plansImplement => 'Mettre en œuvre';

  @override
  String get plansNextStepQuestion => 'Que doit produire Codex ensuite ?';

  @override
  String get plansNextStepHeader => 'Étape suivante';

  @override
  String get voiceAllowMicrophone =>
      'Autorisez l’accès au micro et à la reconnaissance vocale dans les réglages de l’appareil pour dicter.';

  @override
  String get voiceDictationUnavailable =>
      'La dictée sur l’appareil n’est pas disponible pour cette langue ou cet appareil. Vous pouvez toujours écrire votre message.';

  @override
  String get voiceSpeechAccessRequired =>
      'Autorisez l’accès au micro et à la reconnaissance vocale dans les réglages de l’appareil. La reconnaissance vocale sur l’appareil doit être disponible pour votre langue.';

  @override
  String get voiceInputUnavailable =>
      'La saisie vocale n’est pas disponible. Vous pouvez toujours écrire votre message.';

  @override
  String get voiceStopFailed => 'Impossible d’arrêter la saisie vocale.';

  @override
  String get voicePlaybackUnavailable =>
      'La lecture vocale n’est pas disponible sur cet appareil.';

  @override
  String get voiceStopUnclean =>
      'La saisie vocale ne s’est pas arrêtée correctement. Fermez cet écran avant de continuer.';

  @override
  String get goalsStatusActive => 'Actif';

  @override
  String get goalsStatusPaused => 'En pause';

  @override
  String get goalsStatusBlocked => 'Bloqué';

  @override
  String get goalsStatusUsageLimited => 'Limite d’utilisation atteinte';

  @override
  String get goalsStatusBudgetLimited => 'Budget atteint';

  @override
  String get goalsStatusComplete => 'Terminé';

  @override
  String goalsTokenUsage(String used, String budget) {
    return '$used / $budget jetons';
  }

  @override
  String get goalsUnsupported =>
      'Les objectifs ne sont pas disponibles dans cet environnement. Mettez à jour Codex sur votre ordinateur et activez les objectifs.';

  @override
  String get goalsEphemeral =>
      'Les objectifs nécessitent une discussion enregistrée. Cette discussion est temporaire.';

  @override
  String get goalsDesktopChanged =>
      'L’ordinateur connecté a changé. Rouvrez cet objectif.';

  @override
  String get goalsOtherChatGoal =>
      'L’environnement a renvoyé l’objectif d’une autre discussion.';

  @override
  String get goalsBudgetInvalid =>
      'Le budget de jetons doit être un nombre entier positif.';

  @override
  String get goalsUnexpectedResponse =>
      'L’environnement a renvoyé une réponse inattendue pour l’objectif.';

  @override
  String get goalsReconnect =>
      'Reconnectez-vous à votre ordinateur pour gérer cet objectif.';

  @override
  String get goalsDescribeFirst => 'Décrivez d’abord l’objectif.';

  @override
  String get goalsReplaceTitle => 'Remplacer l’objectif actuel ?';

  @override
  String get goalsReplaceBody =>
      'Cet objectif n’est pas atteint. Le remplacer démarre un nouvel objectif et remet à zéro le suivi de son utilisation.';

  @override
  String get goalsReplaceAction => 'Remplacer l’objectif';

  @override
  String get goalsClearTitle => 'Effacer cet objectif ?';

  @override
  String get goalsClearBody =>
      'L’ordinateur cesse de poursuivre cet objectif et efface le suivi de sa progression.';

  @override
  String get goalsClearAction => 'Effacer l’objectif';

  @override
  String get goalsTitle => 'Objectif';

  @override
  String get goalsReload => 'Recharger l’objectif';

  @override
  String get goalsShowingLastKnown =>
      'Dernier objectif connu. Reconnectez-vous pour le gérer.';

  @override
  String get goalsNewGoal => 'Nouvel objectif';

  @override
  String get goalsEditGoal => 'Modifier l’objectif';

  @override
  String get goalsDescribeHint =>
      'Décrivez le résultat attendu, comment le vérifier et ce qui ne doit pas régresser.';

  @override
  String get goalsObjective => 'Objectif';

  @override
  String get goalsBudgetLabel => 'Budget de jetons (facultatif)';

  @override
  String get goalsBudgetHelper => 'Laissez vide pour ne pas fixer de budget.';

  @override
  String get goalsStart => 'Lancer l’objectif';

  @override
  String get goalsSave => 'Enregistrer l’objectif';

  @override
  String get goalsCancelEditing => 'Annuler la modification';

  @override
  String goalsTokensRemaining(String tokens) {
    return '$tokens jetons restants';
  }

  @override
  String get goalsActiveExplainer =>
      'L’ordinateur continue de travailler à cet objectif quand la discussion est inactive, jusqu’à ce qu’il soit atteint, mis en pause ou qu’une limite soit atteinte.';

  @override
  String get goalsPause => 'Mettre en pause';

  @override
  String get goalsResume => 'Reprendre l’objectif';

  @override
  String get goalsEditObjective => 'Modifier l’objectif';

  @override
  String get groupsKindSpreadsheet => 'Feuille de calcul';

  @override
  String get groupsKindText => 'Texte';

  @override
  String get groupsKindArchive => 'Archive';

  @override
  String get groupsKindImage => 'Image';

  @override
  String get groupsKindVideo => 'Vidéo';

  @override
  String get groupsKindAudio => 'Audio';

  @override
  String get groupsKindFile => 'Fichier';

  @override
  String get groupsMacUnreachable =>
      'Impossible de joindre votre ordinateur. Réessayez.';

  @override
  String get groupsCreateFailed => 'Impossible de créer le groupe. Réessayez.';

  @override
  String get groupsNewGroup => 'Nouveau groupe';

  @override
  String get groupsChooseMembers => 'Choisissez qui participe à la discussion.';

  @override
  String get groupsNameOptional => 'Nom (facultatif)';

  @override
  String get groupsCreateGroup => 'Créer le groupe';

  @override
  String groupsCreateGroupWith(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Créer un groupe avec $count agents',
      one: 'Créer un groupe avec $count agent',
    );
    return '$_temp0';
  }

  @override
  String get groupsSignInOnMac =>
      'Connectez-vous sur votre ordinateur pour l’utiliser';

  @override
  String get groupsUpdateMacTitle => 'Mettez à jour DJL sur votre ordinateur';

  @override
  String get groupsUpdateMacBody =>
      'Les discussions de groupe nécessitent la dernière version de DJL sur votre ordinateur. Mettez-la à jour, puis revenez.';

  @override
  String get groupsConnectMacTitle => 'Connectez-vous à votre ordinateur';

  @override
  String get groupsConnectMacBody =>
      'Les discussions de groupe se trouvent sur votre ordinateur. Elles apparaissent ici dès qu’il est connecté.';

  @override
  String get groupsLoadFailed => 'Impossible de charger vos groupes';

  @override
  String get groupsEmptyTitle => 'Réunissez vos agents dans une discussion';

  @override
  String get groupsEmptyBody =>
      'Posez votre question une seule fois : Claude, Codex et les autres répondent ensemble.';

  @override
  String groupsMemberWriting(String name) {
    return '$name écrit';
  }

  @override
  String groupsAgentsWriting(int count) {
    return '$count agents écrivent';
  }

  @override
  String get groupsPausedWaiting => 'En pause, vous attend';

  @override
  String groupsAgentCount(int count) {
    return '$count agents';
  }

  @override
  String get groupsMacDidNotKeepFile =>
      'Votre ordinateur n’a pas conservé le fichier.';

  @override
  String get groupsFileStillSending =>
      'Ce fichier est encore en cours d’envoi.';

  @override
  String get groupsMacTimeout =>
      'Votre ordinateur n’a pas répondu à temps. Vérifiez que DJL y est ouvert.';

  @override
  String get groupsMacNotConnected =>
      'Votre ordinateur n’est pas connecté pour le moment.';

  @override
  String groupsRemoveAttachment(String name) {
    return 'Retirer $name';
  }

  @override
  String get groupsSendingFiles => 'Envoi des fichiers';

  @override
  String groupsImageNamed(String name) {
    return 'Image $name';
  }

  @override
  String get groupsAttach => 'Joindre';

  @override
  String get groupsPhotos => 'Photos';

  @override
  String get groupsFiles => 'Fichiers';

  @override
  String groupsFileUnsupported(String name) {
    return 'Impossible d’envoyer $name. Formats acceptés : photos, PDF, Word, Excel, PowerPoint, fichiers texte et code.';
  }

  @override
  String groupsFileTooLarge(String name, String size) {
    return '$name dépasse $size.';
  }

  @override
  String groupsTooManyFiles(int count) {
    return 'Un message peut contenir $count fichiers.';
  }

  @override
  String get groupsOpenFailed =>
      'Impossible d’ouvrir cet élément. Veuillez réessayer.';

  @override
  String get groupsAskEveryoneTitle => 'Demander à tout le monde ?';

  @override
  String groupsAskEveryoneBody(int count) {
    return 'Les $count agents répondront à ce message.';
  }

  @override
  String get groupsDontAskAgain => 'Ne plus demander';

  @override
  String get groupsAskEveryone => 'Demander à tous';

  @override
  String get groupsGroupGone => 'Ce groupe n’est plus sur votre ordinateur.';

  @override
  String groupsSayHelloPrompt(String everyone) {
    return '$everyone Dites bonjour en une ligne.';
  }

  @override
  String get groupsReconnectingToMac => 'Reconnexion à votre ordinateur…';

  @override
  String groupsHeaderLabel(String name, int count) {
    return '$name, $count agents';
  }

  @override
  String get groupsMembers => 'Membres';

  @override
  String get groupsYou => 'Vous';

  @override
  String get groupsCouldNotReply => 'N’a pas pu répondre';

  @override
  String get groupsNothingToAdd => 'Rien à ajouter';

  @override
  String get groupsImageOnMac => 'Image sur votre ordinateur';

  @override
  String get groupsRemovedAgent => 'Agent retiré';

  @override
  String get groupsWaitingTurn => 'Attend son tour';

  @override
  String get groupsWriting => 'Écrit';

  @override
  String get groupsAttachTooltip => 'Joindre des fichiers ou des photos';

  @override
  String get groupsMentionAgent => 'Mentionner un agent';

  @override
  String get groupsMessageHint => 'Message';

  @override
  String get groupsStopAgents => 'Arrêter les agents';

  @override
  String get groupsEveryone => 'Tout le monde';

  @override
  String get groupsPausedTitle => 'Les agents ont fait une pause';

  @override
  String get groupsPausedBody =>
      'Ils discutent entre eux depuis un moment et ont encore des choses à dire.';

  @override
  String get groupsEndItHere => 'Arrêter là';

  @override
  String get groupsLetThemContinue => 'Les laisser continuer';

  @override
  String get groupsOfflineHint =>
      'Les messages apparaissent ici dès que votre ordinateur est connecté.';

  @override
  String get groupsLoadingMessages => 'Chargement des messages';

  @override
  String get groupsEveryoneIsHere => 'Tout le monde est là';

  @override
  String get groupsEmptyChatHint =>
      'Tapez @ pour choisir qui répond. Votre premier message est envoyé à tout le monde.';

  @override
  String get groupsAskEveryoneToSayHello => 'Demander à chacun de dire bonjour';

  @override
  String get groupsManageOnMac =>
      'Ajoutez ou retirez des agents dans DJL sur votre ordinateur.';

  @override
  String get groupsReady => 'Prêt';

  @override
  String get groupsStop => 'Arrêter';

  @override
  String get guardianLiveReason =>
      'Les approbations de nouvelle tentative ne sont disponibles que pendant la session en direct.';

  @override
  String get guardianExpiredReason =>
      'Cette nouvelle tentative n’est plus disponible. Attendez que Codex redemande l’action.';

  @override
  String get guardianDesktopReason =>
      'Approuvez cette nouvelle tentative dans Codex sur ordinateur.';

  @override
  String get guardianUnsafeReason =>
      'Cette action ne peut pas être relancée en toute sécurité ici. Approuvez-la dans Codex.';

  @override
  String get guardianSubmittedReason =>
      'Approbation envoyée. Vérifiez Codex avant de réessayer.';

  @override
  String get guardianUncertainReason =>
      'L’approbation n’est peut-être pas parvenue à Codex. Vérifiez Codex avant de réessayer.';

  @override
  String get guardianRequestedAction => 'Action demandée';

  @override
  String get guardianRunCommand => 'Exécuter une commande';

  @override
  String get guardianApplyFileChanges =>
      'Appliquer des modifications de fichiers';

  @override
  String guardianEditFile(String file) {
    return 'Modifier $file';
  }

  @override
  String guardianEditFiles(int count, String files) {
    return 'Modifier $count fichiers : $files';
  }

  @override
  String get guardianAccessNetwork => 'Accéder au réseau';

  @override
  String guardianAccessHost(String host) {
    return 'Accéder à $host';
  }

  @override
  String get guardianRequestPermissions =>
      'Demander des autorisations supplémentaires';

  @override
  String get guardianRequestNetwork => 'Demander l’accès au réseau';

  @override
  String get guardianRequestFileAccess => 'Demander l’accès aux fichiers';

  @override
  String get guardianRequestNetworkAndFileAccess =>
      'Demander l’accès au réseau et aux fichiers';

  @override
  String get guardianReviewing => 'Vérification';

  @override
  String get guardianApproved => 'Approuvé';

  @override
  String get guardianDenied => 'Refusé';

  @override
  String get guardianTimedOut => 'Délai dépassé';

  @override
  String get guardianStopped => 'Arrêté';

  @override
  String guardianUpdatedStatus(String status) {
    return 'Mis à jour ($status)';
  }

  @override
  String get guardianDetailsUnavailable =>
      'Détails de la vérification indisponibles.';

  @override
  String guardianAutoReviewTitle(String status) {
    return 'Vérification auto · $status';
  }

  @override
  String get guardianRiskLow => 'Risque faible';

  @override
  String get guardianRiskMedium => 'Risque moyen';

  @override
  String get guardianRiskHigh => 'Risque élevé';

  @override
  String guardianRiskOther(String level) {
    return 'Risque $level';
  }

  @override
  String guardianAuthorization(String value) {
    return 'Autorisation : $value';
  }

  @override
  String get guardianApprovalRecorded =>
      'Approbation enregistrée ; la nouvelle tentative sera tout de même vérifiée';

  @override
  String get guardianSubmittingApproval => 'Envoi de l’approbation…';

  @override
  String get guardianApproveOneRetry => 'Approuver une nouvelle tentative';

  @override
  String get subagentsSubagent => 'Sous-agent';

  @override
  String get subagentsSpawnAgent => 'Lancer un agent';

  @override
  String get subagentsWaitForAgents => 'Attendre les agents';

  @override
  String get subagentsUpdateAgent => 'Mettre à jour l’agent';

  @override
  String get subagentsResumeAgent => 'Reprendre l’agent';

  @override
  String get subagentsCloseAgent => 'Fermer l’agent';

  @override
  String get subagentsActivity => 'Activité des sous-agents';

  @override
  String get subagentsMetadataUnavailable =>
      'Métadonnées du sous-agent indisponibles';

  @override
  String get activityCommand => 'Commande';

  @override
  String get activityFileChanges => 'Modifications de fichiers';

  @override
  String activityFilesChanged(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count fichiers modifiés',
      one: '$count fichier modifié',
    );
    return '$_temp0';
  }

  @override
  String get activityToolActivity => 'Activité des outils';

  @override
  String get activityReadFile => 'Lecture d’un fichier';

  @override
  String activityReadValue(String value) {
    return 'Lecture de $value';
  }

  @override
  String get activitySearchFiles => 'Recherche de fichiers';

  @override
  String activitySearchValue(String value) {
    return 'Recherche de $value';
  }

  @override
  String get activityListFiles => 'Liste des fichiers';

  @override
  String activityListFilesValue(String value) {
    return 'Liste des fichiers $value';
  }

  @override
  String get statusTaskStatus => 'État des tâches';

  @override
  String get statusAllowed =>
      'L’état des tâches est autorisé sur cet appareil.';

  @override
  String get statusDenied =>
      'Autorisez l’état des tâches local dans les réglages de l’appareil. Les discussions fonctionnent sans.';

  @override
  String get statusUnsupported =>
      'L’état des tâches n’est pas disponible sur cet appareil.';

  @override
  String get statusChecking => 'Vérification de l’autorisation…';

  @override
  String get statusEnable => 'Activer';

  @override
  String get statusRefresh => 'Actualiser l’état des tâches';

  @override
  String get statusSystemSettings => 'Ouvrir les réglages';

  @override
  String pairingStateLabel(String state) {
    String _temp0 = intl.Intl.selectLogic(state, {
      'disconnected': 'déconnecté',
      'resolving': 'résolution',
      'connecting': 'connexion',
      'connected': 'connecté',
      'offline': 'ordinateur hors ligne',
      'suspended': 'suspendu',
      'other': '$state',
    });
    return '$_temp0';
  }

  @override
  String get settingsLanguage => 'Langue';

  @override
  String get settingsLanguageSystem => 'Langue du système';

  @override
  String get workspaceUndoNoExactPatch =>
      'Aucun patch unifié complet et exact n’a été enregistré.';

  @override
  String get workspaceUndoRenames =>
      'Les renommages ne peuvent pas être annulés ici.';

  @override
  String get workspaceUndoBinary =>
      'Les modifications binaires, de nom, de mode ou de lien symbolique ne peuvent pas être annulées ici.';

  @override
  String get aboutIntro =>
      'DJL runs your AI agents (Claude, Codex, Cursor, Gemini and others) on **your own computer**. This phone is a remote for it.';

  @override
  String get aboutIntroNote =>
      'Your projects, files and agent sessions stay on your computer. Some builds of this app can also use DJL Cloud, a hosted chat service with its own account.';

  @override
  String get aboutRouteTitle => 'How It Works';

  @override
  String get aboutRoutePhone => 'This phone';

  @override
  String get aboutRouteRelay => 'DJL relay';

  @override
  String get aboutRouteBridge => 'DJL bridge on your computer';

  @override
  String get aboutRouteServer => 'DJL server';

  @override
  String get aboutRouteAgents => 'Agent CLIs on your computer';

  @override
  String get aboutRouteViaEncrypted => 'end-to-end encrypted';

  @override
  String get aboutRouteViaLocal => 'on your computer';

  @override
  String aboutRouteHopLabel(String from, String to, String via) {
    return '$from to $to, $via';
  }

  @override
  String get aboutRouteNote =>
      'Messages always go through the relay (`api.slcor.com` unless your computer names another), never over your local network. Your computer then sends prompts to the AI provider each agent uses, under that provider\'s terms.';

  @override
  String get aboutPairingTitle => 'Pairing';

  @override
  String get aboutPairingQr =>
      'The QR code on your computer carries the relay address, a random session ID, your computer\'s public key and a one-time **pairing secret**. It expires after five minutes.';

  @override
  String get aboutPairingSecret =>
      'The pairing secret is never sent to the relay and never saved. Phone and computer each prove they know it, so the relay cannot pair a device of its own or swap in its own key.';

  @override
  String get aboutPairingCode =>
      'The ten-character code you can type instead is stretched with PBKDF2 (100,000 rounds). The relay only stores a lookup code derived from it.';

  @override
  String get aboutPairingTrust =>
      'After pairing, both devices remember each other\'s public identity and reconnect without scanning again until you reset the pairing. A computer trusts one phone at a time.';

  @override
  String get aboutEncryptionTitle => 'End-to-End Encryption';

  @override
  String get aboutSpecKeyExchange => 'Key exchange';

  @override
  String get aboutSpecKeyExchangeValue => 'X25519, new keys for each session';

  @override
  String get aboutSpecIdentity => 'Identity';

  @override
  String get aboutSpecIdentityValue => 'Ed25519 signatures';

  @override
  String get aboutSpecKeys => 'Keys';

  @override
  String get aboutSpecKeysValue => 'HKDF-SHA256, one key per direction';

  @override
  String get aboutSpecCipher => 'Cipher';

  @override
  String get aboutSpecReplay => 'Replay protection';

  @override
  String get aboutSpecReplayValue =>
      'Counters; replayed or out-of-order messages are rejected';

  @override
  String get aboutRelayTitle => 'What the Relay Can See';

  @override
  String get aboutRelayIntro =>
      'The relay passes encrypted messages along. It cannot read prompts, answers, files, images, voice, terminal output, Git data or approvals, and it does not store your conversations. It can see:';

  @override
  String get aboutRelaySeesDevices => 'device IDs and public identity keys';

  @override
  String get aboutRelaySeesName => 'your computer\'s display name';

  @override
  String get aboutRelaySeesIp => 'IP addresses';

  @override
  String get aboutRelaySeesTraffic => 'message sizes and timing';

  @override
  String get aboutRelaySeesPresence =>
      'when each device is online or offline, and when a pairing expires';

  @override
  String get aboutRelaySeesPushTokens => 'push tokens (Apple or Google)';

  @override
  String get aboutRelaySeesPushRouting =>
      'for notifications: thread and turn IDs, and whether a task finished, failed or needs your answer';

  @override
  String get aboutRelaySeesRateLimits => 'rate-limit events';

  @override
  String aboutRelayHosting(String hosting) {
    return 'Where the relay runs: $hosting';
  }

  @override
  String get aboutNotificationsTitle => 'Notifications';

  @override
  String get aboutNotificationsBody =>
      'When a task finishes or an agent needs an answer, you get a generic notification such as “DJL task finished”, with no prompt or answer in it. For a paired computer, this phone gives its push token to the computer over the encrypted channel, and the relay sends the notification through Apple or Google. For DJL Cloud, DJL Cloud sends it.';

  @override
  String get aboutCloudTitle => 'DJL Cloud';

  @override
  String get aboutCloudBody =>
      'DJL Cloud is a separate hosted service with its own account (Apple, Google or email sign-in). Cloud conversations, files and usage are stored on DJL servers. They are encrypted in transit but not end to end, and they are sent on to the model provider that answers. Deleted conversations and accounts are erased after 30 days. With no device set up for notifications, DJL Cloud may email you when a task finishes.';

  @override
  String get aboutReportsTitle => 'Reporting an Answer';

  @override
  String get aboutReportsBody =>
      'When you report an answer, its text (up to 20,000 characters), the agent\'s name, your reason and your note go to DJL Cloud for review. That includes answers from your own computer, and you do not need an account. Without an account, a hashed form of your IP address is used to limit how many reports can be sent.';

  @override
  String get aboutPhoneTitle => 'On This Phone';

  @override
  String get aboutPhoneKeys =>
      'Keys and paired-computer details are kept in the system\'s secure storage.';

  @override
  String get aboutPhoneCache =>
      'The chat history cache is encrypted with AES-256-GCM, with its key in that secure storage.';

  @override
  String get aboutPhoneVoice =>
      'Voice input uses your phone\'s own speech recognition.';

  @override
  String get aboutPhoneNoAnalytics =>
      'The app has no analytics, ads or crash reporting.';

  @override
  String get aboutGroupsTitle => 'Group Chats and Guests';

  @override
  String get aboutGroupsBody =>
      'Group chats run on your computer like every other chat. A guest you invite joins one group from their DJL phone app with a five-minute code, over their own encrypted session to your computer. A guest sees only that group, not your other chats, files or settings, and the agents treat their messages as a visitor\'s.';

  @override
  String legalEffective(String date) {
    return 'Effective date: $date';
  }

  @override
  String legalOperator(String name, String address) {
    return 'DJL is provided by $name, $address.';
  }

  @override
  String get legalPrivacyScopeTitle => 'What This Policy Covers';

  @override
  String get legalPrivacyScopeBody =>
      'This policy covers the DJL desktop app, this phone app, the DJL relay and DJL Cloud.';

  @override
  String get legalPrivacyComputerTitle => 'On Your Computer';

  @override
  String get legalPrivacyComputerBody =>
      'Projects, files, task history, terminal output, settings and provider credentials stay on your computer. DJL has no analytics, usage tracking or crash reporter.\n\nThe desktop app makes these connections by itself:\n\n- an install count, once per install: a random install ID, app version, operating system, CPU architecture and update channel (Cloudflare records the country and briefly uses the IP address);\n- an update check to Alibaba Cloud OSS, then GitHub;\n- the DJL relay, while Remote is on;\n- DJL Cloud reachability and, when you are signed in, account status;\n- provider update checks to npm and Homebrew;\n- link icons from Google and DuckDuckGo.\n\nThese happen only when you use a feature: AI providers, DJL Cloud models, voice dictation (through ChatGPT transcription with your own Codex sign-in), the usage ring, MultiPost (to the platforms you signed in to), plugins, downloads from Hugging Face and tool vendors, and the in-app browser.\n\nReleases up to 0.5.13 sent usage telemetry to PostHog. It has since been removed.';

  @override
  String get legalPrivacyRelayTitle => 'The Relay';

  @override
  String legalPrivacyRelayBody(String hosting) {
    return 'Messages between your phone and your computer are end-to-end encrypted. The relay passes them along and cannot read them.\n\nThe relay can see device IDs and public identity keys, your computer\'s display name, IP addresses, message sizes and timing, when each device is online or offline and when a pairing expires, push tokens, the thread and turn IDs and task state used for notifications, and rate-limit events.\n\nPairing is protected by a secret the relay never receives, so the relay cannot pair a device of its own.\n\nWhere the relay runs: $hosting';
  }

  @override
  String get legalPrivacyNotificationsTitle => 'Notifications';

  @override
  String get legalPrivacyNotificationsBody =>
      'When a task finishes or an agent needs an answer, you get a generic notification such as “DJL task finished”, with no prompt or answer in it. For a paired computer, this phone gives its push token to the computer over the encrypted channel, and the relay sends the notification through Apple (APNs) or Google (FCM). For DJL Cloud, DJL Cloud sends it.';

  @override
  String get legalPrivacyCloudTitle => 'DJL Cloud';

  @override
  String get legalPrivacyCloudBody =>
      'DJL Cloud processes:\n\n- account information: name, email, account IDs and sign-in method (passwords are stored only as a hash);\n- session and device information: device or browser identifiers, user agent, sign-in IP address and timestamps;\n- content: prompts, uploaded files, answers and saved conversations;\n- usage and billing: credits, subscription status and transaction references. Stripe handles payment.\n\nPrompts and files are sent to the model provider that answers.';

  @override
  String get legalPrivacyReviewTitle => 'Human Review and Model Training';

  @override
  String legalPrivacyReviewBody(String practice) {
    return '$practice';
  }

  @override
  String get legalPrivacySharingTitle => 'Sharing';

  @override
  String legalPrivacySharingBody(String processors, String countries) {
    return 'Information is shared with the service providers needed for the features you use: $processors. Content you share by link can be seen by anyone with the link. DJL may disclose information when the law requires it. DJL makes no promise about where data is stored. Processing countries: $countries';
  }

  @override
  String get legalPrivacyReportsTitle => 'Reporting an Answer';

  @override
  String get legalPrivacyReportsBody =>
      'When you report an answer, its text (up to 20,000 characters), the agent\'s name, your reason and your note go to DJL Cloud for review. That includes answers from your own computer, and you do not need an account. Without an account, a hashed form of your IP address is used to limit how many reports can be sent.';

  @override
  String get legalPrivacyRetentionTitle => 'Retention and Deletion';

  @override
  String legalPrivacyRetentionBody(String retention) {
    return 'A deleted DJL Cloud account is disabled and signed out at once, then erased after 30 days; accounting records are anonymized rather than erased. Deleted conversations are erased after 30 days. Everything else: $retention';
  }

  @override
  String get legalPrivacyChoicesTitle => 'Your Choices';

  @override
  String legalPrivacyChoicesBody(String process) {
    return '- Turn Remote off in the desktop app\'s Settings → Remote.\n- Reset the trusted phone on the desktop.\n- Delete a DJL Cloud account in Settings → Account.\n- Privacy requests: $process\n- Contact `support@slcor.com`.';
  }

  @override
  String get legalPrivacyChildrenTitle => 'Children';

  @override
  String get legalPrivacyChildrenBody =>
      'DJL Cloud is intended for adults aged 18 and over.';

  @override
  String get legalPrivacyChangesTitle => 'Changes and Contact';

  @override
  String get legalPrivacyChangesBody =>
      'Material changes are communicated where required. Questions: `support@slcor.com`.';

  @override
  String get legalTermsScopeTitle => 'What These Terms Cover';

  @override
  String get legalTermsScopeBody =>
      'These terms cover the DJL desktop app, this phone app, the DJL relay and DJL Cloud. The apps\' source code is published under the MIT License. That licence governs the code; these terms govern the services DJL runs.';

  @override
  String get legalTermsAgentsTitle => 'Your Agents';

  @override
  String get legalTermsAgentsBody =>
      'Agents run on your computer with your own provider accounts, under those providers\' terms. They can read and change files and run commands in the projects you open. Review what they propose before you approve it. You are responsible for what you ask them to do.';

  @override
  String get legalTermsRelayTitle => 'The Relay';

  @override
  String get legalTermsRelayBody =>
      'The relay connects your devices and is offered as available. Message size and rate are limited, and a session can be revoked to stop abuse.';

  @override
  String get legalTermsAccountTitle => 'Your DJL Cloud Account';

  @override
  String get legalTermsAccountBody =>
      'You must be 18 or over and legally able to accept these terms to use DJL Cloud. Keep your account details accurate and your credentials secure. If you think your account has been compromised, contact `support@slcor.com`.';

  @override
  String get legalTermsContentTitle => 'Your Content and AI Answers';

  @override
  String get legalTermsContentBody =>
      'You keep your rights in what you submit, and you authorize DJL and the providers needed to deliver the features you use to process it for that purpose. AI answers can be inaccurate or incomplete, so review them before relying on them. DJL does not give professional legal, medical or financial advice. Do not submit passwords, payment-card numbers or government identifiers.\n\nDo not use DJL to break the law or others\' rights, spread malicious software, gain unauthorized access, exploit children, threaten others, interfere with service security, or get around account restrictions, usage limits or payment.';

  @override
  String get legalTermsBillingTitle => 'Plans, Credits and Payments';

  @override
  String legalTermsBillingBody(String billing) {
    return 'Monthly plans renew until you cancel them in the billing portal. The price, included credits and taxes are shown before checkout. Credits measure DJL Cloud usage and are not money. Deleting an account does not cancel a subscription. $billing';
  }

  @override
  String get legalTermsClosureTitle => 'Closing an Account';

  @override
  String get legalTermsClosureBody =>
      'You can delete your DJL Cloud account in Settings → Account. It is disabled at once and erased after 30 days. Access can be suspended to deal with abuse, fraud, security threats or unpaid charges.';

  @override
  String get legalTermsDisputesTitle => 'Availability and Disputes';

  @override
  String legalTermsDisputesBody(String law) {
    return 'The service is provided as available. Rights that cannot legally be excluded remain. Governing law: $law. Contact `support@slcor.com` first to resolve a dispute.';
  }

  @override
  String get legalTermsChangesTitle => 'Changes and Contact';

  @override
  String get legalTermsChangesBody =>
      'Changes to these terms are communicated as required. Questions: `support@slcor.com`.';

  @override
  String get supportIntro =>
      'For help with DJL, email us or open an issue on GitHub. Report security problems privately, never in a public issue.';

  @override
  String get supportEmailTitle => 'Email support';

  @override
  String get supportEmailCopied =>
      'No mail app opened. The address support@slcor.com is copied.';

  @override
  String get supportIssuesTitle => 'Report a problem on GitHub';

  @override
  String get supportIssuesSubtitle =>
      'Issues are public. Leave out private details.';

  @override
  String get supportSecurityTitle => 'Report a security issue privately';

  @override
  String get supportSecuritySubtitle =>
      'GitHub private vulnerability reporting';

  @override
  String get usageWindowFiveHours => '5 h';

  @override
  String get usageWindowCurrent => 'Actuel';

  @override
  String usageResetsInDaysHours(int days, int hours) {
    return 'Réinitialisation dans $days j $hours h';
  }

  @override
  String usageResetsInHoursMinutes(int hours, int minutes) {
    return 'Réinitialisation dans $hours h $minutes min';
  }

  @override
  String usageResetsInMinutes(int minutes) {
    return 'Réinitialisation dans $minutes min';
  }

  @override
  String get usageResetsSoon => 'Réinitialisation imminente';

  @override
  String get usageMainAccount => 'Compte principal';

  @override
  String get usageInUse => 'Actif';

  @override
  String get usageStatusSignedIn => 'Connecté';

  @override
  String get usageStatusNotSignedIn => 'Non connecté';

  @override
  String get usageStatusUnsupported => 'Non pris en charge';

  @override
  String get usageStatusUnavailable => 'Indisponible';

  @override
  String get usageNoLimitData => 'Aucune donnée de limite';

  @override
  String usageSource(String source) {
    return 'Source de l’utilisation : $source';
  }

  @override
  String usageCredits(String credits) {
    return '$credits crédits disponibles';
  }

  @override
  String get usageAccountsFooter =>
      'Tous les abonnements IA connectés sur votre ordinateur.';

  @override
  String get usageMakeActive => 'Utiliser ce compte';

  @override
  String get usageSignInOnComputer => 'Se connecter sur l’ordinateur';

  @override
  String get usageFinishSignIn => 'Terminez la connexion sur votre ordinateur.';

  @override
  String get usageOpenOnComputerFailed =>
      'Impossible d’ouvrir DJL sur votre ordinateur. Ouvrez DJL sur l’ordinateur pour vous connecter.';

  @override
  String get usageMakeActiveFailed =>
      'Impossible de changer de compte. Réessayez.';

  @override
  String get usageLineCredits => 'Crédits';

  @override
  String get usageLineOnDemand => 'À la demande';

  @override
  String get usageLineExtraUsage => 'Utilisation supplémentaire';

  @override
  String usageLineHours(String count) {
    return '$count h';
  }

  @override
  String usageLineDays(String count) {
    return '$count j';
  }

  @override
  String usageLineRemaining(String amount) {
    return '$amount restants';
  }

  @override
  String usageLineOfRemaining(String amount, String total) {
    return '$amount restants sur $total';
  }

  @override
  String usageLineTokens(String count) {
    return '$count jetons';
  }

  @override
  String usageLineSessions(String count) {
    return '$count sessions récentes';
  }

  @override
  String get usageLineOneSession => '1 session récente';

  @override
  String get desktopFeatureNeedsUpdate =>
      'Mettez à jour DJL sur votre ordinateur pour utiliser ceci';

  @override
  String composerPopupGroupSuggested(String provider) {
    return 'Pour $provider';
  }

  @override
  String get composerPopupGroupBuiltIn => 'Intégrées';

  @override
  String get composerPopupGroupClaude => 'Claude';

  @override
  String get composerPopupGroupCodex => 'Codex';

  @override
  String get composerPopupGroupShared => 'Partagées';

  @override
  String get composerPopupGroupOtherSkills => 'Autres compétences';

  @override
  String get composerPopupGroupAgents => 'Agents';

  @override
  String get composerPopupGroupPlugins => 'Plugins';

  @override
  String get composerPopupGroupMcp => 'MCP';

  @override
  String get composerPopupGroupServers => 'Serveurs';

  @override
  String get composerPopupGroupSubagents => 'Sous-agents';

  @override
  String get composerPopupGroupFiles => 'Fichiers';

  @override
  String get composerPopupGroupCommands => 'Commandes';

  @override
  String get composerPopupGroupModels => 'Modèles';

  @override
  String get composerPopupSourcePlugin => 'Plugin';

  @override
  String get composerPopupSourceProject => 'Projet';

  @override
  String get composerPopupSourcePersonal => 'Personnel';

  @override
  String get composerPopupSourceSubagent => 'Déléguer à un sous-agent';

  @override
  String get composerPopupTierApproveEach => 'Approuver chaque action';

  @override
  String get composerPopupTierFull => 'Complet';

  @override
  String get composerPopupTierReadOnly => 'Lecture seule';

  @override
  String composerPopupMcpServerOf(String plugin) {
    return 'Serveur MCP $plugin';
  }

  @override
  String get composerPopupCommandClear => 'Démarrer une nouvelle discussion';

  @override
  String get composerPopupCommandModel =>
      'Changer le modèle de cette discussion';

  @override
  String get composerPopupCommandPlan => 'Passer cette discussion en mode plan';

  @override
  String get composerPopupCommandDefault => 'Revenir au mode discussion normal';

  @override
  String get composerPopupCommandFast => 'Activer ou désactiver le mode rapide';

  @override
  String get composerPopupCommandFork =>
      'Continuer dans une nouvelle discussion';

  @override
  String get composerPopupLoading => 'Chargement…';

  @override
  String get composerPopupEmpty => 'Aucun résultat';

  @override
  String get composerPopupError =>
      'Impossible de charger depuis votre ordinateur. Touchez pour réessayer.';

  @override
  String get composerPopupSearchFiles => 'Tapez pour rechercher des fichiers';

  @override
  String get multipostMenuItem => 'Publier sur les réseaux sociaux';

  @override
  String get multipostTextHint => 'Que voulez-vous publier ?';

  @override
  String get multipostAddVideo => 'Choisir une vidéo';

  @override
  String get multipostAccountsFrom => 'Comptes de';

  @override
  String multipostScheduledFor(String time) {
    return 'Publication à $time. Gardez DJL ouvert sur votre ordinateur à ce moment-là.';
  }

  @override
  String get multipostScheduleInPast => 'Choisissez une heure à venir.';

  @override
  String multipostUploading(int percent) {
    return 'Envoi $percent %';
  }

  @override
  String get multipostCancelUpload => 'Annuler l’envoi';

  @override
  String get multipostConnectOnComputer =>
      'Connectez des comptes sur votre ordinateur';

  @override
  String get multipostConnectOnComputerBody =>
      'Connectez vos comptes sociaux dans DJL sur votre ordinateur. Ils apparaîtront ici.';

  @override
  String get multipostOpenAccounts => 'Ouvrir sur l’ordinateur';

  @override
  String get multipostFinishOnComputer => 'Terminez sur votre ordinateur';

  @override
  String get multipostOffline =>
      'Votre ordinateur est hors ligne. Il doit être allumé pour publier.';

  @override
  String get multipostDesktopClosed =>
      'Ouvrez DJL sur votre ordinateur pour publier.';

  @override
  String get multipostTooLarge =>
      'Ce fichier dépasse 100 Mo. Choisissez-en un plus petit.';

  @override
  String get multipostUnsupportedFile => 'Choisissez une photo ou une vidéo.';

  @override
  String get multipostHeicUnsupported =>
      'Ce format de photo ne peut pas être publié depuis ce téléphone. Choisissez JPEG ou PNG.';

  @override
  String multipostQueued(String name) {
    return 'En attente de publication sur $name…';
  }

  @override
  String get multipostCheckAgain => 'Vérifier à nouveau';

  @override
  String get multipostWhyPermission =>
      'Cette publication n’a plus votre accord. Touchez Réessayer.';

  @override
  String get multipostAutopilot => 'Pilote automatique';

  @override
  String multipostAutopilotTitle(String name) {
    return 'Activer le pilote automatique pour $name ?';
  }

  @override
  String get multipostAutopilotBody =>
      'Vos agents pourront publier sur ce compte sans vous demander à chaque fois.';

  @override
  String multipostAutopilotDaily(int count) {
    return 'Jusqu’à $count publications par jour';
  }

  @override
  String get multipostAutopilotExpiry =>
      'Se désactive tout seul après 30 jours';

  @override
  String get multipostAutopilotOnBadge => 'Pilote automatique activé';

  @override
  String get multipostCardTitle => 'Prête à publier';

  @override
  String get multipostCardPost => 'Publier';

  @override
  String get multipostCardWaiting =>
      'Rien n’est publié tant que vous n’appuyez pas sur Publier.';

  @override
  String get multipostCardReviewOnComputer =>
      'Cette publication contient des détails que le téléphone ne peut pas afficher. Vérifiez-la et publiez-la sur votre ordinateur.';

  @override
  String get multipostDraftChanged =>
      'Cette publication a changé sur votre ordinateur. Voici la dernière version.';

  @override
  String get multipostDontPost => 'Ne pas publier';

  @override
  String get multipostTryAgain => 'Réessayer';

  @override
  String get multipostNow => 'Maintenant';

  @override
  String get multipostTitle => 'Publier sur les réseaux sociaux';

  @override
  String get multipostAddMedia => 'Ajouter des photos ou une vidéo';

  @override
  String get multipostPostTo => 'Publier sur';

  @override
  String get multipostResults => 'Résultats';

  @override
  String get multipostPostNow => 'Publier maintenant';

  @override
  String get multipostSchedule => 'Programmer';

  @override
  String multipostWarnTooLong(String name, int count) {
    return 'Trop long de $count caractères pour $name. Raccourcissez, sinon $name risque de couper le texte.';
  }

  @override
  String multipostWarnTooManyTags(String name, int count) {
    return '$name accepte $count hashtags. Retirez-en quelques-uns pour éviter un refus.';
  }

  @override
  String multipostSkippedNeedsVideo(String name) {
    return '$name a été ignoré : il faut une vidéo.';
  }

  @override
  String multipostSkippedNeedsMedia(String name) {
    return '$name a été ignoré : il faut une photo ou une vidéo.';
  }

  @override
  String multipostSkippedUnsupported(String name) {
    return '$name a été ignoré : il n’accepte que les articles ou les podcasts. Utilisez l’éditeur avancé.';
  }

  @override
  String multipostPosting(String name) {
    return 'Publication sur $name en cours…';
  }

  @override
  String multipostPosted(String name) {
    return 'Votre publication est en ligne sur $name.';
  }

  @override
  String multipostScheduledLine(String name, String time) {
    return 'Programmée pour $name : $time. Gardez DJL ouvert à ce moment-là.';
  }

  @override
  String multipostNeedsYou(String name) {
    return 'Votre publication $name requiert votre attention.';
  }

  @override
  String multipostFailed(String name) {
    return 'Impossible de publier sur $name.';
  }

  @override
  String multipostUndo(String name, int count) {
    return 'Publication sur $name dans $count…';
  }

  @override
  String multipostRetrying(String name, int count) {
    return 'La connexion a été coupée. Nouvel essai sur $name dans $count…';
  }

  @override
  String get multipostViewIt => 'La voir';

  @override
  String get multipostWhyLimit =>
      'Le pilote automatique a atteint la limite du jour pour ce compte. Augmentez la limite dans Comptes ou réessayez demain.';

  @override
  String get multipostWhyAccount => 'Vous devez vous reconnecter à ce compte.';

  @override
  String get multipostWhyConnection =>
      'DJL a perdu la connexion pendant la publication. Vérifiez votre connexion Internet, puis réessayez.';

  @override
  String get multipostWhyClosed =>
      'La fenêtre de publication s’est fermée avant la fin. Réessayez en la laissant ouverte.';

  @override
  String get multipostWhyMedia =>
      'La photo ou la vidéo n’a pas pu être ajoutée. Réessayez ou utilisez un autre fichier.';

  @override
  String get multipostWhyUnknown =>
      'Un problème est survenu pendant la publication. Réessayez.';

  @override
  String get multipostAutopilotTurnOn => 'Activer le pilote automatique';

  @override
  String get botsTab => 'Compagnons';

  @override
  String get botsPinned => 'Épinglés';

  @override
  String get botsYourTeam => 'Votre équipe';

  @override
  String get botsHidden => 'Compagnons masqués';

  @override
  String get botsWorking => 'Au travail…';

  @override
  String get botsNeedsAnswer => 'Attend votre réponse';

  @override
  String get botsFailed => 'Un problème est survenu';

  @override
  String get botsDone => 'Terminé';

  @override
  String get botsEmptyTitle => 'Aucun compagnon pour l’instant';

  @override
  String get botsEmptyBody => 'Créez des compagnons sur votre ordinateur.';

  @override
  String get botsConnectBody =>
      'Vos compagnons se trouvent sur votre ordinateur. Ils apparaissent ici dès qu’il est connecté.';

  @override
  String get botsLoadFailed => 'Impossible de charger vos compagnons';

  @override
  String get botsChat => 'Discuter';

  @override
  String botsHiddenCount(int count) {
    return 'Compagnons masqués · $count';
  }

  @override
  String botsOpenSettings(String name) {
    return 'Réglages de $name';
  }

  @override
  String get botsPin => 'Épingler';

  @override
  String get botsUnpin => 'Désépingler';

  @override
  String get botsHide => 'Masquer';

  @override
  String get botsShow => 'Afficher dans la liste';

  @override
  String get botsProfile => 'Profil';

  @override
  String get botsName => 'Nom';

  @override
  String get botsNamePlaceholder => 'Donnez-lui un nom';

  @override
  String get botsWhatItDoes => 'Ce qu’il fait';

  @override
  String get botsWhatItDoesPlaceholder =>
      'Une ligne, par exemple « Trouve et vérifie les faits pour vous »';

  @override
  String get botsLook => 'Apparence';

  @override
  String get botsEmoji => 'Emoji';

  @override
  String get botsColor => 'Couleur';

  @override
  String botsMascot(String name) {
    return 'Mascotte $name';
  }

  @override
  String get botsPersonality => 'Personnalité';

  @override
  String botsPersonalityHint(String name) {
    return 'Qui est $name, comment il parle et ce qu’il ne doit jamais faire.';
  }

  @override
  String get botsPersonalityEmpty =>
      'Pas encore de personnalité. Ouvrez pour en écrire une.';

  @override
  String get botsMemory => 'Mémoire';

  @override
  String botsMemoryHint(String name) {
    return 'Ce que $name a appris sur vous. Il la complète lui-même.';
  }

  @override
  String get botsMemoryEmpty => 'Rien d’appris pour l’instant.';

  @override
  String get botsTidy => 'Ranger la mémoire chaque nuit';

  @override
  String botsTidyHint(String name) {
    return 'À 3:00, $name fusionne les doublons et retire les lignes périmées. Il n’ajoute jamais de nouveaux faits.';
  }

  @override
  String get botsAi => 'IA';

  @override
  String get botsNoModel => 'Non défini';

  @override
  String get botsBehavior => 'Comportement';

  @override
  String get botsAskBeforeActing => 'Demander avant d’agir';

  @override
  String botsAskBeforeActingHint(String name) {
    return '$name vous demande avant de modifier des fichiers ou d’exécuter des commandes. S’applique aux nouveaux chats et à ses routines.';
  }

  @override
  String get botsComputerUse => 'Utilisation de l’ordinateur';

  @override
  String botsComputerUseHint(String name) {
    return 'Permet à $name de voir votre écran et d’utiliser les apps et sites web de cet ordinateur.';
  }

  @override
  String get botsVoice => 'Voix';

  @override
  String get botsReadAloud => 'Lire les réponses à voix haute';

  @override
  String botsReadAloudHint(String name) {
    return 'Votre ordinateur lit à voix haute les réponses de $name.';
  }

  @override
  String get botsSpeed => 'Vitesse';

  @override
  String get botsRoutines => 'Routines';

  @override
  String botsRoutinesEmpty(String name) {
    return '$name n’a pas encore de routine. Ajoutez-en une pour qu’il travaille selon un horaire.';
  }

  @override
  String get botsRoutineNew => 'Nouvelle routine';

  @override
  String get botsRoutineScheduled => 'Planifiée';

  @override
  String get botsRoutinePaused => 'En pause';

  @override
  String get botsRoutineRunNow => 'Lancer maintenant';

  @override
  String get botsRoutineStarted => 'Lancée';

  @override
  String get botsRoutineDelete => 'Supprimer';

  @override
  String get botsRoutineDeleteTitle => 'Supprimer cette routine ?';

  @override
  String botsRoutineDeleteBody(String name) {
    return 'Elle cesse de s’exécuter. Ce que $name a déjà publié reste dans sa discussion.';
  }

  @override
  String botsRoutineToggle(String name) {
    return '$name s’exécute selon l’horaire';
  }

  @override
  String botsRoutineMore(String name) {
    return 'Plus pour $name';
  }

  @override
  String botsScheduleDaily(String time) {
    return 'Chaque jour à $time';
  }

  @override
  String botsScheduleWeekdays(String time) {
    return 'En semaine à $time';
  }

  @override
  String botsScheduleWeekly(String day, String time) {
    return '$day à $time';
  }

  @override
  String botsScheduleEvery(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Toutes les $count heures',
      one: 'Toutes les heures',
    );
    return '$_temp0';
  }

  @override
  String botsScheduleOnce(String date, String time) {
    return '$date à $time';
  }

  @override
  String botsRoutineWhat(String name) {
    return 'Que doit faire $name ?';
  }

  @override
  String get botsRoutinePlaceholder =>
      'Vérifie l’actualité de nos concurrents et résume ce qui a changé';

  @override
  String botsRoutineHint(String name) {
    return '$name s’en charge seul, à l’heure prévue, et publie le résultat dans sa discussion.';
  }

  @override
  String get botsRoutineSchedule => 'Horaire';

  @override
  String get botsRoutineFrequency => 'Fréquence';

  @override
  String get botsRoutineOnce => 'Une fois';

  @override
  String get botsRoutineDaily => 'Chaque jour';

  @override
  String get botsRoutineWeekdays => 'En semaine';

  @override
  String get botsRoutineWeekly => 'Chaque semaine';

  @override
  String get botsRoutineEveryFew => 'Toutes les quelques heures';

  @override
  String get botsRoutineTime => 'Heure';

  @override
  String get botsRoutineDate => 'Date';

  @override
  String get botsRoutineDay => 'Jour';

  @override
  String get botsRoutineHours => 'Heures entre deux exécutions';

  @override
  String get botsRoutineFewerHours => 'Moins d’heures';

  @override
  String get botsRoutineMoreHours => 'Plus d’heures';

  @override
  String get botsRoutineClock =>
      'Les heures suivent l’horloge de votre ordinateur.';

  @override
  String get botsRoutineCreate => 'Créer';

  @override
  String get botsRoutineCreateAnyway => 'Créer quand même';

  @override
  String get botsFullAccessTitle => 'Accès complet';

  @override
  String botsFullAccessBody(String name) {
    return '$name agit sans demander : les exécutions planifiées peuvent apporter des modifications sans approbation à chaque étape.';
  }

  @override
  String get botsSaved => 'Enregistré';

  @override
  String get botsSave => 'Enregistrer';

  @override
  String get botsMenuNewChatWith => 'Nouvelle conversation avec…';

  @override
  String get botsMenuShowHidden => 'Afficher les compagnons masqués';

  @override
  String get botsMenuHideHidden => 'Masquer les compagnons masqués';

  @override
  String get botsPickTitle => 'Commencer une conversation avec';

  @override
  String get botsClose => 'Fermer';

  @override
  String get botsTurnOn => 'Activer';

  @override
  String get botsMemoryChangedTitle =>
      'La mémoire a changé depuis son ouverture.';

  @override
  String botsMemoryChangedBody(String name) {
    return '$name a écrit dans sa mémoire pendant votre modification. Enregistrer la vôtre remplace ce qu’il a écrit.';
  }

  @override
  String get botsMemoryOverwrite => 'Écraser';

  @override
  String get botsMemoryKeepTheirs => 'Garder la sienne';

  @override
  String get botsMemorySaveFailed =>
      'Impossible d’enregistrer la mémoire. Réessayez.';

  @override
  String get botsRoutineIdeas => 'Idées';

  @override
  String get botsRoutineIdeaSeoCheck => 'Contrôle SEO hebdomadaire';

  @override
  String get botsRoutineIdeaSeoCheckPrompt =>
      'Vérifie le SEO de mon site (l\'adresse est dans ta mémoire ; sinon, demande-la-moi une fois et retiens-la) : titres, descriptions, intertitres, liens cassés et pages lentes. Termine par les trois corrections qui aideront le plus, dans l\'ordre. Si Semrush est connecté, ajoute la position de mes principaux mots-clés.';

  @override
  String get botsRoutineIdeaSalesDigest => 'Point ventes du jour';

  @override
  String get botsRoutineIdeaSalesDigestPrompt =>
      'Résume les ventes et les paiements d\'hier depuis mon outil de paiement connecté (Stripe, Square ou PayPal). Signale les remboursements, les paiements échoués et tout ce qui sort de l\'ordinaire, et compare avec le même jour la semaine dernière. Si aucun n\'est connecté, dis-moi lequel connecter. Liste les paiements échoués, mais ne les relance jamais.';

  @override
  String get botsRoutineIdeaFollowUps => 'Relances';

  @override
  String get botsRoutineIdeaFollowUpsPrompt =>
      'Liste les prospects et clients à recontacter aujourd\'hui, avec un court brouillon de message pour chacun. N\'envoie rien.';

  @override
  String get botsRoutineIdeaWeeklyPosts => 'Idées de posts de la semaine';

  @override
  String get botsRoutineIdeaWeeklyPostsPrompt =>
      'Planifie les posts de la semaine : trois idées, chacune avec une accroche, le texte et le meilleur jour pour publier.';

  @override
  String get botsRoutineIdeaCompetitors => 'Veille concurrentielle';

  @override
  String get botsRoutineIdeaCompetitorsPrompt =>
      'Vérifie ce qui a changé cette semaine sur les sites, prix et annonces de mes concurrents, et dis-moi à quoi il vaut la peine de réagir. Mes concurrents sont dans ta mémoire ; sinon, demande-les-moi une fois et retiens-les.';

  @override
  String get botsRoutineIdeaReplaceTitle =>
      'Remplacer ce que vous avez écrit ?';

  @override
  String get botsRoutineIdeaReplaceBody =>
      'Les consignes de l\'idée prennent la place des vôtres.';

  @override
  String get botsRoutineIdeaReplace => 'Remplacer';

  @override
  String get botsRoutineResultTitle => 'Dernier résultat';

  @override
  String get botsRoutineResultAttention => 'À vérifier';

  @override
  String get botsRoutineResultAlert => 'Alerte';

  @override
  String botsRoutineResultUp(String label, String value, String percent) {
    return '$label $value, en hausse de $percent depuis la dernière exécution';
  }

  @override
  String botsRoutineResultDown(String label, String value, String percent) {
    return '$label $value, en baisse de $percent depuis la dernière exécution';
  }

  @override
  String botsRoutineResultSame(String label, String value) {
    return '$label $value, aucun changement depuis la dernière exécution';
  }

  @override
  String botsRoutineResultUpNoPercent(String label, String value) {
    return '$label $value, en hausse depuis la dernière exécution';
  }

  @override
  String botsRoutineResultDownNoPercent(String label, String value) {
    return '$label $value, en baisse depuis la dernière exécution';
  }

  @override
  String get botDraftsTitle => 'Brouillons des compagnons';

  @override
  String get botDraftApprove => 'Approuver';

  @override
  String get botDraftEdit => 'Modifier';

  @override
  String get botDraftSkip => 'Ignorer';

  @override
  String botDraftTo(String recipient) {
    return 'À : $recipient';
  }

  @override
  String get botDraftKindEmail => 'E-mail';

  @override
  String get botDraftKindPost => 'Publication';

  @override
  String get botDraftKindMessage => 'Message';

  @override
  String get botDraftKindInvoice => 'Facture';

  @override
  String get botDraftKindOther => 'Autre';

  @override
  String get botDraftUnknownBot => 'Un compagnon';

  @override
  String get botDraftEditTitle => 'Modifier avant d\'approuver';

  @override
  String get botDraftEditHint => 'Le compagnon envoie exactement ce texte.';

  @override
  String get botDraftApproved =>
      'Approuvé. Le compagnon va l\'envoyer maintenant.';

  @override
  String get botDraftSkipped => 'Ignoré. Le compagnon ne l\'enverra pas.';

  @override
  String get botsBusinessProfile => 'Profil de l\'entreprise';

  @override
  String get botsBusinessIntro =>
      'Chaque compagnon le lit avant de travailler, et aucun n\'aura à vous redemander votre site ou vos clients.';

  @override
  String get botsBusinessSite => 'Site web';

  @override
  String get botsBusinessWhat => 'Ce que fait l\'entreprise';

  @override
  String get botsBusinessProducts => 'Produits et prix';

  @override
  String get botsBusinessCustomers => 'Clients';

  @override
  String get botsBusinessCompetitors => 'Concurrents';

  @override
  String get botsBusinessTone => 'Ton';

  @override
  String get botsBusinessNotes => 'Autre chose';

  @override
  String get botsBusinessSaved =>
      'Enregistré. Chaque compagnon l\'utilise dès son prochain message.';

  @override
  String get botsBusinessSaveFailed =>
      'Impossible d\'enregistrer le profil de l\'entreprise';

  @override
  String get botsBusinessLoadFailed =>
      'Impossible de charger le profil de l\'entreprise';

  @override
  String desktopBotHandoffFrom(String name) {
    return 'De $name';
  }

  @override
  String get botsNewBot => 'Nouveau compagnon';

  @override
  String get botsNewBotPick => 'Choisissez un point de départ';

  @override
  String get botsNewBotReview => 'Personnalisez-le';

  @override
  String get botsNewBotCreate => 'Créer le compagnon';

  @override
  String get botsNewBotPlugins => 'Fonctionne mieux avec';

  @override
  String get botsNewBotConnected => 'Connecté';

  @override
  String get botsNewBotRoutines => 'Configurer ces routines';

  @override
  String get botsNewBotRoutinesHint =>
      'Elles s\'exécutent selon leur horaire et publient dans la discussion du compagnon. Vous pourrez les modifier ou les mettre en pause.';

  @override
  String get botsNewBotBack => 'Retour';

  @override
  String get botsNewBotConnect => 'Connecter sur votre ordinateur';

  @override
  String get botsNewBotConnectOpened =>
      'Ouvert sur votre ordinateur. Connectez-le là-bas.';

  @override
  String get botsNewBotConnectNoDesktop =>
      'Ouvrez DJL sur votre ordinateur pour le connecter.';

  @override
  String botsNewBotCreated(String name) {
    return '$name est prêt.';
  }

  @override
  String get botsEmptyBodyNew => 'Choisissez un modèle pour créer le premier.';

  @override
  String botsNewBotRoutinesFailed(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other:
          'Impossible de configurer $count routines. Ajoutez-les dans les routines du compagnon.',
      one:
          'Impossible de configurer $count routine. Ajoutez-la dans les routines du compagnon.',
    );
    return '$_temp0';
  }

  @override
  String get botsTemplateAssistantName => 'Assistant personnel';

  @override
  String get botsTemplateAssistantDescription =>
      'De l’aide au quotidien pour les plans, les e-mails et les questions.';

  @override
  String get botsTemplateAssistantStarter1 => 'Planifie ma semaine';

  @override
  String get botsTemplateAssistantStarter2 =>
      'Rédige une réponse polie à cet e-mail';

  @override
  String get botsTemplateAssistantStarter3 => 'Explique ceci simplement';

  @override
  String get botsTemplateResearcherName => 'Chercheur';

  @override
  String get botsTemplateResearcherDescription =>
      'Trouve et vérifie les faits, avec les sources.';

  @override
  String get botsTemplateResearcherStarter1 =>
      'Qu’est-ce qui a changé dans l’IA cette semaine ?';

  @override
  String get botsTemplateResearcherStarter2 => 'Compare ces trois produits';

  @override
  String get botsTemplateResearcherStarter3 =>
      'Trouve des sources pour cette affirmation';

  @override
  String get botsTemplateWriterName => 'Rédacteur';

  @override
  String get botsTemplateWriterDescription =>
      'Rédige et peaufine publications, articles et documents.';

  @override
  String get botsTemplateWriterStarter1 =>
      'Écris un article de blog sur mon produit';

  @override
  String get botsTemplateWriterStarter2 =>
      'Rends ceci plus court et plus clair';

  @override
  String get botsTemplateWriterStarter3 =>
      'Transforme mes notes en document Word';

  @override
  String get botsTemplateDeveloperName => 'Développeur';

  @override
  String get botsTemplateDeveloperDescription =>
      'Écrit et corrige du code, et explique ce qu’il a changé.';

  @override
  String get botsTemplateDeveloperStarter1 => 'Corrige cette erreur';

  @override
  String get botsTemplateDeveloperStarter2 => 'Relis ma dernière modification';

  @override
  String get botsTemplateDeveloperStarter3 => 'Crée une petite page d’accueil';

  @override
  String get botsTemplateAnalystName => 'Analyste de données';

  @override
  String get botsTemplateAnalystDescription =>
      'Transforme les tableurs en réponses et tableaux de bord.';

  @override
  String get botsTemplateAnalystStarter1 => 'Résume ce tableur';

  @override
  String get botsTemplateAnalystStarter2 =>
      'Fais un graphique des ventes par mois';

  @override
  String get botsTemplateAnalystStarter3 =>
      'Crée un tableau de bord à partir de ce CSV';

  @override
  String get botsTemplateAnalystRoutineWeeklyMetrics =>
      'Bilan hebdomadaire des indicateurs, le lundi à 9 h';

  @override
  String get botsTemplateAnalystRoutineNameWeeklyMetrics =>
      'Bilan des indicateurs';

  @override
  String get botsTemplatePresenterName => 'Présentateur';

  @override
  String get botsTemplatePresenterDescription =>
      'Crée des diaporamas à partir de vos notes.';

  @override
  String get botsTemplatePresenterStarter1 =>
      'Fais 8 diapositives avec ces notes';

  @override
  String get botsTemplatePresenterStarter2 => 'Transforme ce rapport en pitch';

  @override
  String get botsTemplatePresenterStarter3 =>
      'Ajoute des notes d’orateur à mes diapositives';

  @override
  String get botsTemplateSocialName => 'Réseaux sociaux';

  @override
  String get botsTemplateSocialDescription =>
      'Planifie et rédige les publications de vos comptes.';

  @override
  String get botsTemplateSocialStarter1 =>
      'Planifie une semaine de publications';

  @override
  String get botsTemplateSocialStarter2 => 'Écris une publication de lancement';

  @override
  String get botsTemplateSocialStarter3 => 'Réécris ceci pour Xiaohongshu';

  @override
  String get botsTemplateComputerName => 'Aide ordinateur';

  @override
  String get botsTemplateComputerDescription =>
      'Effectue des tâches dans les apps et sites web de cet ordinateur.';

  @override
  String get botsTemplateComputerStarter1 => 'Remplis ce formulaire pour moi';

  @override
  String get botsTemplateComputerStarter2 =>
      'Trouve le vol le moins cher pour Tokyo le mois prochain';

  @override
  String get botsTemplateComputerStarter3 =>
      'Range mon dossier Téléchargements';

  @override
  String get botsTemplateTranslatorName => 'Traducteur';

  @override
  String get botsTemplateTranslatorDescription =>
      'Traduit naturellement entre le chinois, l’anglais et d’autres langues.';

  @override
  String get botsTemplateTranslatorStarter1 => 'Traduis ceci en anglais';

  @override
  String get botsTemplateTranslatorStarter2 => 'Rends ceci naturel en chinois';

  @override
  String get botsTemplateTranslatorStarter3 =>
      'Traduis en gardant la mise en forme';

  @override
  String get botsTemplateSeoName => 'Coach SEO';

  @override
  String get botsTemplateSeoDescription =>
      'Fait grandir votre trafic de recherche : audits, mots-clés et briefs.';

  @override
  String get botsTemplateSeoStarter1 => 'Audite le SEO de ma page d\'accueil';

  @override
  String get botsTemplateSeoStarter2 => 'Trouve 5 mots-clés que je peux gagner';

  @override
  String get botsTemplateSeoStarter3 =>
      'Rédige le brief de mon prochain article';

  @override
  String get botsTemplateSeoRoutineWeeklyAudit =>
      'Contrôle SEO hebdomadaire, le lundi à 9 h';

  @override
  String get botsTemplateSeoRoutineNameWeeklyAudit =>
      'Contrôle SEO hebdomadaire';

  @override
  String get botsTemplateSeoRoutineWeeklyBriefs =>
      'Deux briefs de contenu, le vendredi à 10 h';

  @override
  String get botsTemplateSeoRoutineNameWeeklyBriefs => 'Briefs de contenu';

  @override
  String get botsTemplateGrowthName => 'Marketing de croissance';

  @override
  String get botsTemplateGrowthDescription =>
      'Planifie posts, e-mails et expériences qui amènent des clients.';

  @override
  String get botsTemplateGrowthStarter1 => 'Planifie les posts de la semaine';

  @override
  String get botsTemplateGrowthStarter2 => 'Rédige un e-mail de lancement';

  @override
  String get botsTemplateGrowthStarter3 =>
      'Propose trois expériences de croissance peu coûteuses';

  @override
  String get botsTemplateGrowthRoutineWeeklyPlan =>
      'Plan marketing de la semaine, le lundi à 10 h';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyPlan =>
      'Plan marketing de la semaine';

  @override
  String get botsTemplateGrowthRoutineWeeklyResults =>
      'Bilan des résultats, le vendredi à 16 h';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyResults =>
      'Bilan des résultats';

  @override
  String get botsTemplateSalesName => 'Assistant commercial';

  @override
  String get botsTemplateSalesDescription =>
      'Étudie les prospects, rédige les messages et tient les relances à l\'heure.';

  @override
  String get botsTemplateSalesStarter1 =>
      'Renseigne-toi sur cette entreprise avant mon appel';

  @override
  String get botsTemplateSalesStarter2 =>
      'Rédige un e-mail de prospection pour mon produit';

  @override
  String get botsTemplateSalesStarter3 => 'Qui dois-je relancer aujourd\'hui ?';

  @override
  String get botsTemplateSalesRoutineDailyFollowUps =>
      'Brouillons de relance, en semaine à 8 h 30';

  @override
  String get botsTemplateSalesRoutineNameDailyFollowUps =>
      'Brouillons de relance';

  @override
  String get botsTemplateMoneyName => 'Suivi des finances';

  @override
  String get botsTemplateMoneyDescription =>
      'Surveille ventes, paiements et factures, et signale ce qui vous attend.';

  @override
  String get botsTemplateMoneyStarter1 =>
      'Comment se sont passées les ventes la semaine dernière ?';

  @override
  String get botsTemplateMoneyStarter2 => 'Liste mes factures impayées';

  @override
  String get botsTemplateMoneyStarter3 =>
      'Quels clients ont arrêté d\'acheter ?';

  @override
  String get botsTemplateMoneyRoutineDailyDigest =>
      'Point argent, chaque jour à 8 h';

  @override
  String get botsTemplateMoneyRoutineNameDailyDigest => 'Point argent';

  @override
  String get botsTemplateMoneyRoutineWeeklyUnpaid =>
      'Factures impayées, le vendredi à 16 h';

  @override
  String get botsTemplateMoneyRoutineNameWeeklyUnpaid => 'Factures impayées';

  @override
  String get chatsFilterAll => 'Tout';

  @override
  String get chatsEmptyRunning => 'Rien n’est en cours pour l’instant.';

  @override
  String get chatsEmptyNeedsYou => 'Rien ne vous attend.';

  @override
  String get chatsFilterYourTurn => 'À vous';

  @override
  String get chatsFilterWorking => 'En cours';

  @override
  String get chatsFilterToCheck => 'À vérifier';

  @override
  String get chatsViewSimple => 'Simple';

  @override
  String get chatsViewDetailed => 'Détaillé';

  @override
  String get chatsSectionNow => 'Maintenant';

  @override
  String get chatsSectionRecent => 'Récents';

  @override
  String chatsFinished(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count terminés',
      one: '1 terminé',
    );
    return '$_temp0';
  }

  @override
  String get chatsApprove => 'Approuver';

  @override
  String get chatsAskWhy => 'Pourquoi ?';

  @override
  String get chatsOpenChat => 'Ouvrir le chat';

  @override
  String get chatsReady => 'Prêt';

  @override
  String chatsAgentWorking(String agent) {
    return '$agent travaille';
  }

  @override
  String chatsAskAgent(String agent) {
    return 'Demandez à $agent de…';
  }

  @override
  String get chatsEmptyToCheck => 'Rien à vérifier pour l\'instant.';

  @override
  String get chatsStartersTitle => 'Essayez';

  @override
  String get chatsStarterTests => 'Lance les tests et corrige ce qui échoue';

  @override
  String get chatsStarterChanges => 'Relis mes modifications non validées';

  @override
  String get chatsStarterExplain => 'Explique comment ce projet est organisé';

  @override
  String get chatsStarterReleaseNotes =>
      'Rédige les notes de version à partir des derniers commits';
}
