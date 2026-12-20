// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Japanese (`ja`).
class AppLocalizationsJa extends AppLocalizations {
  AppLocalizationsJa([String locale = 'ja']) : super(locale);

  @override
  String get appName => 'DJL';

  @override
  String get commonCancel => 'キャンセル';

  @override
  String get commonTryAgain => '再試行';

  @override
  String get chatUiAccessAskTitle => '承認を求める';

  @override
  String get chatUiAccessAskDetail => '外部ファイルの編集やインターネットの利用の前に、毎回確認します';

  @override
  String get chatUiAccessAutoTitle => '自動で承認';

  @override
  String get chatUiAccessAutoDetail => '安全でない可能性がある操作のときだけ確認します';

  @override
  String get chatUiAccessFullTitle => 'フルアクセス';

  @override
  String get chatUiAccessFullDetail => 'パソコンへのフルアクセス（リスク高）';

  @override
  String get chatUiAccessHint => 'Codex が許可を求める方法を変更します';

  @override
  String get chatUiAccessFullConfirmTitle => 'パソコンへのフルアクセスを許可しますか？';

  @override
  String get chatUiAccessFullConfirmBody =>
      'エージェントは承認を求めずに、ワークスペースの外でファイルを変更したりコマンドを実行したりできます。';

  @override
  String get chatUiAccessFullConfirm => 'フルアクセスを許可';

  @override
  String get chatUiAttentionNoMatches => '該当する項目はありません';

  @override
  String get chatUiAttentionAllCaughtUp => 'すべて対応済みです';

  @override
  String get chatUiAttentionNoMatchesHint => '別のプロジェクト、チャット、ステータスで試してください。';

  @override
  String get chatUiAttentionEmptyHint =>
      '承認待ちの操作、エージェントからの質問、失敗した実行、完了した作業がここに表示されます。';

  @override
  String get chatUiAttentionNeedsYou => '対応が必要';

  @override
  String get chatUiAttentionReadyToReview => '確認できます';

  @override
  String get chatUiAgoNow => 'たった今';

  @override
  String chatUiAgoMinutes(int minutes) {
    return '$minutes 分前';
  }

  @override
  String chatUiAgoHours(int hours) {
    return '$hours 時間前';
  }

  @override
  String chatUiAgoDays(int days) {
    return '$days 日前';
  }

  @override
  String get chatUiAttentionTitle => '要対応';

  @override
  String get chatUiAttentionConnectionChanged =>
      '接続が変わりました。戻ってから「要対応」を開き直してください。';

  @override
  String get chatUiAttentionSearch => '要対応の項目を検索';

  @override
  String get appSavedConnectionsUnreadable =>
      '保存済みのパソコン接続情報を読み込めませんでした。保存済みの接続はそのまま残っています。';

  @override
  String get appRestoreMacsFailed =>
      '保存済みのパソコンを復元できませんでした。デバイスのロックを解除してから再試行してください。';

  @override
  String get appLinkedConversationFailed =>
      'リンク先のチャットを開けませんでした。接続を確認して再試行してください。';

  @override
  String get appLinkedAccountUnavailable =>
      'アカウント情報をまだ取得できません。読み込みが終わったら、リンク先のチャットをもう一度開いてください。';

  @override
  String get appAccountStillLoading => 'アカウント情報を読み込み中です。しばらくしてからもう一度お試しください。';

  @override
  String get appRenameChat => 'チャット名を変更';

  @override
  String get appRenameChatPlaceholder => 'タイトル';

  @override
  String get appSave => '保存';

  @override
  String get appOpenNavigation => 'ナビゲーションを開く';

  @override
  String get appAccountUnavailable => 'アカウント情報を取得できません。';

  @override
  String get appRetryAccount => 'アカウントを再読み込み';

  @override
  String get appImages => '画像';

  @override
  String get appNotifications => '通知';

  @override
  String get appRetryLinkedConversation => 'リンク先のチャットを開き直す';

  @override
  String get coreBack => '戻る';

  @override
  String get coreMenu => 'メニュー';

  @override
  String get coreChatActions => 'チャットの操作';

  @override
  String get coreSessionEnded => 'セッションが終了しました。もう一度ログインしてください。';

  @override
  String coreCloudRequestFailed(int status) {
    return 'DJL Cloud へのリクエストに失敗しました（$status）。';
  }

  @override
  String get coreAccountChanged => 'アカウントが切り替わりました。';

  @override
  String get corePleaseSignIn => 'ログインしてください。';

  @override
  String get coreNoAccessToken => 'DJL Cloud からアクセストークンが返されませんでした。';

  @override
  String get coreCloudTimeout => 'DJL Cloud の応答がタイムアウトしました。';

  @override
  String get coreCloudUnreachable => 'DJL Cloud に接続できませんでした。接続を確認してください。';

  @override
  String get corePleaseSignInAgain => 'もう一度ログインしてください。';

  @override
  String get coreInvalidPushRegistration => '通知の登録情報が無効です。';

  @override
  String get corePushNotAcknowledged => '通知の登録が確認されませんでした。';

  @override
  String get coreCloudResponseUnreadable =>
      'このバージョンでは DJL Cloud の応答を読み取れませんでした。';

  @override
  String get coreInvalidDesktopEnvelope => 'パソコンからのメッセージが無効か、重複して送信されています。';

  @override
  String get coreDesktopMessageUnauthenticated => 'パソコンからのメッセージを認証できませんでした。';

  @override
  String get gitThreadChangedReopenAction =>
      'スレッドの状態が変わりました。このブランチまたはワークツリーの操作を開き直してください。';

  @override
  String get gitWaitForThread => 'ブランチやワークツリーを切り替える前に、このスレッドの完了を待ってください。';

  @override
  String get gitWaitForOperation =>
      'ブランチやワークツリーを切り替える前に、実行中の Git 操作の完了を待ってください。';

  @override
  String get gitNotRepositorySentence => 'このフォルダは Git リポジトリではありません。';

  @override
  String get gitNotRepository => 'このフォルダは Git リポジトリではありません';

  @override
  String get gitNoLongerRepository =>
      'このフォルダは Git リポジトリではなくなりました。ブランチやワークツリーを作成する前に更新してください。';

  @override
  String get gitContinue => '続行';

  @override
  String get gitOk => 'OK';

  @override
  String get gitCreate => '作成';

  @override
  String get gitClose => '閉じる';

  @override
  String get gitDone => '完了';

  @override
  String get gitGenerating => '生成中…';

  @override
  String get gitGenerateMessage => 'メッセージを生成';

  @override
  String get gitCommitAllTitle => '現在の変更をすべてコミット';

  @override
  String get gitCommitPublishTitle => '変更をコミットして公開';

  @override
  String get gitCommitMessageLabel => 'コミットメッセージ';

  @override
  String get gitPublishBranchTitle => 'このブランチを公開しますか？';

  @override
  String get gitPublishCommitPushBody => '現在の変更をすべてコミットし、このブランチをリモートにプッシュします。';

  @override
  String get gitPublishFeatureBranchPrBody =>
      '機能ブランチを用意し、すべての変更をコミットしてブランチをプッシュし、GitHub でプルリクエストを作成します。';

  @override
  String get gitPublishCommitPrBody =>
      'すべての変更をコミットしてブランチをプッシュし、GitHub でプルリクエストを作成します。';

  @override
  String get gitCommitCreateSwitch => 'コミット・作成・切り替え';

  @override
  String get gitCreateManagedWorktree => '管理対象のワークツリーを作成';

  @override
  String get gitCreateWorktree => 'ワークツリーを作成';

  @override
  String get gitBranchName => 'ブランチ名';

  @override
  String get gitBaseBranch => 'ベースブランチ';

  @override
  String get gitMoveCurrentChanges => '現在の変更を移動';

  @override
  String get gitCopyCurrentChanges => '現在の変更をコピー';

  @override
  String get gitLeaveChangesHere => '変更をここに残す';

  @override
  String get gitInitializeTitle => 'Git を初期化しますか？';

  @override
  String get gitInitializeBody => 'このワークスペースに Git リポジトリを作成します。';

  @override
  String get gitPushTitle => 'ブランチをプッシュしますか？';

  @override
  String get gitPushBody => 'コミット済みの変更を設定済みのリモートにプッシュします。';

  @override
  String get gitLocalChangesNeedAttention => 'ローカルの変更を確認してください';

  @override
  String get gitUpdateRepositoryTitle => 'リポジトリを更新しますか？';

  @override
  String get gitDirtyAndBehindBody =>
      'ローカルに変更があり、リモートブランチも先に進んでいます。これらの変更を調整する準備ができている場合のみ、リベースでプルしてください。';

  @override
  String get gitPullBody => 'リモートのコミットをこのブランチにプルします。';

  @override
  String get gitPullAndRebase => 'プルしてリベース';

  @override
  String get gitUpdate => '更新';

  @override
  String get gitTransferChangesTitle => '変更を移す';

  @override
  String get gitTargetWorkspacePath => '移動先のワークスペースのパス';

  @override
  String get gitRemoveWorktreeTitle => 'このワークツリーを削除しますか？';

  @override
  String get gitRemoveWorktreeBody =>
      'このブランチの管理対象ワークツリーを削除します。メインのチェックアウトはパソコン側で削除されません。';

  @override
  String get gitDiscardTitle => 'ローカルの変更を破棄しますか？';

  @override
  String get gitDiscardBody => 'ローカルのファイル変更を破棄し、このブランチをリモートの状態にリセットします。';

  @override
  String get gitPrDraftTitle => 'プルリクエストの下書き';

  @override
  String get gitCopyDraft => '下書きをコピー';

  @override
  String get gitCreatePrTitle => 'プルリクエストを作成しますか？';

  @override
  String get gitCreatePrBody =>
      'パソコンが必要に応じてこのブランチをプッシュし、コミット済みの変更からタイトルと説明を生成して、GitHub でプルリクエストを作成します。';

  @override
  String get gitNoChangesToShow => '表示できるリポジトリの変更はありません。';

  @override
  String get gitBranchSwitchFailed => 'ブランチを切り替えられませんでした';

  @override
  String get gitBranchOpenElsewhere =>
      'ブランチを切り替えられません：このブランチは別のワークツリーですでに開かれています。';

  @override
  String get gitErrorTitle => 'Git エラー';

  @override
  String get gitOpenPr => 'PR を開く';

  @override
  String get gitLoadingChanges => '変更を読み込み中';

  @override
  String get gitLoadingChangesEllipsis => '変更を読み込み中…';

  @override
  String get gitChangesUnavailable => '変更を取得できません';

  @override
  String get gitNoChanges => '変更なし';

  @override
  String get gitDesktopChanged => '接続先のパソコンが変わりました。そのワークスペースから Git を開き直してください。';

  @override
  String get gitChooseWorkspace => 'Git を使う前に、パソコンのワークスペースを選んでください。';

  @override
  String get gitWorking => '処理中…';

  @override
  String get gitRetryStatus => 'Git の状態を再取得';

  @override
  String get gitWorktreeUnavailable => 'ワークツリーを利用できません';

  @override
  String get gitActionsLabel => 'Git の操作';

  @override
  String get gitRefreshStatus => 'Git の状態を更新';

  @override
  String get gitShowMenu => 'メニューを表示';

  @override
  String get gitInitializeRepository => 'リポジトリを初期化';

  @override
  String get gitCreateBranch => 'ブランチを作成';

  @override
  String get gitTransferToWorkspace => '変更をワークスペースに移す';

  @override
  String get gitRemoveManagedWorktree => '管理対象のワークツリーを削除';

  @override
  String get gitGeneratePrDraft => 'PR の下書きを生成';

  @override
  String get gitCreatePullRequest => 'プルリクエストを作成';

  @override
  String get gitCommitAndPushMenu => 'コミットしてプッシュ';

  @override
  String get gitCommitPushCreatePrMenu => 'コミット・プッシュして PR を作成';

  @override
  String get gitDiscardAndReset => '破棄してリモートにリセット';

  @override
  String get gitWorktreeReady => 'ワークツリーの準備ができました';

  @override
  String get gitOpenChat => 'チャットを開く';

  @override
  String get gitOpenPullRequest => 'プルリクエストを開く';

  @override
  String get gitDetachedHead => 'デタッチされた HEAD';

  @override
  String get gitNoUpstream => '上流ブランチなし';

  @override
  String gitAheadBehind(int ahead, int behind) {
    return '$ahead 件先行 · $behind 件遅れ';
  }

  @override
  String get gitCommitChanges => '変更をコミット';

  @override
  String get gitPush => 'プッシュ';

  @override
  String get gitPullTitle => '変更をプルしますか？';

  @override
  String get gitPull => 'プル';

  @override
  String get gitViewDiff => '差分を表示';

  @override
  String get gitCurrentBranch => '現在のブランチ';

  @override
  String get gitBranchFallback => 'ブランチ';

  @override
  String get gitWriterModel => 'Git 文章作成モデル';

  @override
  String get gitConnectCodexModel =>
      'パソコンで Codex のモデルに接続すると、コミットメッセージや PR の下書きを生成できます。';

  @override
  String gitChangedFilesCount(int count) {
    return '$count 件のファイルに変更';
  }

  @override
  String get gitActionInitialize => 'Git を初期化';

  @override
  String get gitActionChanges => '変更';

  @override
  String get gitActionCommit => 'コミット';

  @override
  String get gitActionCommitAndPush => 'コミットしてプッシュ';

  @override
  String get gitActionCommitPushPr => 'コミット・プッシュ・PR';

  @override
  String get gitActionCreatePr => 'PR を作成';

  @override
  String get gitSectionSetup => 'セットアップ';

  @override
  String get gitSectionWrite => '書き込み';

  @override
  String get gitStatusNotInitialized => 'Git が初期化されていません';

  @override
  String get gitStatusUpToDate => 'リポジトリは最新です';

  @override
  String get gitStatusAheadOnly => 'ローカルブランチがリモートより進んでいます';

  @override
  String get gitStatusBehindOnly => 'リモートブランチがローカルより進んでいます';

  @override
  String get gitStatusDiverged => 'ローカルとリモートのブランチが分岐しています';

  @override
  String get gitStatusDirty => 'ローカルリポジトリに未コミットの変更があります';

  @override
  String get gitStatusDirtyAndBehind => 'ローカルに変更があり、リモートブランチも進んでいます';

  @override
  String get gitStatusNoUpstream => 'ブランチはまだ公開されていません';

  @override
  String get gitStatusDetachedHead => '現在のブランチを取得できません';

  @override
  String get gitStatusUnavailable => 'リポジトリの状態を取得できません';

  @override
  String gitReviewLocalCommits(int count) {
    return '$count 件のローカルコミット';
  }

  @override
  String get gitReviewTheCurrentBranch => '現在のブランチ';

  @override
  String gitReviewCreatingFrom(String name, String source) {
    return '$source から「$name」を作成しようとしています。ローカルの変更を新しいブランチに持っていくか、先にコミットしてから作成して切り替えてください。';
  }

  @override
  String gitReviewCommitsStayPrefix(
    String base,
    String commits,
    String message,
  ) {
    return '$base には、まだリモートにない $commits があります。これらのコミットは $base の履歴に残ります。$message';
  }

  @override
  String get gitReviewFilesWithChanges => 'ローカルに変更があるファイル：';

  @override
  String gitReviewMoreFiles(int count) {
    return 'ほか $count 件のファイル';
  }

  @override
  String gitReviewBringChangesTitle(String name) {
    return 'ローカルの変更を「$name」に持っていきますか？';
  }

  @override
  String get gitReviewCarryToNewBranch => '新しいブランチに持っていく';

  @override
  String gitReviewCommitsStayTitle(String base) {
    return 'ローカルのコミットは $base に残ります';
  }

  @override
  String gitReviewBranchCommitsStay(String base, String commits, String name) {
    return '$base には、まだリモートにない $commits があります。今「$name」を作成すると現在の HEAD から新しいブランチが始まりますが、これらのコミットは $base の履歴に残ります。';
  }

  @override
  String get gitReviewCreateAnyway => 'このまま作成';

  @override
  String get gitReviewManagedWorktreeNoun => '管理対象のワークツリー';

  @override
  String gitReviewQuotedName(String name) {
    return '「$name」';
  }

  @override
  String get gitReviewCopyTitle => '現在のブランチからローカルの変更をコピー';

  @override
  String get gitReviewMoveTitle => '現在のブランチからローカルの変更を移動';

  @override
  String get gitReviewVerbCopy => 'コピー';

  @override
  String get gitReviewVerbMove => '移動';

  @override
  String gitReviewOnlyCurrentBranch(
    String target,
    String verb,
    String current,
  ) {
    return '$targetを作成するときに$verbできるのは、現在のブランチのローカルの変更だけです。ベースブランチを「$current」に切り替えるか、ローカルの変更を整理してからワークツリーを作成してください。';
  }

  @override
  String gitReviewCopiedInto(String worktree) {
    return 'ローカルの変更は$worktreeにもコピーされます。無視されているファイルはここに残ります。';
  }

  @override
  String gitReviewMovedInto(String worktree) {
    return 'ローカルの変更は$worktreeに移動します。無視されているファイルはここに残ります。';
  }

  @override
  String get gitReviewTheManagedWorktree => '管理対象のワークツリー';

  @override
  String get gitReviewTheNewWorktree => '新しいワークツリー';

  @override
  String gitReviewWorktreeCommitsStay(
    String base,
    String commits,
    String target,
    String from,
    String suffix,
  ) {
    return '$base には、まだリモートにない $commits があります。$from から$targetを作成すると現在の HEAD から始まりますが、これらのコミットも $base の履歴に残ります。$suffix';
  }

  @override
  String get gitBadgeOpenWorktree => 'ワークツリーで開いています';

  @override
  String get gitBadgeOpenElsewhere => '別の場所で開いています';

  @override
  String get gitActionCompleted => 'Git の操作が完了しました。';

  @override
  String gitActionFailed(String error) {
    return '$error 結果が不明な操作をやり直す前に、更新してください。';
  }

  @override
  String get gitDismissMenu => 'メニューを閉じる';

  @override
  String get gitDiffPatch => 'パッチ';

  @override
  String gitDiffLine(int line) {
    return '$line 行目';
  }

  @override
  String gitDiffLines(int first, int last) {
    return '$first〜$last 行目';
  }

  @override
  String get gitDismissBranchPicker => 'ブランチの選択を閉じる';

  @override
  String get gitBadgeCurrent => '現在';

  @override
  String get gitBadgeDefault => 'デフォルト';

  @override
  String get gitCloseBranchPicker => 'ブランチの選択を閉じる';

  @override
  String get gitBranchPickerStale => 'スレッドまたはパソコンが変わりました。ブランチの選択を閉じて開き直してください。';

  @override
  String get gitSearchBranches => 'ブランチを検索';

  @override
  String get gitClearBranchSearch => 'ブランチの検索をクリア';

  @override
  String get gitBranches => 'ブランチ';

  @override
  String get gitNoBranchesFound => 'ブランチが見つかりません';

  @override
  String get gitNoBranchesHint => '別のキーワードで検索するか、ブランチの一覧を更新してください。';

  @override
  String gitCreateAndCheckout(String name) {
    return '「$name」を作成してチェックアウト';
  }

  @override
  String get gitNewBranchEllipsis => '新しいブランチ…';

  @override
  String get gitSwitching => '切り替え中…';

  @override
  String get gitRefreshing => '更新中…';

  @override
  String get gitReloadBranchList => 'ブランチの一覧を再読み込み';

  @override
  String get gitCloseWorktreeReview => 'ワークツリーの確認を閉じる';

  @override
  String get gitHandoffTitle => 'スレッドをワークツリーに引き継ぐ';

  @override
  String get gitForkTitle => 'スレッドを新しいワークツリーにフォーク';

  @override
  String get gitHandoff => '引き継ぐ';

  @override
  String get gitFork => 'フォーク';

  @override
  String get gitHandoffMessage =>
      '新しいワークツリーでブランチを作成してチェックアウトし、並行して作業を続けます。ブランチ名には djl/ が自動で付きます。';

  @override
  String get gitForkMessage =>
      '新しいワークツリーでブランチを作成してチェックアウトし、このチャットをそこへ新しいチャットとしてフォークします。';

  @override
  String get gitStartsFromBase => 'このベースブランチから始まります。';

  @override
  String get gitLoadingWorktreeBranches => 'ワークツリーのブランチを読み込み中';

  @override
  String get gitPreparingWorktree => 'ワークツリーを準備中';

  @override
  String get gitNewBranch => '新しいブランチ';

  @override
  String get gitNewBranchBody =>
      'ブランチをローカルに作成してチェックアウトします。未コミットの変更は現在の作業コピーに残ります。';

  @override
  String get gitThreadChangedReopenGit =>
      'スレッドの状態が変わりました。この Git 操作を閉じて開き直してください。';

  @override
  String get gitRepositoryChanges => 'リポジトリの変更';

  @override
  String gitFilesChanged(int count) {
    return '$count 件のファイルを変更';
  }

  @override
  String get gitExpandAll => 'すべて展開';

  @override
  String get gitCollapseAll => 'すべて折りたたむ';

  @override
  String gitPatchIndex(int index, int total) {
    return 'パッチ $index/$total';
  }

  @override
  String get chatUiComposerOptions => '入力オプション';

  @override
  String get chatUiStopDictation => '音声入力を停止';

  @override
  String get chatUiStartDictation => '音声入力を開始';

  @override
  String get chatUiResumeQueued => '待機中のメッセージを再開';

  @override
  String get chatUiStopTurn => '応答を停止';

  @override
  String get chatUiSendToDesktop => 'パソコンに送信';

  @override
  String get chatUiStartingRun => '実行を開始中';

  @override
  String get chatUiRemoveImage => '画像を削除';

  @override
  String get chatUiAttachedImage => '添付した画像';

  @override
  String chatUiDesktopImage(String source) {
    return 'パソコンの画像：$source';
  }

  @override
  String get chatUiImagePreviewUnavailable => '画像をプレビューできません';

  @override
  String get chatUiAddDesktopContext => 'パソコンのコンテキストを追加';

  @override
  String get chatUiEmptyGeneralTitle => '何に取り組みますか？';

  @override
  String get chatUiEmptyFolderPrefix => '「';

  @override
  String get chatUiEmptyFolderSuffix => '」で何をしますか？';

  @override
  String get chatUiEmptyGreeting => 'こんにちは！何をお手伝いしましょうか？';

  @override
  String get chatUiEncryptedCaption =>
      'Chats with your computer are end-to-end encrypted';

  @override
  String get chatUiUserMessage => 'あなたのメッセージ';

  @override
  String get chatUiAssistantMessage => 'アシスタントの返信';

  @override
  String get chatUiThreadActions => 'スレッドの操作';

  @override
  String get chatUiBranchesAndWorktrees => 'ブランチとワークツリー';

  @override
  String get chatUiGitActions => 'Git の操作';

  @override
  String get chatUiWorking => '処理中…';

  @override
  String get chatUiThinking => '考え中…';

  @override
  String get chatUiScrollToLatest => '最新のメッセージへ移動';

  @override
  String get chatUiSavedToPhotos => '写真に保存しました。';

  @override
  String get chatUiShareImageFailed => 'この画像を共有できませんでした。もう一度お試しください。';

  @override
  String get chatUiSaveImageFailed => 'この画像を保存できませんでした。もう一度お試しください。';

  @override
  String get chatUiLoadImageFailed => 'この画像を読み込めませんでした。';

  @override
  String get chatUiRetry => '再試行';

  @override
  String get chatUiImageReopenWorkspace => '再接続するか、元のワークスペースからこの画像を開き直してください。';

  @override
  String get chatUiImageReopenChat => 'ペアリング済みの元のチャットからこの画像を開き直してください。';

  @override
  String chatUiOpenImage(String name) {
    return '画像 $name を開く';
  }

  @override
  String get chatUiClose => '閉じる';

  @override
  String get chatUiShare => '共有';

  @override
  String get chatUiSaveToPhotos => '写真に保存';

  @override
  String get chatUiModelsGroup => 'モデル';

  @override
  String get chatUiRefreshModels => 'モデルを更新';

  @override
  String get chatUiDone => '完了';

  @override
  String get chatUiLoadingModels => 'モデルを読み込み中';

  @override
  String get chatUiNoModels => '利用できるモデルがありません';

  @override
  String get chatUiNoModelsHint => 'パソコンの DJL でプロバイダーに接続してから、モデルの一覧を更新してください。';

  @override
  String get chatUiNoMatchingModels => '該当するモデルはありません';

  @override
  String get chatUiSearchModels => 'プロバイダーやモデルを検索';

  @override
  String get chatUiClearModelSearch => 'モデルの検索をクリア';

  @override
  String get chatUiNavCloudChat => 'クラウドチャット';

  @override
  String get chatUiNavRemote => 'リモート';

  @override
  String get chatUiNavSearchFailed => 'チャットを検索できませんでした。';

  @override
  String get chatUiNavRetrySearch => 'もう一度検索';

  @override
  String get chatUiNavSearching => 'チャットを検索中…';

  @override
  String get chatUiNavPinned => 'ピン留め';

  @override
  String get chatUiNavPinnedEmpty =>
      'よく使うチャットをすぐ開けるようにしましょう。\nチャットを長押しするとピン留めできます。';

  @override
  String get chatUiNavRecent => '最近のチャット';

  @override
  String get chatUiNavRecentEmpty => 'チャットはここに表示されます。';

  @override
  String get chatUiNoMatchingChats => '該当するチャットはありません';

  @override
  String get chatUiCloseSearch => '検索を閉じる';

  @override
  String get chatUiSearchChats => 'チャットを検索';

  @override
  String get chatUiChatButton => 'チャット';

  @override
  String get chatUiNewChat => '新しいチャット';

  @override
  String get chatUiSettings => '設定';

  @override
  String get chatUiMoreActions => 'その他の操作';

  @override
  String get chatUiMenuNewChat => '新しいチャット';

  @override
  String get chatUiMenuQuickChat => 'クイックチャット';

  @override
  String get chatUiMenuNewProject => '新しいプロジェクト';

  @override
  String get chatUiMenuConnections => '接続';

  @override
  String get chatUiMenuSecurePairing => '安全なペアリングの詳細';

  @override
  String get chatUiMenuYourMac => 'あなたのパソコン';

  @override
  String get chatUiMenuActiveChats => '進行中のチャット';

  @override
  String get chatUiArchivedChats => 'アーカイブ済みのチャット';

  @override
  String get chatUiMenuRefresh => '更新';

  @override
  String get chatUiMenuDisconnect => '接続を解除';

  @override
  String get chatUiOpenNavigation => 'ナビゲーションを開く';

  @override
  String get chatUiSearchConversations => 'チャットを検索';

  @override
  String get chatUiDismissSearch => '検索を閉じる';

  @override
  String get chatUiStatusConnecting => '接続中';

  @override
  String get chatUiStatusDeviceOffline => 'デバイスがオフライン';

  @override
  String chatUiStatusDeviceOfflineSince(String time) {
    return '$time からスリープ中またはオフライン';
  }

  @override
  String get chatUiStatusOffline => 'オフライン';

  @override
  String chatUiConnectionStatus(String status) {
    return '接続状態：$status';
  }

  @override
  String get chatUiGroups => 'グループ';

  @override
  String get homeTabChats => 'チャット';

  @override
  String get homeGreetingMorning => 'おはようございます';

  @override
  String get homeGreetingAfternoon => 'こんにちは';

  @override
  String get homeGreetingEvening => 'こんばんは';

  @override
  String get chatUiExpandAll => 'すべて展開';

  @override
  String get chatUiCollapseAll => 'すべて折りたたむ';

  @override
  String chatUiCollapseChildChats(String title) {
    return '「$title」の子チャットを折りたたむ';
  }

  @override
  String chatUiExpandChildChats(String title) {
    return '「$title」の子チャットを展開';
  }

  @override
  String get chatUiDesktopChatActions => 'チャットの操作';

  @override
  String get chatUiArchiveProject => 'プロジェクトをアーカイブ';

  @override
  String get chatUiRemoveFromPhone => 'スマホから削除';

  @override
  String chatUiArchiveProjectTitle(String name) {
    return '「$name」をアーカイブしますか？';
  }

  @override
  String get chatUiArchiveProjectBody => 'このプロジェクトの進行中のチャットがすべてアーカイブされます。';

  @override
  String chatUiRemoveProjectTitle(String name) {
    return 'このスマホから「$name」を削除しますか？';
  }

  @override
  String get chatUiRemoveProjectBody =>
      'このプロジェクトのチャットは、このスマホの DJL からのみ削除されます。パソコンや Codex observer からは何も削除されません。';

  @override
  String chatUiExpandProject(String name) {
    return 'プロジェクト $name を展開';
  }

  @override
  String chatUiCollapseProject(String name) {
    return 'プロジェクト $name を折りたたむ';
  }

  @override
  String chatUiNewChatIn(String name) {
    return '$name で新しいチャット';
  }

  @override
  String get chatUiNewGroup => '新しいグループ';

  @override
  String get chatUiGroupButton => 'グループ';

  @override
  String get chatUiOfflineSavedChats => 'オフライン · 保存済みのチャットを表示中';

  @override
  String get chatUiReconnect => '再接続';

  @override
  String get chatUiNoMatchingChatsPeriod => '該当するチャットはありません。';

  @override
  String get chatUiNoStudioThreads => '仕事のチャットはまだありません';

  @override
  String get chatUiNoProjectChats => 'コードのチャットはまだありません';

  @override
  String get desktopAttentionApproval => '承認が必要です';

  @override
  String get desktopAttentionQuestion => 'エージェントから質問があります';

  @override
  String get desktopAttentionFailedRun => '実行に失敗しました';

  @override
  String get desktopAttentionBlockedGoal => '目標の確認が必要です';

  @override
  String get desktopAttentionCompletedRun => '確認できます';

  @override
  String get desktopFailurePermission =>
      '要求されたアクセスを確認するか、このチャットのアクセスモードを変更してから、もう一度実行してください。';

  @override
  String get desktopFailureSignIn => 'パソコンでもう一度ログインしてから、もう一度実行してください。';

  @override
  String get desktopFailureTimeout => 'パソコンとの接続を確認してから、もう一度実行してください。';

  @override
  String get desktopFailureNetwork => 'パソコンと中継サーバーがオンラインか確認してから、もう一度実行してください。';

  @override
  String get desktopFailureCheck => 'チャットを開いて失敗したチェックを確認し、修正してから再試行してください。';

  @override
  String get desktopFailureGeneric => 'チャットを開いて最後のステップを確認し、問題を解決してから再試行してください。';

  @override
  String desktopAttentionAllowCommand(String command) {
    return 'Codex に「$command」の実行を許可しますか？';
  }

  @override
  String get desktopAttentionAwaitingPermission => 'Codex は続行するための許可を待っています。';

  @override
  String get desktopAttentionAnswerAgent => 'チャットを開いてエージェントに回答してください。';

  @override
  String get desktopGoalBlocked =>
      '目標が進められなくなっています。チャットを開いて、エージェントが必要としているものを確認してください。';

  @override
  String get desktopGoalUsageLimited =>
      '使用量の上限に達したため、この目標は一時停止しました。再開する前にチャットを確認してください。';

  @override
  String get desktopGoalBudgetLimited =>
      'この目標は予算の上限に達しました。次にどうするか決める前に、結果を確認してください。';

  @override
  String get desktopRunFinishedReview => '実行が完了しました。続ける前に、結果とファイルの変更を確認してください。';

  @override
  String get desktopScopeStudio => '仕事';

  @override
  String get desktopScopeProjects => 'コード';

  @override
  String get desktopNoProject => 'プロジェクトなし';

  @override
  String get desktopGroupPinned => 'ピン留め';

  @override
  String get desktopUntitledChat => '無題のチャット';

  @override
  String get desktopComposerTooManyImages => '画像は 4 枚まで選べます。';

  @override
  String get desktopContextIncomplete => '選択したコンテキストが不完全です。削除してから選び直してください。';

  @override
  String get desktopApproveForMeUnsupported =>
      'この実行環境は「自動で承認」に対応していません。パソコンで Codex を更新してから再試行してください。';

  @override
  String get desktopEnterChatName => 'チャット名を入力してください。';

  @override
  String get desktopContextPickerStale =>
      '接続先のパソコンが変わりました。コンテキストの選択を開き直してください。';

  @override
  String get desktopNoSkillList => 'パソコンからスキルの一覧が返されませんでした。';

  @override
  String get desktopNoPluginList => 'パソコンからプラグインの一覧が返されませんでした。';

  @override
  String get desktopNoFileMatches => 'パソコンから一致するファイルが返されませんでした。';

  @override
  String get desktopPairedDisconnectedOrChanged =>
      'ペアリング済みのパソコンとの接続が切れたか、パソコンが変わりました。';

  @override
  String get desktopPairedChangedRefreshOverview =>
      'ペアリング済みのパソコンが変わりました。概要を更新してください。';

  @override
  String get desktopPairedChangedRefreshChats =>
      'ペアリング済みのパソコンが変わりました。チャットを更新してください。';

  @override
  String get desktopIdentityMismatch =>
      'パソコンの識別情報またはセキュリティプロトコルがペアリング情報と一致しません。';

  @override
  String get desktopHandshakeUnverified => 'パソコンのハンドシェイク署名を検証できませんでした。';

  @override
  String get desktopHandshakeTimedOut => 'パソコンとの安全なハンドシェイクがタイムアウトしました。';

  @override
  String get desktopSecureConnectionRefused => 'パソコンが安全な接続を拒否しました。';

  @override
  String get desktopHandshakeInterrupted => '安全なハンドシェイク中にパソコンとの接続が途切れました。';

  @override
  String get desktopSecureConnectionRejected => 'パソコンとの安全な接続が拒否されました。';

  @override
  String get desktopInvalidFrame => 'パソコンから無効なデータを受信しました。';

  @override
  String get desktopSecureTransportFailed => 'パソコンとの安全な通信に失敗しました。';

  @override
  String get desktopUnencryptedRejected => 'パソコンからの暗号化されていない通信を拒否しました。';

  @override
  String get desktopPayloadDecodeFailed => 'パソコンから受信したデータの一部を読み取れませんでした。';

  @override
  String get desktopRequestFailed => 'パソコンへのリクエストに失敗しました。';

  @override
  String get desktopIsDisconnected => 'パソコンとの接続が切れています。';

  @override
  String get desktopConnectionChanged => 'パソコンとの接続が変わりました。';

  @override
  String get desktopRequestTimedOut =>
      'パソコンへのリクエストがタイムアウトしました。結果は不明です。再試行する前に更新してください。';

  @override
  String get desktopDisconnectedRefresh => 'パソコンとの接続が切れました。操作をやり直す前に更新してください。';

  @override
  String get desktopVerifiedHostRequired => '検証済みの保存済みパソコンが必要です。';

  @override
  String get desktopResponseFailed =>
      'パソコンでこの応答を完了できませんでした。プロバイダーの設定を確認して再試行してください。';

  @override
  String get desktopWaitBeforeMovingProject =>
      'プロジェクトを移動する前に、実行中のチャット操作の完了を待ってください。';

  @override
  String get desktopProviderUnavailable =>
      'このチャットのプロバイダーを利用できません。パソコンで接続するか、別のプロバイダーを選んでください。';

  @override
  String get desktopReopenBeforeRestore => '変更を復元する前に、このチャットを開き直して内容を確認してください。';

  @override
  String get desktopSwitchCancelled => '切り替えをキャンセルしました。再接続するデバイスを選んでください。';

  @override
  String get desktopSelectionClearUnconfirmed =>
      '保存済みの選択が解除されたか確認できませんでした。デバイスのロックを解除し、保存済みのパソコンを選んで復元してください。';

  @override
  String get desktopLinkIdentityUnavailable =>
      'このリンクに対応する保存済みパソコンの識別情報が見つかりません。検証済みのパソコンからチャットを開いてください。';

  @override
  String get desktopChooseMatchingMac =>
      'このリンクに対応する保存済みのパソコンを選んでください。検証済みの識別情報が一致している必要があります。';

  @override
  String get desktopWaitingForMac => '選択したパソコンを待っています。利用できるようになったら再試行してください。';

  @override
  String get desktopLinkedConversationUnavailable => 'リンク先のパソコンのチャットを利用できません。';

  @override
  String get desktopLinkedConversationLoadFailed =>
      'リンク先のチャットを読み込めませんでした。選択したパソコンで再試行してください。';

  @override
  String get desktopDevicePreferencesLoadFailed =>
      'このデバイスの設定を読み込めませんでした。デバイスのロックを解除して再試行してください。';

  @override
  String get desktopSavedDesktopsOpenFailed =>
      '保存済みのパソコンを開けませんでした。デバイスのロックを解除してもう一度お試しください。';

  @override
  String get desktopModelUnavailable =>
      '選択したモデルはパソコンで利用できません。利用できるモデルを選んでください。';

  @override
  String get desktopStopRunsUnconfirmed =>
      '実行の停止を確認できませんでした。もう一方のパソコンでまだ実行中の可能性があります。';

  @override
  String get desktopPairingIdentityReadFailed =>
      '安全なペアリングの識別情報を読み取れませんでした。デバイスのロックを解除してから「再接続」を選んでください。';

  @override
  String get desktopRuntimeOtherHistory => '実行環境から別のチャットの履歴が返されました。';

  @override
  String get desktopLinkedHistoryUnverified => 'リンク先のチャット履歴を検証できませんでした。';

  @override
  String get desktopIdleChatAndProjectRequired =>
      '待機中の現在のチャットと、有効なプロジェクトが必要です。';

  @override
  String get desktopProjectChangeUnverified =>
      '実行環境でこのチャットのプロジェクト変更が確認されませんでした。';

  @override
  String get desktopForkUnidentified =>
      '実行環境で作成されたフォークを特定できませんでした。更新してから再試行してください。';

  @override
  String get desktopForkNotSeparate => '実行環境で別のチャットが作成されませんでした。';

  @override
  String get desktopForkUnsupported =>
      'この実行環境はチャットのフォークに対応していません。パソコンで DJL を更新してから再試行してください。';

  @override
  String get desktopReadSettingsFirst => '新しいチャットを作成する前に、保存済みの設定を読み込んでください。';

  @override
  String get desktopConnectMacWithModels =>
      '新しいチャットを作成する前に、利用できるモデルがあるパソコンに接続してください。';

  @override
  String get desktopChatCreatedElsewhere =>
      'パソコンが別のプロジェクトフォルダにチャットを作成しました。ローカルの下書きは残っています。';

  @override
  String get desktopDraftContextOtherFolder =>
      '下書きのコンテキストは別のプロジェクトフォルダのものです。削除してから選び直してください。';

  @override
  String get desktopQueuedPlanModelRequired =>
      '待機中のこの下書きを送信する前に、計画モードに対応した利用可能なモデルを選んでください。';

  @override
  String get desktopChooseModelFirst => '先に利用できるモデルを選んでください。';

  @override
  String get desktopRunChangedBeforeQueue =>
      '待機中のメッセージを送る前に、実行中の処理が変わりました。再開する前に更新してください。';

  @override
  String get desktopRunChangedBeforeSteer =>
      '実行中の処理が変わりました。もう一度指示を追加する前に更新してください。';

  @override
  String get desktopModelBeforeLeavingPlan => '計画モードを終了する前に、利用できるモデルを選んでください。';

  @override
  String get desktopPlanModeUnsupported =>
      'この実行環境は計画モードに対応していないため、通常のメッセージとして送信しました。';

  @override
  String get desktopRunIdPending =>
      '実行中の処理の ID がまだ発行されていません。しばらくしてからもう一度お試しください。';

  @override
  String get desktopRuntimeOtherTurnPage => '実行環境から別のチャットのやり取りが返されました。';

  @override
  String get desktopRuntimeNoTurnState => '実行環境からこのチャットのやり取りの状態が返されませんでした。';

  @override
  String get desktopRuntimeInvalidTurnState => '実行環境から無効なやり取りの状態が返されました。';

  @override
  String get desktopRetryApprovalUnacknowledged => 'パソコンで再試行の承認が確認されませんでした。';

  @override
  String get desktopDeviceFallbackName => 'デバイス';

  @override
  String get desktopServerThisComputer => 'このパソコン';

  @override
  String get desktopServerReadOnly => '読み取り専用';

  @override
  String get desktopServerApproveOnComputer => 'パソコンで承認';

  @override
  String get desktopWorkOnMenu => '作業する場所';

  @override
  String desktopMachineAdd(String name) {
    return '$name を追加';
  }

  @override
  String get desktopMachineAddDetail => 'コード入力は不要';

  @override
  String get desktopDeviceChangeUnconfirmed =>
      '変更を確認できませんでした。保存された名前を確認して再試行してください。このデバイスが削除または置き換えられた場合は、編集画面を閉じて開き直してください。';

  @override
  String get desktopPreferencesReloadFailed =>
      'このデバイスの設定を確認または再読み込みできませんでした。デバイスのロックを解除して再試行してから、もう一度保存してください。';

  @override
  String get desktopRunChangedBeforePlan =>
      '実行中の処理が変わりました。この計画を実行する前に更新してください。';

  @override
  String get desktopQueueMessageArrived =>
      'メッセージが届きました。待機中のメッセージを再開する前に、結果を確認してください。';

  @override
  String get desktopQueueDeliveryUnconfirmed =>
      '待機中のメッセージの送信を確認できませんでした。再試行する前にこのチャットを開き直してください。';

  @override
  String get desktopRequestFromEarlierSession =>
      'このリクエストは以前のパソコンのセッションのものです。チャットを更新してください。';

  @override
  String get desktopUndoReconnect => '取り消しを確認する前に、パソコンに再接続してください。';

  @override
  String get desktopUndoReopen => '変更を取り消す前に、このチャットを開き直して応答を確認してください。';

  @override
  String get desktopUndoRepoBusy =>
      'このリポジトリでチャットが実行中です。応答を取り消すのは少し待ってからにしてください。';

  @override
  String get desktopUndoWaitResponse => '変更を取り消す前に、実行中の応答が終わるのを待ってください。';

  @override
  String get desktopUndoPersistFailed => '取り消しの結果を保存できませんでした。';

  @override
  String get desktopUndoRepoUnverified =>
      '応答のリポジトリを検証できませんでした。再接続してもう一度確認してください。';

  @override
  String get desktopReconnectToRefreshModels => 'モデルを更新するには、パソコンに再接続してください。';

  @override
  String get desktopAccessModeNotApplied => '要求したアクセスモードがパソコンに適用されませんでした。';

  @override
  String get desktopSubagentOfflineCached => 'オフライン · キャッシュされた詳細';

  @override
  String get desktopSubagentLoading => 'エージェントの詳細を読み込み中';

  @override
  String get desktopSubagentLoaded => '詳細を読み込みました';

  @override
  String get desktopSubagentIdentityUnknown => 'エージェントを特定できません';

  @override
  String get desktopSubagentLoadFailed => 'エージェントの詳細を読み込めませんでした';

  @override
  String get desktopSavedDeviceChanged => 'この保存済みデバイスが変わりました。もう一度選んでください。';

  @override
  String get desktopMacIdentityMismatch => '選択したパソコンの識別情報が一致しませんでした。';

  @override
  String get desktopOfflineChatsOpenFailed =>
      'オフラインのチャットを開けませんでした。デバイスのロックを解除するか、再接続して読み込んでください。';

  @override
  String get desktopOfflineChatsSaveFailed =>
      'オフラインのチャットを保存できませんでした。デバイスのロックを解除してもう一度お試しください。';

  @override
  String get desktopChoosePairedDesktop => 'ペアリング済みのパソコンを選んでください。';

  @override
  String get desktopSavedLocallyUnconfirmed =>
      'このデバイスに保存しました。パソコン側の変更は確認できなかったため、再試行する前に更新してください。';

  @override
  String get desktopImageEmptyOrTooLarge => '選択した画像は空か、大きすぎます。小さい画像を選んでください。';

  @override
  String get desktopImageUnsupported => '選択したファイルは対応している画像形式ではありません。';

  @override
  String get desktopImageResizeFailed =>
      'このデバイスでは画像のサイズを変更できませんでした。1600 ピクセル以下の画像を選んでください。';

  @override
  String get desktopImageTooLarge => '選択した画像が大きすぎます。小さい画像を選んでください。';

  @override
  String get desktopContextFolderChanged =>
      'プロジェクトフォルダが変わりました。既存のコンテキストを削除するか、元のフォルダに戻ってください。';

  @override
  String get desktopPickerOpenFailed => '選択画面を開けませんでした。もう一度お試しください。';

  @override
  String get desktopWorktreeStale =>
      '接続先のパソコンまたはチャットが変わりました。このワークツリーの操作を開き直してください。';

  @override
  String get desktopNotGitRepository => 'このフォルダは Git リポジトリではなくなりました。';

  @override
  String get desktopBranchAlreadyExists => 'ブランチはすでに存在します';

  @override
  String get desktopWorktreeUnidentified =>
      'パソコンで新しいワークツリーを特定できませんでした。更新してから再試行してください。';

  @override
  String get desktopForkUnverified => 'フォークの結果を検証できませんでした。';

  @override
  String get desktopHandoffUnverified =>
      'パソコンで引き継ぎ先が確認されませんでした。再試行する前に両方のフォルダを確認してください。';

  @override
  String get desktopWorktreePathUnavailable => 'ワークツリーのパスを利用できません。';

  @override
  String get desktopLocalCheckoutUnresolved =>
      'このワークツリーに対応するローカルのチェックアウトが見つかりませんでした。';

  @override
  String get desktopWorktreeHandoffFailed => 'ワークツリーへの引き継ぎに失敗しました';

  @override
  String get desktopWorktreeForkFailed => 'ワークツリーへのフォークに失敗しました';

  @override
  String desktopAccessModeNotAppliedBy(String method) {
    return '$method で選択したアクセスモードが適用されませんでした。';
  }

  @override
  String desktopApprovalReviewerNotApplied(String method) {
    return '$method で選択した承認者が適用されませんでした。';
  }

  @override
  String desktopApprovalPolicyNotApplied(String method) {
    return '$method で選択した承認ポリシーが適用されませんでした。';
  }

  @override
  String desktopSandboxNotApplied(String method) {
    return '$method で選択したサンドボックスの権限が適用されませんでした。';
  }

  @override
  String desktopForkResultUnknown(String error) {
    return '$error フォークの結果が不明な可能性があります。更新してから再試行してください。';
  }

  @override
  String desktopSendResultUnknown(String error) {
    return '$error 送信の結果が不明な可能性があります。チャットを更新してから再試行してください。';
  }

  @override
  String desktopQueuePaused(String reason) {
    return '待機キューを一時停止しました：$reason';
  }

  @override
  String desktopWorktreeExists(String branch) {
    return '「$branch」のワークツリーはすでに存在します。別の名前を選んでください。';
  }

  @override
  String desktopRollbackFailed(String reason) {
    return '追跡中の変更を自動で元に戻せませんでした：$reason。再試行する前に両方のフォルダを確認してください。';
  }

  @override
  String desktopWorktreeKeptAt(String path) {
    return '新しいワークツリーは $path に残してあります。再試行する前に確認してください。';
  }

  @override
  String get desktopWorktreeMayExist =>
      'ワークツリーが作成された可能性があり、そのまま残してあります。再試行する前に更新して確認してください。';

  @override
  String get pairingEnterTenCharCode =>
      'パソコンの「リモート」設定に表示されている 10 文字のコードを入力してください。';

  @override
  String get pairingSecureRelayRequired => 'ペアリングには安全な中継サーバーの URL が必要です。';

  @override
  String get pairingPairedMac => 'ペアリング済みのパソコン';

  @override
  String pairingDeviceLimit(int count, String connections) {
    return 'ペアリングできるパソコンは $count 台までです。追加するには「$connections」で 1 台削除してください。';
  }

  @override
  String get pairingNotAPairingCode =>
      'これは DJL のペアリング用 QR コードや貼り付け用コードではありません。';

  @override
  String get pairingUpdateDesktop =>
      'パソコンの DJL を更新してください。このペアリングは別のプロトコルを使っています。';

  @override
  String get pairingProofMismatch =>
      'ペアリングコードまたは QR コードが一致しませんでした。新しいコードを生成して、もう一度お試しください。';

  @override
  String get pairingInvalidIdentifier => 'デバイスまたはセッションの ID が無効です。';

  @override
  String get pairingInvalidIdentityKey => 'パソコンの識別キーが無効です。';

  @override
  String get pairingCodeExpired =>
      'このペアリングコードは有効期限が切れています。パソコンで新しいコードを生成してください。';

  @override
  String get pairingPrefsUnavailable => '保存済みのデバイス設定を利用できません。';

  @override
  String get pairingDeviceChangedReopen =>
      'この保存済みデバイスが変わりました。編集画面を閉じて開き直してください。';

  @override
  String get pairingRecoverSelectionFailed =>
      '保存済みの選択を復元できませんでした。パソコンを選ぶ前に、デバイスのロックを解除して再試行してください。';

  @override
  String get pairingDeviceChangedChooseAgain => '保存済みのデバイスが変わりました。もう一度選んでください。';

  @override
  String get pairingConfirmSavedFailed =>
      '選択したパソコンが保存されたか確認できませんでした。デバイスのロックを解除し、保存済みのパソコンを選んで復元してください。';

  @override
  String get pairingRelayDifferentIdentity =>
      '信頼済みの中継サーバーから別のパソコンの識別情報が返されました。もう一度ペアリングしてください。';

  @override
  String get pairingRelayTemporarilyUnavailable => 'パソコンの中継サーバーは一時的に利用できません。';

  @override
  String get pairingRelayInvalidResponse => 'パソコンの中継サーバーから無効な応答が返されました。';

  @override
  String get pairingTrustedComputerOffline => '信頼済みのパソコンがオフラインです。';

  @override
  String get pairingServiceUnavailable => 'パソコンのペアリングサービスを利用できません。';

  @override
  String get pairingRelayUnreachable => 'パソコンの中継サーバーに接続できませんでした。';

  @override
  String get pairingRelayUnsupportedMethod => 'この中継サーバーはこのペアリング方法に対応していません。';

  @override
  String get pairingRelayRequired => '中継サーバーの URL が必要です。';

  @override
  String get pairingEnterOneTimeCode => 'ワンタイムコードを入力';

  @override
  String get pairingFindCodeHint => 'コードは DJL Desktop の「設定 → リモート」で確認できます。';

  @override
  String get pairingCodeLabel => 'ペアリングコード';

  @override
  String get pairingRelayConfigured => '中継サーバー設定済み';

  @override
  String get pairingRelaySettings => '中継サーバーの設定';

  @override
  String get pairingInProgress => 'ペアリング中…';

  @override
  String get pairingPair => 'ペアリング';

  @override
  String get pairingSecureDetailsTitle => '安全なペアリングの詳細';

  @override
  String get pairingSecureDetailsBody =>
      'パソコンで DJL →「設定」→「リモート」を開き、ペアリングコードをコピーしてここに貼り付けてください。';

  @override
  String get pairingPasteCode => 'ペアリングコードを貼り付け';

  @override
  String get pairingPayloadHint => 'RMX1:… または QR の JSON';

  @override
  String get pairingPairSecurely => '安全にペアリング';

  @override
  String get pairingRelayUrlLabel => 'パソコンの中継サーバーの URL';

  @override
  String get pairingSwitchDeviceTitle => 'デバイスを切り替えますか？';

  @override
  String get pairingSwitchDeviceBody =>
      'DJL はこのパソコンで実行中の処理の停止を試み、もう一方のデバイスのチャットを読み込み直します。';

  @override
  String get pairingSwitch => '切り替え';

  @override
  String get pairingCancellingSwitch => '切り替えをキャンセル中…';

  @override
  String get pairingSwitchingDevice => 'デバイスを切り替え中…';

  @override
  String get pairingCancelSwitch => '切り替えをキャンセル';

  @override
  String get pairingChooseMatchingMac =>
      'このリンクの検証済み識別情報と一致する、保存済みのパソコンを選んでください。';

  @override
  String get pairingChooseMacForLink => 'リンク先のチャットを開くには、保存済みのパソコンを選んでください。';

  @override
  String get pairingOpeningLinkedConversation => 'リンク先のパソコンのチャットを開いています…';

  @override
  String get pairingRetryDesktopLink => 'リンクを開き直す';

  @override
  String get pairingCancelDesktopLink => 'リンクを開くのをキャンセル';

  @override
  String get pairingMatchesLinkIdentity => 'このリンクの検証済み識別情報と一致';

  @override
  String get pairingDifferentIdentity => 'パソコンの識別情報が異なります';

  @override
  String get pairingSavedVerifiedIdentity => '保存・検証済みのパソコンの識別情報';

  @override
  String get pairingReconnect => '再接続';

  @override
  String get pairingConnections => '接続';

  @override
  String get pairingScanQrCode => 'QR コードをスキャン';

  @override
  String get pairingPairWithCode => 'コードでペアリング';

  @override
  String get pairingConnectToDesktop => 'DJL Desktop に接続';

  @override
  String get pairingChooseSavedMac => '保存済みのパソコンを選択';

  @override
  String get pairingFirstPairingHint =>
      'Mac・Windows・Linux のパソコンで DJL を開き、「設定 → リモート」に進んでください。';

  @override
  String get pairingGetDesktop => 'Mac・Windows・Linux 版 DJL を入手';

  @override
  String get pairingScanTitle => 'DJL Desktop の QR をスキャン';

  @override
  String get pairingCameraDenied =>
      'カメラへのアクセスが許可されていません。代わりにペアリングコードを貼り付けることもできます。';

  @override
  String get pairingScanUnsupported =>
      'このデバイスでは QR をスキャンできません。代わりにペアリングコードを貼り付けることもできます。';

  @override
  String get pairingCameraUnavailable =>
      'カメラを利用できません。代わりにペアリングコードを貼り付けることもできます。';

  @override
  String get pairingSwitchDevice => 'デバイスを切り替え';

  @override
  String get pairingSwitchTo => '切り替え先';

  @override
  String get pairingStatusSwitching => '切り替え中…';

  @override
  String get pairingStatusConnected => '接続済み';

  @override
  String get pairingStatusSelected => '選択中';

  @override
  String get pairingStatusPrevious => '前回使用';

  @override
  String get pairingStatusSaved => '保存済み';

  @override
  String get pairingForget => '削除';

  @override
  String get pairingForgetDeviceTitle => 'このデバイスを削除しますか？';

  @override
  String pairingForgetDeviceBody(String name) {
    return '$name はこのスマホから削除されます。再接続するには、もう一度 QR コードをスキャンしてください。';
  }

  @override
  String get pairingActiveBadge => '使用中';

  @override
  String pairingShowInMenu(String name) {
    return 'デバイスメニューに $name を表示';
  }

  @override
  String get pairingMenuVisibilityUnavailable => 'メニューの表示を設定できません';

  @override
  String get pairingClose => '閉じる';

  @override
  String get pairingActiveDevice => '使用中のデバイス';

  @override
  String pairingActiveDeviceNamed(String name) {
    return '使用中のデバイス：$name';
  }

  @override
  String pairingDevicesInMenu(int count) {
    return 'メニューに $count 台のデバイス';
  }

  @override
  String get pairingDevices => 'デバイス';

  @override
  String get pairingNoDevices => 'ペアリング済みのデバイスはまだありません。';

  @override
  String get pairingScanQr => 'QR をスキャン';

  @override
  String get pairingForgetDesktop => 'パソコンを削除';

  @override
  String get pairingRecencyNow => 'たった今';

  @override
  String pairingRecencyMinutes(int count) {
    return '$count 分';
  }

  @override
  String pairingRecencyHours(int count) {
    return '$count 時間';
  }

  @override
  String pairingRecencyDays(int count) {
    return '$count 日';
  }

  @override
  String pairingRecencyAgo(String age) {
    return '$age前';
  }

  @override
  String pairingRecencyIn(String age) {
    return '$age後';
  }

  @override
  String get chatUiCloseNavigation => 'ナビゲーションを閉じる';

  @override
  String get chatUiRuntime => '実行場所';

  @override
  String get chatUiContinueIn => '続ける場所';

  @override
  String get chatUiLocal => 'ローカル';

  @override
  String get chatUiWorktree => 'ワークツリー';

  @override
  String get chatUiCurrentBranch => '現在のブランチ';

  @override
  String get chatUiCollapseProjectControls => 'プロジェクトの設定を折りたたむ';

  @override
  String get chatUiExpandProjectControls => 'プロジェクトの設定を展開';

  @override
  String get chatUiQueuedMessages => '待機中のメッセージ';

  @override
  String get chatUiQueuedHint => '待機中の追加メッセージをシートで表示します';

  @override
  String get chatUiQueued => '待機中';

  @override
  String get chatUiQueuedNeedsPlanModel =>
      'この下書きを入力欄に移す前に、計画モードに対応したモデルを選んでください。';

  @override
  String chatUiImageCount(int count) {
    return '画像 $count 枚';
  }

  @override
  String get chatUiAttachedContext => '添付したコンテキスト';

  @override
  String get chatUiMoveDraftToInput => '入力欄に移動';

  @override
  String get chatUiSteerQueued => '待機中のメッセージを今すぐ指示として追加';

  @override
  String get chatUiSteer => '指示を追加';

  @override
  String get chatUiDeleteQueued => '待機中のメッセージを削除';

  @override
  String get chatUiCopyResponse => '応答をコピー';

  @override
  String get chatUiCopied => 'コピーしました';

  @override
  String get chatUiLoading => '読み込み中…';

  @override
  String get chatUiSelectModel => 'モデルを選択';

  @override
  String get chatUiSpeed => '速度';

  @override
  String get chatUiSpeedFast => '高速';

  @override
  String get chatUiChatControls => 'チャットの設定';

  @override
  String get chatUiControlsConnectionChanged => '接続が変わりました。チャットの設定を開き直してください。';

  @override
  String get chatUiEffort => 'エフォート';

  @override
  String get chatUiEffortFaster => '高速';

  @override
  String get chatUiEffortSmarter => '高精度';

  @override
  String get chatUiEffortRecommended => 'おすすめ';

  @override
  String get chatUiAboutEffort => 'エフォートについて';

  @override
  String get chatUiEffortNote =>
      'エフォートが高いほど、回答前に長く考えます。Ultracode では Claude が多段階のワークフローを自分で計画することもできます。';

  @override
  String get chatUiEffortNoteBasic => 'エフォートが高いほど、回答前に長く考えます。';

  @override
  String get chatUiCopySessionId => 'セッション ID をコピー';

  @override
  String get chatUiRenameChat => 'チャット名を変更';

  @override
  String get chatUiUnpinChat => 'ピン留めを解除';

  @override
  String get chatUiPinChat => 'チャットをピン留め';

  @override
  String get chatUiUnarchiveChat => 'アーカイブを解除';

  @override
  String get chatUiArchiveChat => 'チャットをアーカイブ';

  @override
  String get chatUiRemoveFromDevice => 'このデバイスから削除';

  @override
  String get chatUiSessionIdCopied => 'セッション ID をコピーしました。';

  @override
  String get chatUiRemoveChatTitle => 'このチャットをこのデバイスから削除しますか？';

  @override
  String get chatUiRemoveChatBodyArchived =>
      'チャットはパソコンに残ります。サブエージェントのチャットはこのデバイスでアーカイブされます。';

  @override
  String get chatUiRemoveChatBody =>
      'チャットはパソコンに残り、パソコン側でもアーカイブされます。サブエージェントのチャットはこのデバイスでアーカイブされます。';

  @override
  String get chatUiRemoveChat => 'チャットを削除';

  @override
  String get chatUiChatName => 'チャット名';

  @override
  String get chatUiSaveName => '名前を保存';

  @override
  String get chatUiCopyPathFailed => 'パスをコピーできませんでした。もう一度お試しください。';

  @override
  String get chatUiConversationChanged => 'チャットが変わりました';

  @override
  String get chatUiCloseLocation => '場所を閉じる';

  @override
  String get chatUiThreadLabel => 'スレッド';

  @override
  String get chatUiRenameConversation => 'チャット名を変更';

  @override
  String get chatUiPathLabel => 'パス';

  @override
  String get chatUiPathCopied => 'パスをコピーしました';

  @override
  String get chatUiCopyPath => 'パスをコピー';

  @override
  String get chatUiLocationStale => 'このシートを閉じて、チャットの場所を開き直してください。';

  @override
  String get chatUiMoreThreadActions => 'スレッドのその他の操作';

  @override
  String chatUiPreviousMessages(int count) {
    return '以前のメッセージ $count 件';
  }

  @override
  String chatUiMoreToolCalls(int count) {
    return 'ほか $count 件のツール呼び出し';
  }

  @override
  String chatUiRanCommands(int count) {
    return '$count 件のコマンドを実行';
  }

  @override
  String chatUiCommandsFailed(int count) {
    return '$count 件失敗';
  }

  @override
  String chatUiCommandsStopped(int count) {
    return '$count 件停止';
  }

  @override
  String get chatUiCollapsePreviousMessages => '以前のメッセージを折りたたむ';

  @override
  String get chatUiExpandPreviousMessages => '以前のメッセージを展開';

  @override
  String get chatUiCollapseCommands => 'コマンドを折りたたむ';

  @override
  String get chatUiExpandCommands => 'コマンドを展開';

  @override
  String get chatUiCollapseToolCalls => 'ツール呼び出しを折りたたむ';

  @override
  String get chatUiExpandToolCalls => 'ツール呼び出しを展開';

  @override
  String get chatUiQuestions => '質問';

  @override
  String chatUiQuestionPage(int page, int total) {
    return '$page/$total';
  }

  @override
  String get chatUiQuestionResponseUnknown =>
      '以前の回答がすでに送信されている可能性があります。もう一度回答する前に、パソコンの状態を確認してください。';

  @override
  String get chatUiBack => '戻る';

  @override
  String get chatUiQuestionClosing => '閉じています…';

  @override
  String get chatUiQuestionEsc => '閉じる';

  @override
  String get chatUiNext => '次へ';

  @override
  String get chatUiResponseSent => '回答を送信しました';

  @override
  String get chatUiSendingDots => '送信中…';

  @override
  String get chatUiSend => '送信';

  @override
  String chatUiSelectUpTo(int limit) {
    return '$limit 個まで選択';
  }

  @override
  String get chatUiOtherAnswer => 'その他の回答';

  @override
  String get chatUiYourAnswer => 'あなたの回答';

  @override
  String get settingsFontSystem => 'システム';

  @override
  String get settingsUnlockReason => 'DJL とリモートのコーディングセッションのロックを解除します。';

  @override
  String get settingsUsageWeekly => '週間';

  @override
  String settingsUsageWeeks(int count) {
    return '$count 週';
  }

  @override
  String settingsUsageDays(int count) {
    return '$count 日';
  }

  @override
  String settingsUsageHours(int count) {
    return '$count 時間';
  }

  @override
  String settingsUsageMinutes(int count) {
    return '$count 分';
  }

  @override
  String get settingsThemeSystem => 'システム';

  @override
  String get settingsThemeLight => 'ライト';

  @override
  String get settingsThemeDark => 'ダーク';

  @override
  String get settingsAppearance => '外観';

  @override
  String get settingsFont => 'フォント';

  @override
  String get settingsLiquidGlass => 'Liquid Glass';

  @override
  String get settingsHaptics => '触覚フィードバック';

  @override
  String get settingsNewChats => '新しいチャット';

  @override
  String get settingsNewChatMode => '開始モード';

  @override
  String get settingsHapticsDetail => '押す・選ぶ・送信するときに軽く振動します。';

  @override
  String get settingsTheme => 'テーマ';

  @override
  String get settingsNotifications => '通知';

  @override
  String get settingsInAppAlertsFooter => 'ほかのチャットのタスクが完了したときにバナーを表示します。';

  @override
  String get settingsInAppAlerts => 'アプリ内通知';

  @override
  String get settingsVoice => '音声';

  @override
  String get settingsVoiceFooter => '音声入力の内容は送信前に確認できます。返信の読み上げにはデバイスの音声を使います。';

  @override
  String get settingsSpeakReplies => '新しい返信を読み上げる';

  @override
  String get settingsRetryReading => '設定を再読み込み';

  @override
  String get settingsErrorPartialSave =>
      '一部のデフォルト設定が途中までしか保存されていない可能性があります。再読み込みした内容を確認して再試行してください。';

  @override
  String get settingsErrorPartialReload =>
      'デフォルト設定が途中までしか保存されていない可能性があり、設定を再読み込みできませんでした。先に設定を再読み込みしてください。';

  @override
  String get settingsErrorRead => '保存済みの設定を読み込めませんでした。設定を保持するには再試行してください。';

  @override
  String get settingsErrorSave => 'この設定を保存できませんでした。以前の設定のままです。もう一度お試しください。';

  @override
  String settingsUsageResets(String when) {
    return '$whenにリセット';
  }

  @override
  String get settingsUsage => '使用状況';

  @override
  String get settingsUsageFooter => 'ペアリング済みのデバイスから取得した、アカウント全体のレート制限です。';

  @override
  String get settingsUsageLoading => '現在の上限を読み込み中…';

  @override
  String get settingsUsageConnect => '現在の上限を読み込むには、ペアリング済みのデバイスに接続してください。';

  @override
  String get settingsUsageUnavailable => 'このアカウントのレート制限は取得できません。';

  @override
  String settingsUsageLeft(int percent) {
    return '残り $percent%';
  }

  @override
  String get settingsUsageStale => '前回取得した上限です。最新の情報にするには再接続するか更新してください。';

  @override
  String get settingsUsageRefreshTooltip => '使用状況を更新';

  @override
  String get settingsUsageRefreshing => '更新中…';

  @override
  String get settingsUsageRefresh => '更新';

  @override
  String get settingsUsageRuntimeUnavailable => 'この実行環境のレート制限は取得できません。';

  @override
  String get settingsUsageLoadFailed => '現在の上限を読み込めませんでした。もう一度お試しください。';

  @override
  String get settingsTitle => '設定';

  @override
  String get settingsOpenCloudChat => 'DJL Cloud のチャットを開く';

  @override
  String get settingsSignInCloud => 'DJL Cloud にログイン';

  @override
  String get settingsCloudSubtitle => 'パソコンがなくても、チャット・画像生成・バックグラウンドタスクが使えます';

  @override
  String get settingsDevicePermissions => 'デバイスの権限';

  @override
  String get settingsDevice => 'デバイス';

  @override
  String get settingsMyMacs => 'マイパソコン';

  @override
  String get settingsLocked => 'DJL はロックされています';

  @override
  String get settingsPreparing => 'DJL を準備中';

  @override
  String get settingsStartFailed => 'DJL を起動できませんでした';

  @override
  String get settingsPrivateNote => '離れている間も、リモートセッションは非公開に保たれます。';

  @override
  String get settingsRetryStartup => 'もう一度起動';

  @override
  String get settingsUnlockHint => 'Face ID、Touch ID、またはデバイスのパスコードで認証します';

  @override
  String get settingsUnlocking => 'ロックを解除中…';

  @override
  String get settingsUnlock => 'DJL のロックを解除';

  @override
  String get settingsLockSetup =>
      'DJL のロックを解除するには、Face ID、Touch ID、またはデバイスのパスコードを設定してください。';

  @override
  String get settingsLockStillLocked =>
      'DJL はまだロックされています。続けるには DJL のロックを解除してください。';

  @override
  String get settingsLockCancelled =>
      '認証がキャンセルされたか、利用できませんでした。続けるには DJL のロックを解除してください。';

  @override
  String get settingsBridgeUnknown => '不明';

  @override
  String get settingsBridgeInstalled => 'インストール済み';

  @override
  String get settingsBridgeUpToDate => '最新です';

  @override
  String get settingsBridgeUpdateAvailable => 'アップデートあり';

  @override
  String get settingsBridgeDifferentBuild => '別のビルド';

  @override
  String get settingsBridgeConnectHint =>
      'パソコンの DJL のバージョンを確認するには、パソコンに接続してください。';

  @override
  String get settingsBridgeStaleHint => '前回確認したバージョンです。再接続するともう一度確認できます。';

  @override
  String get settingsBridgeMatches => 'パソコンの DJL は最新のリリースです。';

  @override
  String get settingsBridgeNewer =>
      'DJL の新しいリリースがあります。パソコンの DJL をアップデートしてください。';

  @override
  String get settingsBridgeDifferent => 'パソコンで最新のリリースとは異なるビルドが実行されています。';

  @override
  String get settingsBridgeStatus => 'ステータス';

  @override
  String settingsBridgeLastKnown(String status) {
    return '前回の確認 · $status';
  }

  @override
  String get settingsVersion => 'バージョン';

  @override
  String get settingsBridgeLatest => '最新';

  @override
  String get settingsBridgeUpdate => 'パソコンの DJL をアップデート';

  @override
  String get settingsBridgeCheck => 'DJL のアップデートを確認';

  @override
  String settingsElapsedDays(int days) {
    return '$days 日';
  }

  @override
  String settingsElapsedHours(int hours, int minutes) {
    return '$hours 時間 $minutes 分';
  }

  @override
  String settingsElapsedMinutes(int minutes, int seconds) {
    return '$minutes 分 $seconds 秒';
  }

  @override
  String settingsElapsedSeconds(int seconds) {
    return '$seconds 秒';
  }

  @override
  String get settingsArchived => 'アーカイブ済み';

  @override
  String get settingsArchivedChats => 'アーカイブ済みのチャット';

  @override
  String settingsArchivedSaved(int count) {
    return 'このデバイスに $count 件保存';
  }

  @override
  String get settingsArchivedActions => 'アーカイブ済みチャットの操作';

  @override
  String get settingsUnarchive => 'アーカイブを解除';

  @override
  String get settingsRemoveFromPhone => 'スマホから削除';

  @override
  String get settingsRemove => '削除';

  @override
  String get settingsNoArchived => 'アーカイブ済みのチャットはありません';

  @override
  String settingsRemoveTitle(String title) {
    return 'このスマホから「$title」を削除しますか？';
  }

  @override
  String get settingsRemoveBody =>
      'このスマホの DJL からチャットを削除するだけです。ペアリング済みのパソコンからは何も削除されません。';

  @override
  String get settingsCloudRefreshFailed => 'アカウントと Cloud の設定を更新できませんでした。';

  @override
  String get settingsLinkFailed => 'このリンクを開けませんでした。もう一度お試しください。';

  @override
  String get settingsOpenNotificationsFailed => '通知設定を開けませんでした。もう一度お試しください。';

  @override
  String get settingsAlertsUnavailable => '利用不可';

  @override
  String get settingsAlertsOff => 'オフ';

  @override
  String get settingsAlertsEnabled => 'オン';

  @override
  String get settingsAlertsNotEnabled => '未設定';

  @override
  String get settingsBack => '戻る';

  @override
  String get settingsOpenNavigation => 'ナビゲーションを開く';

  @override
  String get settingsRetry => '再試行';

  @override
  String get settingsAccount => 'アカウント';

  @override
  String get settingsDjlAccount => 'DJL アカウント';

  @override
  String get settingsAvailableCredits => '利用可能なクレジット';

  @override
  String get settingsConversations => 'チャット';

  @override
  String get settingsArchivedChatsRow => 'アーカイブ済みのチャット';

  @override
  String get settingsRemoteAccess => 'リモートアクセス';

  @override
  String get settingsBackgroundAlerts => 'バックグラウンド通知';

  @override
  String get settingsEnableBackgroundAlerts => 'バックグラウンド通知をオン';

  @override
  String get settingsOpenNotificationSettings => '通知設定を開く';

  @override
  String get settingsVoiceIos =>
      '音声入力の内容は iPhone の中だけで処理されます。送信前にテキストを確認できます。返信の読み上げには iPhone の音声を使います。';

  @override
  String get settingsVoiceDevice =>
      '音声入力の内容はこのデバイスの中だけで処理されます。送信前にテキストを確認できます。返信の読み上げにはデバイスの音声を使います。';

  @override
  String get settingsAbout => '情報';

  @override
  String get settingsTerms => '規約';

  @override
  String get settingsPrivacy => 'プライバシー';

  @override
  String get settingsRetryLocalPrefs => 'このデバイスの設定を再読み込み';

  @override
  String get settingsDeviceNameOnPhone => 'このスマホでのデバイス名';

  @override
  String get settingsEditDeviceNameTooltip => 'デバイス名を編集';

  @override
  String get settingsClose => '閉じる';

  @override
  String get settingsEditDeviceNameTitle => 'デバイス名を編集';

  @override
  String get settingsDeviceName => 'デバイス名';

  @override
  String get settingsNicknameNote =>
      'このニックネームはこのスマホにのみ保存され、このデバイスが表示されるすべての場所で使われます。';

  @override
  String get settingsDeviceChanged => 'この保存済みデバイスが変わりました。編集画面を閉じて開き直してください。';

  @override
  String get settingsUseDefault => 'デフォルトに戻す';

  @override
  String get settingsSave => '保存';

  @override
  String get settingsAboutFooter =>
      'Chats with your paired computer are end-to-end encrypted. DJL Cloud chats are encrypted in transit and stored on DJL servers.';

  @override
  String get settingsHowDjlWorks => 'DJL のしくみ';

  @override
  String get settingsChatSupport => 'お問い合わせとサポート';

  @override
  String get settingsPrivacyPolicy => 'プライバシーポリシー';

  @override
  String get settingsTermsOfUse => '利用規約';

  @override
  String get settingsAboutDjl => 'DJL について';

  @override
  String get settingsOpenSource => 'オープンソース';

  @override
  String get settingsMitLicense => 'MIT ライセンス';

  @override
  String get hostYourMac => 'あなたのパソコン';

  @override
  String get hostUpdating => 'パソコンの DJL をアップデートしています。完了するとこのスマホは再接続します。';

  @override
  String get hostCheckingVersion => 'パソコンの DJL のバージョンを確認中…';

  @override
  String hostNowVersion(String version) {
    return 'パソコンの DJL は $version になりました。';
  }

  @override
  String hostStillVersion(String version) {
    return 'パソコンの DJL はまだ $version です。すでに最新の可能性があります。';
  }

  @override
  String get hostConnectedFooter =>
      'Your chats reach DJL on your computer through the DJL relay, end-to-end encrypted. The relay cannot read them.';

  @override
  String get hostReconnectFooter => '再接続するには、パソコンで DJL を開いてください。';

  @override
  String get hostDjlVersion => 'DJL のバージョン';

  @override
  String get hostCheckFailedNow => '今はパソコンを確認できませんでした。';

  @override
  String get hostReconnecting => '再接続中…';

  @override
  String get hostWakeScreen => '画面をオンにする';

  @override
  String get hostWakeScreenDetail => 'DJL の実行中にパソコンのディスプレイをオンにします。';

  @override
  String get hostKeepAwake => 'パソコンをスリープさせない';

  @override
  String get hostKeepAwakeDetail =>
      'DJL を開いている間、パソコンがスリープしないようにします。充電中の利用がおすすめです。';

  @override
  String get hostUpdates => 'アップデート';

  @override
  String get hostUpdateDjl => 'DJL をアップデート';

  @override
  String get hostUpdateDjlDetail => 'パソコンに最新の DJL をインストールしてから再接続します。';

  @override
  String get hostNotConnected => '未接続';

  @override
  String get hostConnectedChecking => '接続済み · 確認中';

  @override
  String get hostConnected => '接続済み';

  @override
  String hostStatusLabel(String status) {
    return 'パソコンの DJL、$status';
  }

  @override
  String get hostDjlOnYourMac => 'パソコンの DJL';

  @override
  String get hostUpdateTitle => 'パソコンの DJL をアップデートしますか？';

  @override
  String hostUpdateCurrent(String version) {
    return 'パソコンの DJL は $version です。';
  }

  @override
  String get hostUpdateBody =>
      '最新バージョンをインストールするため、パソコンの DJL が再起動します。このスマホは一瞬接続が切れますが、自動で再接続します。';

  @override
  String get hostUpdate => 'アップデート';

  @override
  String get hostContinueOnDesktop => 'パソコンで続ける';

  @override
  String get hostContinueTitle => 'パソコンで続けますか？';

  @override
  String get hostContinueBody => 'このチャットをパソコンの DJL で開きます。';

  @override
  String get hostContinue => '続ける';

  @override
  String get hostActionFinished => '操作が完了しました。';

  @override
  String get hostErrorUnsupported =>
      'パソコンの DJL はまだこの操作に対応していません。パソコンの DJL をアップデートしてください。';

  @override
  String get hostErrorRefused =>
      'パソコンがこの操作を拒否しました。パソコンの DJL を確認してから、もう一度お試しください。';

  @override
  String get hostErrorUncertain =>
      'うまくいったかどうか確認できませんでした。もう一度試す前にパソコンを確認してください。';

  @override
  String get hostCheckFailed => 'パソコンを確認できませんでした。もう一度お試しください。';

  @override
  String get hostCheckingFirst => 'パソコンを確認しています。少ししてからもう一度お試しください。';

  @override
  String get hostConnectFirst => '先にパソコンに接続してください。';

  @override
  String get hostNotConfirmed => 'パソコンでこの操作が確認されませんでした。もう一度試す前に確認してください。';

  @override
  String get hostOpenedOnMac => 'パソコンの DJL で開きました。';

  @override
  String get hostReconnectFirst => '先にパソコンに再接続してください。';

  @override
  String get hostReachFailed =>
      'パソコンの DJL に接続できませんでした。DJL が開いているか確認してから、もう一度お試しください。';

  @override
  String get hostWaking => 'パソコンの画面をオンにしています。';

  @override
  String get hostPrefReadFailed => '保存済みの設定を読み込めませんでした。再試行してください。';

  @override
  String get hostPrefSaveFailed => 'この設定を保存できませんでした。以前の設定のままです。もう一度お試しください。';

  @override
  String get hostPrefUnconfirmed => 'このスマホには保存しましたが、パソコンではまだ確認されていません。';

  @override
  String get pushTitle => 'プッシュ通知';

  @override
  String get pushUnsupported =>
      'このスマホはまだ DJL のプッシュ通知を受け取れません。エージェントが完了したかどうかは DJL を開いて確認してください。';

  @override
  String get pushDenied => 'スマホの「設定」で DJL の通知がオフになっています。';

  @override
  String get pushReady => 'エージェントが作業を終えたときや、回答が必要なときに通知を受け取れます。';

  @override
  String get pushSimulator => 'このシミュレーターではプッシュ通知を受け取れません。';

  @override
  String get pushUnavailableVersion => 'このバージョンではプッシュ通知を利用できません。';

  @override
  String get pushFailed => '通知をオンにできませんでした。オンラインのときにもう一度お試しください。';

  @override
  String get pushUnavailableNow => '現在、プッシュ通知を利用できません。';

  @override
  String get pushReadFailed => '通知の設定を読み込めませんでした。再試行してください。';

  @override
  String get pushUpdateFailed => '通知の設定を更新できませんでした。再試行してください。';

  @override
  String get whatsNewTitle => '新機能';

  @override
  String get whatsNewIntro => 'DJL の新しい機能をご紹介します。';

  @override
  String get whatsNewOnce => 'この画面はアプリのバージョンごとに一度だけ表示されます。';

  @override
  String get whatsNewGotIt => 'OK';

  @override
  String get whatsNewDismiss => 'リリースノートを閉じる';

  @override
  String get whatsNew100Design => '落ち着いたモノトーンのデザインになりました。';

  @override
  String get whatsNew100Groups => 'グループチャット：複数のエージェントと同時に話し、返信をリアルタイムで見られます。';

  @override
  String get whatsNew100Files => 'グループチャットでファイルや写真を送れるようになりました。';

  @override
  String get whatsNew100Mac => 'チャットはパソコンの DJL に直接届きます。';

  @override
  String get accountSomethingWrong => '問題が発生しました';

  @override
  String get accountTypeDeleteToConfirm => '確認のため DELETE と入力してください。';

  @override
  String get accountOk => 'OK';

  @override
  String get accountDone => '完了';

  @override
  String get accountEmail => 'メールアドレス';

  @override
  String get accountPlan => 'プラン';

  @override
  String get accountCredits => 'クレジット';

  @override
  String get accountUsageFooter =>
      '保存済みのリセットを使うと、両方の上限がリセットされ、週の期間も最初からになります。保存済みのリセットは付与から 90 日で期限切れになります。';

  @override
  String get accountFiveHourLimit => '5 時間の上限';

  @override
  String get accountWeeklyLimit => '週間の上限';

  @override
  String get accountBankedResets => '保存済みのリセット';

  @override
  String accountNextExpires(String date, String year) {
    return '次の期限：$year年$date';
  }

  @override
  String get accountNone => 'なし';

  @override
  String accountUseOne(int count) {
    return '1 回使う（残り $count 回）';
  }

  @override
  String get accountDeleteFooter =>
      'アカウントを削除すると、チャット、ファイル、クレジットが削除されます。30 日以内であれば、サポートに連絡して取り消すことができます。';

  @override
  String get accountSignOut => 'ログアウト';

  @override
  String get accountDelete => 'アカウントを削除';

  @override
  String accountUsedPercent(int percent) {
    return '$percent% 使用済み';
  }

  @override
  String get accountResetsNow => 'まもなくリセット';

  @override
  String get accountResetsTomorrow => '明日リセット';

  @override
  String get accountResetsYesterday => '昨日リセット済み';

  @override
  String get accountResetsNextWeek => '来週リセット';

  @override
  String get accountResetsLastWeek => '先週リセット済み';

  @override
  String accountResetsIn(String quantity) {
    return '$quantity後にリセット';
  }

  @override
  String accountResetsAgo(String quantity) {
    return '$quantity前にリセット済み';
  }

  @override
  String accountSeconds(int count) {
    return '$count 秒';
  }

  @override
  String accountMinutes(int count) {
    return '$count 分';
  }

  @override
  String accountHours(int count) {
    return '$count 時間';
  }

  @override
  String accountDays(int count) {
    return '$count 日';
  }

  @override
  String accountWeeks(int count) {
    return '$count 週間';
  }

  @override
  String get accountDeleteTitle => 'アカウントを削除しますか？';

  @override
  String get accountDeleteBody => '30 日を過ぎると元に戻せません。確認のため DELETE と入力してください。';

  @override
  String get accountTypeDelete => 'DELETE と入力';

  @override
  String get accountSignOutTitle => 'DJL Cloud からログアウトしますか？';

  @override
  String get notificationsTitle => '通知';

  @override
  String get notificationsMarkAllRead => 'すべて既読にする';

  @override
  String get notificationsCaughtUp => '新しい通知はありません';

  @override
  String get notificationsEmptyHint => '完了したタスクがここに表示されます。';

  @override
  String get notificationsTaskComplete => 'タスク完了';

  @override
  String get notificationsLoadMore => 'さらに読み込む';

  @override
  String notificationsStatus(String status) {
    String _temp0 = intl.Intl.selectLogic(status, {
      'succeeded': '成功',
      'failed': '失敗',
      'other': '$status',
    });
    return '$_temp0';
  }

  @override
  String get notificationsTaskStopped => 'タスクが停止しました';

  @override
  String get notificationsTaskFinished => 'タスクが終了しました';

  @override
  String get notificationsOpenResult => 'DJL を開いて結果を確認';

  @override
  String get notificationsDismiss => '通知を閉じる';

  @override
  String get reportOffensive => '不快・差別的な内容';

  @override
  String get reportHarmful => '有害・危険な内容';

  @override
  String get reportWrong => '誤り・誤解を招く内容';

  @override
  String get reportOther => 'その他';

  @override
  String get reportThanks => 'ありがとうございます。この回答を確認します。';

  @override
  String get reportTitle => 'この回答を報告';

  @override
  String get reportRateLimited => '報告が多すぎます。しばらくしてからもう一度お試しください。';

  @override
  String get reportFailed => '報告を送信できませんでした。もう一度お試しください。';

  @override
  String get reportIntro => 'DJL は回答の安全性を保つため、報告を確認しています。この回答のどこに問題がありますか？';

  @override
  String get reportDetailsHint => '詳細を追加（任意）';

  @override
  String get reportSending => '送信中…';

  @override
  String get reportSend => '報告を送信';

  @override
  String get attachmentsNoApp => 'このファイルを開けるアプリがありません。送信先のアプリを選んでください。';

  @override
  String get attachmentsOpenFailed => 'このファイルを開けませんでした';

  @override
  String get attachmentsCheckMac => 'パソコンが接続されているか確認してから、もう一度お試しください。';

  @override
  String get attachmentsImageUnshowable => 'この画像はここでは表示できません';

  @override
  String get attachmentsOpenElsewhere => '別のアプリで開く';

  @override
  String get attachmentsOpen => '開く';

  @override
  String get attachmentsShare => '共有';

  @override
  String get imagesSquare => '正方形';

  @override
  String get imagesLandscape => '横長';

  @override
  String get imagesPortrait => '縦長';

  @override
  String get imagesOnePerRequest =>
      '1 回のリクエストで画像は 1 枚です。DJL の処理中はチャットを離れても大丈夫です。';

  @override
  String get imagesCreate => '画像を作成';

  @override
  String get imagesMakeYours => 'あなただけの一枚を。';

  @override
  String get imagesDescribe => '被写体、スタイル、細部のイメージを入力してください。';

  @override
  String get imagesPromptHint => '朝の光が差し込む静かなアトリエ…';

  @override
  String get imagesShape => '形';

  @override
  String get imagesNotConfigured =>
      'このサーバーでは画像生成がまだ設定されていません。保存済みの画像は引き続き利用できます。';

  @override
  String get imagesStarting => '開始中…';

  @override
  String get imagesOpenImage => '画像を開く';

  @override
  String get imagesGenerated => '生成された画像';

  @override
  String get imagesOpenChat => 'チャットを開く';

  @override
  String get imagesActions => '画像の操作';

  @override
  String get imagesEditInChat => 'チャットで編集';

  @override
  String get imagesTitle => '画像';

  @override
  String get imagesYourImages => 'あなたの画像';

  @override
  String get imagesEmpty => '作成した画像はここに表示され、すぐに保存や共有ができます。';

  @override
  String get imagesEmptyNotConfigured => '画像の作成はまだ設定されていません。保存済みの画像はここに表示されます。';

  @override
  String get imagesLoadMore => 'さらに読み込む';

  @override
  String get imagesYourImage => 'あなたの画像';

  @override
  String get imagesShare => '共有';

  @override
  String get imagesSaveToPhotos => '写真に保存';

  @override
  String get imagesSaved => '写真に保存しました。';

  @override
  String get authSocialNotConfigured =>
      'このアプリではこのログイン方法が設定されていません。メールアドレスで続けてください。';

  @override
  String get authSocialOpenFailed => 'ログイン画面を開けませんでした。もう一度お試しください。';

  @override
  String get authSignInOptionsFailed => 'ログイン方法を読み込めませんでした。';

  @override
  String get authCloudSignInFailed => 'DJL Cloud にログインできませんでした。もう一度お試しください。';

  @override
  String get authSecureStorageFailed =>
      '安全なストレージを開けませんでした。デバイスのロックを解除して、もう一度お試しください。';

  @override
  String get authCheckEmailForCode => 'メールに届いた確認コードをご確認ください。';

  @override
  String get authRequestSent => 'リクエストを送信しました。メールをご確認ください。';

  @override
  String get authCloudDataNotCleared => '保存済みの Cloud データの一部を削除できませんでした。';

  @override
  String get authLinkOpenFailed => 'このリンクを開けませんでした。もう一度お試しください。';

  @override
  String get authWelcomeTitle => 'DJL へようこそ';

  @override
  String get authWelcomeSubtitle => 'アイデアも、チャットも、パソコンも。\nすべて DJL で。';

  @override
  String get authRetrySignInOptions => 'ログイン方法を再読み込み';

  @override
  String get authLoadingSignInOptions => 'ログイン方法を読み込み中';

  @override
  String get authContinueWithApple => 'Apple で続ける';

  @override
  String get authContinueWithGoogle => 'Google で続ける';

  @override
  String get authContinueWithEmail => 'メールアドレスで続ける';

  @override
  String get authPairWithMac => 'パソコンとペアリング';

  @override
  String get authNoMacHint => 'パソコンがなくても、ログインすれば DJL Cloud でチャットできます。';

  @override
  String get authTerms => '利用規約';

  @override
  String get authPrivacy => 'プライバシー';

  @override
  String get authVerifyAndContinue => '確認して続ける';

  @override
  String get authSignIn => 'ログイン';

  @override
  String get authEmailMeCode => 'メールでコードを受け取る';

  @override
  String get authCreateAccount => 'アカウントを作成';

  @override
  String get authSignInIncomplete => 'ログインを完了できませんでした。もう一度お試しください。';

  @override
  String get authPassword => 'パスワード';

  @override
  String get authEmailCode => 'メールのコード';

  @override
  String get authName => '名前';

  @override
  String get authEmail => 'メールアドレス';

  @override
  String get authSixDigitCode => '6 桁のコード';

  @override
  String authCodeSent(String email) {
    return '$email にコードを送信しました。有効期限は 10 分です。';
  }

  @override
  String get authCreateAccountHint =>
      '10 文字以上で入力してください。メールアドレスの確認のため、コードをお送りします。';

  @override
  String get authResendCode => 'コードを再送信';

  @override
  String authResendIn(int seconds) {
    return '$seconds 秒後に再送信できます';
  }

  @override
  String get authUseAnotherEmail => '別のメールアドレスを使う';

  @override
  String get authForgotPassword => 'パスワードをお忘れですか？';

  @override
  String get authResetPassword => 'パスワードをリセット';

  @override
  String get authPasswordUpdated => 'パスワードを更新しました';

  @override
  String get authSignInWithNewPassword => '新しいパスワードでログインしてください。';

  @override
  String get authBackToSignIn => 'ログインに戻る';

  @override
  String get authNewPassword => '新しいパスワード';

  @override
  String get authRecoveryHint => 'このメールアドレスのアカウントがある場合、復旧コードをお送りします。';

  @override
  String get authRecoveryCodeHint => '復旧コードと、10〜256 文字のパスワードを入力してください。';

  @override
  String get authSendRecoveryCode => '復旧コードを送信';

  @override
  String get chatUiWorktreeHandoffFailed => 'ワークツリーへの引き継ぎに失敗しました';

  @override
  String get chatUiOk => 'OK';

  @override
  String get chatUiSelectFolder => 'フォルダを選択';

  @override
  String get chatUiBrowseFolders => 'ローカルのフォルダを参照…';

  @override
  String get chatUiBranchOpenElsewhere => 'ブランチは別の場所で開かれています';

  @override
  String chatUiBranchOpenElsewhereChat(String branch) {
    return '「$branch」は別のワークツリーでチェックアウトされています。そのチャットを開いて続けてください。';
  }

  @override
  String chatUiBranchOpenElsewhereSidebar(String branch) {
    return '「$branch」は別のワークツリーでチェックアウトされています。サイドバーからそのチャットを開いて続けてください。';
  }

  @override
  String get chatUiOpenChat => 'チャットを開く';

  @override
  String get chatUiWorktreeChatGone =>
      'このワークツリーのチャットは利用できなくなりました。サイドバーから開いてください。';

  @override
  String get chatUiPhotoLibrary => '写真ライブラリ';

  @override
  String get chatUiTakePhoto => '写真を撮る';

  @override
  String get chatUiPlanMode => '計画モード';

  @override
  String get chatUiFastMode => '高速モード';

  @override
  String get chatUiImage => '画像';

  @override
  String get chatUiOpensThreadLocation => 'スレッドの場所を開きます';

  @override
  String get chatUiDesktopChat => 'パソコンのチャット';

  @override
  String get chatUiNewThread => '新しいスレッド';

  @override
  String get chatUiNewThreadHint => '下で担当を選んでください。どれもあなたの Mac のログインを使います。';

  @override
  String chatUiTryPrompt(String prompt) {
    return '試す: $prompt';
  }

  @override
  String get chatUiAgentDock => 'エージェント';

  @override
  String chatUiAgentChooseModel(String agent, String model) {
    return '$agent、$model。モデルを選択';
  }

  @override
  String get chatUiHandOffToDesktop => 'パソコンに引き継ぐ';

  @override
  String get chatUiHandOffToLocal => 'ローカルに引き継ぐ';

  @override
  String get chatUiHandOffToWorktree => 'ワークツリーに引き継ぐ';

  @override
  String get chatUiGoal => '目標';

  @override
  String get chatUiForkChat => 'このチャットをフォーク';

  @override
  String get chatUiForkIntoFolder => '別のフォルダにフォーク';

  @override
  String get chatUiForkIntoWorktree => '新しいワークツリーにフォーク';

  @override
  String get chatUiWorkspaceFiles => 'ワークスペースのファイル';

  @override
  String get chatUiTurnChanges => 'やり取りごとの変更と復元';

  @override
  String get chatUiRefreshFromDesktop => 'パソコンから更新';

  @override
  String get chatUiDesktopDisconnected => 'パソコンとの接続が切れました。メッセージは再送信されていません。';

  @override
  String get chatUiLinkedPositionUnavailable => 'リンク先の位置は、読み込まれた履歴の中にありません。';

  @override
  String get chatUiReviewResponseChanges => 'この応答による変更を確認';

  @override
  String get chatUiResponseUndone => '応答を取り消しました';

  @override
  String get chatUiUndoResponse => 'この応答を取り消す';

  @override
  String get chatUiApprovalRequired => '承認が必要です';

  @override
  String get chatUiApprovalSent => '回答を送信しました。パソコンを待っています。';

  @override
  String get chatUiDecline => '拒否';

  @override
  String get chatUiApproveOnce => '今回のみ承認';

  @override
  String get chatUiBranch => 'ブランチ';

  @override
  String get chatUiPreparingWorktree => 'ワークツリーを準備中…';

  @override
  String get chatUiNewWorktree => '新しいワークツリー';

  @override
  String chatUiGoalChip(String status, String elapsed) {
    return '目標 $status · $elapsed';
  }

  @override
  String get chatUiReturnToParent => '親チャットに戻る';

  @override
  String chatUiReturnTo(String title) {
    return '「$title」に戻る';
  }

  @override
  String get chatUiAskDjl => 'DJL に聞く';

  @override
  String get chatUiFollowUp => '続けて質問';

  @override
  String get workspaceRestoreFailed => 'パソコンで復元が確認されませんでした。再試行する前に更新してください。';

  @override
  String workspaceRestoredFiles(int count) {
    return '$count 件のファイルを復元しました。';
  }

  @override
  String get workspaceBackupSaved => 'パソコンにバックアップのチェックポイントを保存しました。';

  @override
  String get workspaceNoLocalFolders => 'このデバイスから利用できるローカルフォルダはありません。';

  @override
  String get workspaceUndoReviewChanged => '応答または接続が変わりました。この確認画面を開き直してください。';

  @override
  String get workspaceUndoPreviewFailed =>
      'パッチの内容をプレビューできませんでした。確認画面を更新してから再試行してください。';

  @override
  String get workspaceUndoRepositoryChanged =>
      '応答またはリポジトリが変わりました。この確認画面を開き直してください。';

  @override
  String get workspaceUndoResultUnknownChanged =>
      '接続または応答が変わりました。取り消しの結果は不明です。更新して確認してください。';

  @override
  String get workspaceUndoRefused =>
      'パソコンで応答が取り消されませんでした。現在の競合とステージ済みのファイルを確認してください。';

  @override
  String get workspaceUndoResultUnknown =>
      '取り消しの結果は不明です。もう一度試す前に、更新してパッチの内容を確認してください。';

  @override
  String get workspaceUndoSaveAfterSuccessFailed =>
      '取り消しは成功しましたが、ローカルの結果を保存または更新できませんでした。再接続してファイルを確認してください。';

  @override
  String get workspaceUndoSaveFailed =>
      '取り消しの結果を保存できませんでした。再接続して現在のファイルを確認してください。';

  @override
  String get workspaceUndoTitle => 'この応答を取り消す';

  @override
  String workspaceUndoWorkspace(String path) {
    return 'ワークスペース：$path';
  }

  @override
  String get workspaceUndoIntro =>
      'この応答による変更を確認してください。逆パッチを適用できる箇所では、その後の編集はそのまま残ります。確定すると、パソコンがもう一度競合をチェックします。';

  @override
  String get workspaceUndoOverlap =>
      'ほかの応答もこれらのファイルを変更しています。取り消すと、このチャットや別のチャットの変更と重なる可能性があるので、よく確認してください。';

  @override
  String get workspaceUndoUncertain =>
      '前回の取り消しの結果が不明です。もう一度試す前に、この確認画面を更新して現在のファイルを確認してください。';

  @override
  String get workspaceUndoStale => 'この確認画面は最新ではありません。閉じてから応答を開き直してください。';

  @override
  String get workspaceUndoDone => 'この応答は取り消されました。';

  @override
  String workspaceUndoStagedBlock(String files) {
    return 'ステージ済みのファイルがあるため取り消せません：$files';
  }

  @override
  String workspaceUndoConflict(String conflict) {
    return '競合：$conflict';
  }

  @override
  String get workspaceUndoCannotReverse => 'パソコンでこのパッチを安全に元に戻せません。';

  @override
  String get workspaceClose => '閉じる';

  @override
  String get workspaceRefreshReview => '確認画面を更新';

  @override
  String get workspaceUndoResponse => '応答を取り消す';

  @override
  String get workspaceConflictFallback => '競合';

  @override
  String get workspaceAlreadyUndone => 'この応答はすでに取り消されています。';

  @override
  String get workspaceStillRunning => 'この応答はまだ実行中です。';

  @override
  String get workspaceNoDesktopWorkspace => 'この応答にはパソコンのワークスペースがありません。';

  @override
  String get workspaceNoPatchCaptured => 'この応答の対応可能なパッチは記録されていません。';

  @override
  String get workspaceRestoreTitle => 'このやり取りの前の状態にワークスペースを復元しますか？';

  @override
  String get workspaceRestoreBody =>
      '現在のワークスペースのファイルが置き換えられ、追跡されていないファイルは削除されます。復元する前に、影響を受けるファイルを確認してください。パソコンは先にバックアップのチェックポイントを保存します。';

  @override
  String get workspaceNoAffectedFiles => '影響を受けるファイルはありません。';

  @override
  String get workspaceStagedFiles => 'ステージ済みのファイル';

  @override
  String get workspaceUntrackedFiles => '追跡されていないファイル';

  @override
  String get workspaceRestoreFiles => 'ファイルを復元';

  @override
  String get workspaceTurnChanges => 'このやり取りの変更';

  @override
  String get workspaceReloadTurnChanges => 'やり取りの変更を再読み込み';

  @override
  String get workspaceConversationTurn => 'チャットのやり取り';

  @override
  String workspaceTurnNumber(int number) {
    return '$number 回目のやり取り';
  }

  @override
  String get workspaceNoSavedChanges => 'このやり取りで保存された変更はありません。';

  @override
  String get workspaceNoCompletedTurns => '完了したやり取りはまだありません。';

  @override
  String get workspaceChooseTurn => 'やり取りを選ぶと、保存されたワークスペースの変更を確認できます。';

  @override
  String get workspaceStopBeforeRestore => 'ファイルを復元する前に、実行中のやり取りを停止してください。';

  @override
  String get workspacePreviewRestore => 'このやり取りの前への復元をプレビュー';

  @override
  String get workspaceFileFallbackTitle => 'ワークスペースのファイル';

  @override
  String get workspaceCopyFileContents => 'ファイルの内容をコピー';

  @override
  String get workspaceFileContentsCopied => 'ファイルの内容をコピーしました。';

  @override
  String get workspaceReloadFile => 'ファイルを再読み込み';

  @override
  String get workspaceFilePathOnMac => 'パソコン上のファイルのパス';

  @override
  String get workspaceSegmentText => 'テキスト';

  @override
  String get workspaceSegmentImage => '画像';

  @override
  String get workspaceOpen => '開く';

  @override
  String get workspaceSvgRenderFailed => 'この SVG を表示できませんでした。';

  @override
  String get workspaceImageRenderFailed => 'この画像形式はこのデバイスでは表示できません。';

  @override
  String get workspaceOpenFileToPreview => 'ワークスペースのファイルを開くとプレビューできます。';

  @override
  String get workspaceSavedToPhotos => '写真に保存しました。';

  @override
  String get workspaceImageTitle => '画像';

  @override
  String get workspaceOk => 'OK';

  @override
  String get workspaceLoadingFile => 'ファイルを読み込み中';

  @override
  String get workspaceUnableToLoadFile => 'ファイルを読み込めません。';

  @override
  String get workspaceRetry => '再試行';

  @override
  String get workspaceCloseFilePreview => 'ファイルのプレビューを閉じる';

  @override
  String get workspaceDone => '完了';

  @override
  String get workspaceFindInFile => 'ファイル内を検索';

  @override
  String workspaceLineCount(int count) {
    return '$count 行';
  }

  @override
  String workspaceByteCount(int count) {
    return '$count バイト';
  }

  @override
  String get workspaceCloseSvgPreview => 'SVG のプレビューを閉じる';

  @override
  String get workspaceReloadSvgPreview => 'SVG のプレビューを再読み込み';

  @override
  String get workspaceShare => '共有';

  @override
  String get workspaceSaveToPhotos => '写真に保存';

  @override
  String get workspaceUnableToDisplayImage => '画像を表示できません。';

  @override
  String get workspaceFileContents => 'ファイルの内容';

  @override
  String get workspaceSearching => '検索中…';

  @override
  String workspaceMatchPosition(int index, int total) {
    return '$index/$total';
  }

  @override
  String get workspacePreviousMatch => '前の一致';

  @override
  String get workspaceNextMatch => '次の一致';

  @override
  String get workspaceCloseFind => '検索を閉じる';

  @override
  String get workspaceAddLocalFolder => 'ローカルフォルダを追加';

  @override
  String get workspaceCreateFolderOnMac => 'パソコンにフォルダを作成';

  @override
  String get workspaceUse => '使用';

  @override
  String get workspaceParentFolder => '親フォルダ';

  @override
  String get workspaceSearchingFolders => 'フォルダを検索中…';

  @override
  String get workspaceLoading => '読み込み中';

  @override
  String get workspaceNoMatchingFolders => 'このフォルダ内に該当するフォルダはありません。';

  @override
  String get workspaceNoChildFolders => 'サブフォルダはありません。';

  @override
  String get workspaceSearchFolders => 'フォルダを検索';

  @override
  String get workspaceClearFolderSearch => 'フォルダの検索をクリア';

  @override
  String get workspaceLocations => '場所';

  @override
  String get workspaceCurrentFolder => '現在のフォルダ';

  @override
  String get workspaceLoadingFolders => 'フォルダを読み込み中…';

  @override
  String get workspaceNoFolderSelected => 'フォルダが選択されていません。';

  @override
  String get workspaceMatchingFolders => '該当するフォルダ';

  @override
  String get workspaceFolders => 'フォルダ';

  @override
  String get workspaceNewFolder => '新しいフォルダ';

  @override
  String get workspaceNewFolderBody => 'このフォルダをデバイス上に作成し、そこでチャットを始めます。';

  @override
  String get workspaceFolderName => 'フォルダ名';

  @override
  String get workspaceCreate => '作成';

  @override
  String get workspaceDesktopChangedPicker =>
      '接続先のパソコンが変わりました。プロジェクトの選択を開き直してください。';

  @override
  String get workspaceDesktopChanged => '接続先のパソコンが変わりました。このワークスペースを開き直してください。';

  @override
  String get workspaceChooseWorkspaceFirst => '先にパソコンのワークスペースを選んでください。';

  @override
  String get workspaceNoTextInPreview =>
      'ファイルのプレビューにテキストが含まれていませんでした。ワークスペースから再読み込みしてください。';

  @override
  String get workspaceNoImageInPreview =>
      '画像のプレビューに画像データが含まれていませんでした。ワークスペースから再読み込みしてください。';

  @override
  String get workspaceRestorePreviewOtherWorkspace =>
      'この復元のプレビューは別のワークスペースのものです。もう一度プレビューしてください。';

  @override
  String get cloudChatNewChat => '新しいチャット';

  @override
  String get cloudChatLostConnection => '接続が切れました。「再接続」をタップすると、この応答の続きを受け取れます。';

  @override
  String get cloudChatImageToEdit => '編集する画像';

  @override
  String get cloudChatNoContent => '応答の内容がありません。';

  @override
  String get cloudChatThinking => '考え中…';

  @override
  String get cloudChatResponseStopped => '応答を停止しました。';

  @override
  String get cloudChatResponseFailed => '応答に失敗しました。';

  @override
  String get cloudChatWaitingForUsageReset => '使用量のリセットを待っています。';

  @override
  String get cloudChatModelChoiceLoadFailed =>
      '保存したモデルの選択を読み込めませんでした。再試行してください。';

  @override
  String get cloudChatModelChoiceSaveFailed => 'モデルの選択を保存できませんでした。再試行してください。';

  @override
  String get cloudChatDraftSaveFailed =>
      '下書きを保存できませんでした。テキストはここに残したまま、再試行してください。';

  @override
  String get cloudChatDraftLoadFailed => '保存した下書きを読み込めませんでした。編集する前に再試行してください。';

  @override
  String get cloudChatInterruptedImage =>
      '中断された画像リクエストは安全に保存されています。再試行すると結果を確認できます。';

  @override
  String get cloudChatInterruptedMessage =>
      '中断されたメッセージは安全に保存されています。再試行すると結果を確認できます。';

  @override
  String get cloudChatModelCannotViewImages =>
      'この添付ファイルを送信する前に、画像を扱えるモデルを選んでください。';

  @override
  String get cloudChatImageGenerationUnavailable => 'このサービスでは画像生成が設定されていません。';

  @override
  String get cloudChatUseBankedResetTitle => '保存済みのリセットを使いますか？';

  @override
  String get cloudChatUseBankedResetBody =>
      '5 時間の上限と週間の上限が今すぐリセットされ、週の期間も今日から始まります。';

  @override
  String get cloudChatUseReset => 'リセットを使う';

  @override
  String get cloudChatLimitFreesSoon => 'まもなく上限が回復します。';

  @override
  String get cloudChatResetsNow => 'まもなくリセットされます。';

  @override
  String get cloudChatResetsTomorrow => '明日リセットされます。';

  @override
  String cloudChatResetsInDays(int days) {
    return '$days 日後にリセットされます。';
  }

  @override
  String cloudChatResetsOn(String date) {
    return '$dateにリセットされます。';
  }

  @override
  String get cloudChatResetsInAMoment => 'まもなくリセットされます。';

  @override
  String cloudChatResetsInMinutes(int minutes) {
    return '$minutes 分後にリセットされます。';
  }

  @override
  String cloudChatResetsInHours(int hours) {
    return '$hours 時間後にリセットされます。';
  }

  @override
  String get cloudChatUsageLimitReached => '使用量の上限に達しました';

  @override
  String get cloudChatRetryUsage => '使用状況を再読み込み';

  @override
  String cloudChatUseBankedReset(int count) {
    return '保存済みのリセットを使う（残り $count 回）';
  }

  @override
  String get cloudChatPickerFailed => '選択画面を開けませんでした。もう一度お試しください。';

  @override
  String get cloudChatModel => 'モデル';

  @override
  String get cloudChatShareLink => 'リンクを共有';

  @override
  String get cloudChatTaskPrompt => 'DJL に何をしてもらいますか？';

  @override
  String get cloudChatHowCanIHelp => '何をお手伝いしましょうか？';

  @override
  String get cloudChatTaskHint => 'タスクを開始して、できあがったら結果を見に戻ってきてください。';

  @override
  String cloudChatStepProgress(String step, String total) {
    return 'ステップ $step/$total';
  }

  @override
  String get cloudChatRetry => '再試行';

  @override
  String get cloudChatRetryDraft => '下書きを再読み込み';

  @override
  String get cloudChatRetryModelChoice => 'モデルの選択を再読み込み';

  @override
  String get cloudChatMessageHint => 'DJL にメッセージ';

  @override
  String get cloudChatAttachTooltip => 'ファイルまたは画像を添付';

  @override
  String get cloudChatCreateImage => '画像を作成';

  @override
  String get cloudChatChooseFile => 'ファイルを選択';

  @override
  String get cloudChatPhotoLibrary => '写真ライブラリ';

  @override
  String get cloudChatCamera => 'カメラ';

  @override
  String get cloudChatTaskMode => 'タスクモード';

  @override
  String get cloudChatTask => 'タスク';

  @override
  String get cloudChatStopDictation => '音声入力を停止';

  @override
  String get cloudChatStartDictation => '音声入力を開始';

  @override
  String get cloudChatStopResponse => '応答を停止';

  @override
  String get cloudChatSendMessage => 'メッセージを送信';

  @override
  String get cloudChatEditMessage => 'メッセージを編集';

  @override
  String get cloudChatSend => '送信';

  @override
  String get cloudChatDisableWordWrap => '折り返しをオフ';

  @override
  String get cloudChatEnableWordWrap => '折り返しをオン';

  @override
  String get cloudChatCopied => 'コピーしました';

  @override
  String get cloudChatCopyCode => 'コードをコピー';

  @override
  String get cloudChatCodeLabel => 'コード';

  @override
  String get cloudChatEdit => '編集';

  @override
  String get cloudChatPreviousBranch => '前のバージョン';

  @override
  String get cloudChatNextBranch => '次のバージョン';

  @override
  String get cloudChatCopyMessage => 'メッセージをコピー';

  @override
  String get cloudChatRegenerateReply => '返信を再生成';

  @override
  String get cloudChatStopReading => '読み上げを停止';

  @override
  String get cloudChatReadAloud => '読み上げ';

  @override
  String get cloudChatReportAnswer => 'この回答を報告';

  @override
  String cloudChatToolResult(String name, String status) {
    return '$name · $status';
  }

  @override
  String get cloudChatToolFailed => '失敗';

  @override
  String get cloudChatToolDone => '完了';

  @override
  String get cloudChatNeedsNewerVersion =>
      'このメッセージには、新しいバージョンでないと表示できない内容が含まれています。';

  @override
  String get cloudChatImageUnavailableRetry => '画像を表示できません · 再試行';

  @override
  String get cloudChatConversationImage => 'チャットの画像';

  @override
  String get cloudChatImageDisplayFailed => 'この画像を表示できませんでした。';

  @override
  String get cloudChatShareFailed => '共有を開けませんでした。もう一度お試しください。';

  @override
  String get cloudChatShareLinkCreated => '共有リンクを作成しました';

  @override
  String get cloudChatShareLinkBody =>
      'リンクを知っている人は誰でも、このチャットの現時点の内容を閲覧できます。この後に送信するメッセージは共有されません。';

  @override
  String get cloudChatCopyLink => 'リンクをコピー';

  @override
  String get cloudChatShare => '共有';

  @override
  String get conversationsPinned => 'ピン留め';

  @override
  String get conversationsPinnedEmpty => 'チャットを長押しするとピン留めできます。';

  @override
  String get conversationsRecentEmpty => 'チャットはここに表示されます。';

  @override
  String get conversationsCloudConversationHint => 'Cloud のチャット';

  @override
  String get conversationsChat => 'チャット';

  @override
  String get conversationsSearchChats => 'チャットを検索';

  @override
  String get conversationsRemote => 'リモート';

  @override
  String get conversationsRecentChats => '最近のチャット';

  @override
  String get conversationsLoadMore => 'さらに読み込む';

  @override
  String get conversationsSettings => '設定';

  @override
  String get conversationsArchivedChats => 'アーカイブ済みのチャット';

  @override
  String get conversationsRestore => '復元';

  @override
  String get conversationsNoArchivedChats => 'アーカイブ済みのチャットはありません';

  @override
  String get conversationsPin => 'ピン留め';

  @override
  String get conversationsUnpin => 'ピン留めを解除';

  @override
  String get conversationsRename => '名前を変更';

  @override
  String get conversationsArchive => 'アーカイブ';

  @override
  String get conversationsDelete => '削除';

  @override
  String get conversationsDeleteChatQuestion => 'このチャットを削除しますか？';

  @override
  String get plansCompleted => '完了';

  @override
  String get plansInProgress => '進行中';

  @override
  String get plansPending => '未着手';

  @override
  String get plansOpenActivePlan => '進行中の計画を開く';

  @override
  String get plansPlan => '計画';

  @override
  String plansStepOf(int current, int total) {
    return 'ステップ $current/$total';
  }

  @override
  String plansStepFraction(int current, int total) {
    return 'ステップ $current/$total';
  }

  @override
  String plansStatusValue(String status, String position) {
    return '$status、$position';
  }

  @override
  String get plansImage => '画像';

  @override
  String get plansActivePlan => '進行中の計画';

  @override
  String get plansDone => '完了';

  @override
  String get plansNoLongerAvailable => 'この計画は利用できなくなりました。';

  @override
  String get plansProposedPlan => '提案された計画';

  @override
  String get plansCollapsePlan => '計画を折りたたむ';

  @override
  String get plansExpandPlan => '計画を展開';

  @override
  String get plansCollapse => '折りたたむ';

  @override
  String get plansExpand => '展開';

  @override
  String get plansStarting => '開始中…';

  @override
  String get plansImplement => '実行する';

  @override
  String get plansNextStepQuestion => '次に Codex に何を作ってもらいますか？';

  @override
  String get plansNextStepHeader => '次のステップ';

  @override
  String get voiceAllowMicrophone =>
      '音声入力を使うには、デバイスの設定でマイクと音声認識へのアクセスを許可してください。';

  @override
  String get voiceDictationUnavailable =>
      'この言語またはデバイスでは、デバイス上の音声入力を利用できません。メッセージは引き続き入力できます。';

  @override
  String get voiceSpeechAccessRequired =>
      'デバイスの設定でマイクと音声認識へのアクセスを許可してください。お使いの言語でデバイス上の音声認識が利用できる必要があります。';

  @override
  String get voiceInputUnavailable => '音声入力を利用できません。メッセージは引き続き入力できます。';

  @override
  String get voiceStopFailed => '音声入力を停止できませんでした。';

  @override
  String get voicePlaybackUnavailable => 'このデバイスでは読み上げを利用できません。';

  @override
  String get voiceStopUnclean => '音声を正常に停止できませんでした。続ける前にこの画面を閉じてください。';

  @override
  String get goalsStatusActive => '進行中';

  @override
  String get goalsStatusPaused => '一時停止中';

  @override
  String get goalsStatusBlocked => '停滞中';

  @override
  String get goalsStatusUsageLimited => '使用量の上限';

  @override
  String get goalsStatusBudgetLimited => '予算の上限';

  @override
  String get goalsStatusComplete => '完了';

  @override
  String goalsTokenUsage(String used, String budget) {
    return '$used / $budget トークン';
  }

  @override
  String get goalsUnsupported =>
      'この実行環境では目標を利用できません。パソコンで Codex を更新し、目標を有効にしてください。';

  @override
  String get goalsEphemeral => '目標を使うには保存されたチャットが必要です。このチャットは一時的なものです。';

  @override
  String get goalsDesktopChanged => '接続先のパソコンが変わりました。この目標を開き直してください。';

  @override
  String get goalsOtherChatGoal => '実行環境から別のチャットの目標が返されました。';

  @override
  String get goalsBudgetInvalid => 'トークンの予算は正の整数で入力してください。';

  @override
  String get goalsUnexpectedResponse => '実行環境から予期しない目標の応答が返されました。';

  @override
  String get goalsReconnect => 'この目標を管理するには、パソコンに再接続してください。';

  @override
  String get goalsDescribeFirst => '先に目標を入力してください。';

  @override
  String get goalsReplaceTitle => '現在の目標を置き換えますか？';

  @override
  String get goalsReplaceBody =>
      'この目標はまだ完了していません。置き換えると新しい目標が始まり、使用量の集計もリセットされます。';

  @override
  String get goalsReplaceAction => '目標を置き換える';

  @override
  String get goalsClearTitle => 'この目標を消去しますか？';

  @override
  String get goalsClearBody => 'パソコンはこの目標への取り組みを止め、進捗の記録を消去します。';

  @override
  String get goalsClearAction => '目標を消去';

  @override
  String get goalsTitle => '目標';

  @override
  String get goalsReload => '目標を再読み込み';

  @override
  String get goalsShowingLastKnown => '前回取得した目標を表示しています。管理するには再接続してください。';

  @override
  String get goalsNewGoal => '新しい目標';

  @override
  String get goalsEditGoal => '目標を編集';

  @override
  String get goalsDescribeHint => '達成したい結果、その確認方法、壊してはいけない点を書いてください。';

  @override
  String get goalsObjective => '目標の内容';

  @override
  String get goalsBudgetLabel => 'トークンの予算（任意）';

  @override
  String get goalsBudgetHelper => '空欄にすると予算は設定されません。';

  @override
  String get goalsStart => '目標を開始';

  @override
  String get goalsSave => '目標を保存';

  @override
  String get goalsCancelEditing => '編集をキャンセル';

  @override
  String goalsTokensRemaining(String tokens) {
    return '残り $tokens トークン';
  }

  @override
  String get goalsActiveExplainer =>
      'チャットが待機中のあいだも、パソコンはこの目標に向けて作業を続けます。完了するか、一時停止するか、上限に達するまで続きます。';

  @override
  String get goalsPause => '目標を一時停止';

  @override
  String get goalsResume => '目標を再開';

  @override
  String get goalsEditObjective => '目標の内容を編集';

  @override
  String get groupsKindSpreadsheet => 'スプレッドシート';

  @override
  String get groupsKindText => 'テキスト';

  @override
  String get groupsKindArchive => '圧縮ファイル';

  @override
  String get groupsKindImage => '画像';

  @override
  String get groupsKindVideo => '動画';

  @override
  String get groupsKindAudio => '音声';

  @override
  String get groupsKindFile => 'ファイル';

  @override
  String get groupsMacUnreachable => 'パソコンに接続できませんでした。もう一度お試しください。';

  @override
  String get groupsCreateFailed => 'グループを作成できませんでした。もう一度お試しください。';

  @override
  String get groupsNewGroup => '新しいグループ';

  @override
  String get groupsChooseMembers => 'チャットに参加するメンバーを選んでください。';

  @override
  String get groupsNameOptional => '名前（任意）';

  @override
  String get groupsCreateGroup => 'グループを作成';

  @override
  String groupsCreateGroupWith(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'エージェント $count 人でグループを作成',
    );
    return '$_temp0';
  }

  @override
  String get groupsSignInOnMac => '使うにはパソコンでログインしてください';

  @override
  String get groupsUpdateMacTitle => 'パソコンの DJL をアップデートしてください';

  @override
  String get groupsUpdateMacBody =>
      'グループチャットを使うには、パソコンに最新の DJL が必要です。パソコンでアップデートしてから戻ってきてください。';

  @override
  String get groupsConnectMacTitle => 'パソコンに接続';

  @override
  String get groupsConnectMacBody => 'グループチャットはパソコンに保存されています。接続するとここに表示されます。';

  @override
  String get groupsLoadFailed => 'グループを読み込めませんでした';

  @override
  String get groupsEmptyTitle => 'エージェントをひとつのチャットに';

  @override
  String get groupsEmptyBody => '一度質問するだけで、Claude や Codex などが一緒に答えてくれます。';

  @override
  String groupsMemberWriting(String name) {
    return '$name が入力中';
  }

  @override
  String groupsAgentsWriting(int count) {
    return '$count 人のエージェントが入力中';
  }

  @override
  String get groupsPausedWaiting => '一時停止中、あなたの判断を待っています';

  @override
  String groupsAgentCount(int count) {
    return 'エージェント $count 人';
  }

  @override
  String get groupsMacDidNotKeepFile => 'パソコンにファイルが保存されませんでした。';

  @override
  String get groupsFileStillSending => 'このファイルはまだ送信中です。';

  @override
  String get groupsMacTimeout =>
      'パソコンから時間内に応答がありませんでした。パソコンで DJL が開いているか確認してください。';

  @override
  String get groupsMacNotConnected => '現在、パソコンに接続されていません。';

  @override
  String groupsRemoveAttachment(String name) {
    return '$name を削除';
  }

  @override
  String get groupsSendingFiles => 'ファイルを送信中';

  @override
  String groupsImageNamed(String name) {
    return '画像 $name';
  }

  @override
  String get groupsAttach => '添付';

  @override
  String get groupsPhotos => '写真';

  @override
  String get groupsFiles => 'ファイル';

  @override
  String groupsFileUnsupported(String name) {
    return '$name は送信できません。送信できるのは写真、PDF、Word、Excel、PowerPoint、テキスト、コードのファイルです。';
  }

  @override
  String groupsFileTooLarge(String name, String size) {
    return '$name は $size を超えています。';
  }

  @override
  String groupsTooManyFiles(int count) {
    return '1 つのメッセージに添付できるファイルは $count 件までです。';
  }

  @override
  String get groupsOpenFailed => '開けませんでした。もう一度お試しください。';

  @override
  String get groupsAskEveryoneTitle => '全員に聞きますか？';

  @override
  String groupsAskEveryoneBody(int count) {
    return '$count 人のエージェント全員がこのメッセージに返信します。';
  }

  @override
  String get groupsDontAskAgain => '今後は確認しない';

  @override
  String get groupsAskEveryone => '全員に聞く';

  @override
  String get groupsGroupGone => 'このグループはパソコン上にもうありません。';

  @override
  String groupsSayHelloPrompt(String everyone) {
    return '$everyone 一言であいさつしてください。';
  }

  @override
  String get groupsReconnectingToMac => 'パソコンに再接続中…';

  @override
  String groupsHeaderLabel(String name, int count) {
    return '$name、エージェント $count 人';
  }

  @override
  String get groupsMembers => 'メンバー';

  @override
  String get groupsYou => 'あなた';

  @override
  String get groupsCouldNotReply => '返信できませんでした';

  @override
  String get groupsNothingToAdd => '付け加えることはありません';

  @override
  String get groupsImageOnMac => 'パソコン上の画像';

  @override
  String get groupsRemovedAgent => '削除されたエージェント';

  @override
  String get groupsWaitingTurn => '順番待ち';

  @override
  String get groupsWriting => '入力中';

  @override
  String get groupsAttachTooltip => 'ファイルまたは写真を添付';

  @override
  String get groupsMentionAgent => 'エージェントをメンション';

  @override
  String get groupsMessageHint => 'メッセージ';

  @override
  String get groupsStopAgents => 'エージェントを停止';

  @override
  String get groupsEveryone => '全員';

  @override
  String get groupsPausedTitle => 'エージェントが一時停止しました';

  @override
  String get groupsPausedBody => 'しばらく話し合いを続けていて、まだ話したいことがあるようです。';

  @override
  String get groupsEndItHere => 'ここで終わる';

  @override
  String get groupsLetThemContinue => '続けさせる';

  @override
  String get groupsOfflineHint => 'パソコンに接続すると、メッセージがここに表示されます。';

  @override
  String get groupsLoadingMessages => 'メッセージを読み込み中';

  @override
  String get groupsEveryoneIsHere => '全員そろいました';

  @override
  String get groupsEmptyChatHint => '@ を入力すると、誰が答えるかを選べます。最初のメッセージは全員に届きます。';

  @override
  String get groupsAskEveryoneToSayHello => '全員にあいさつしてもらう';

  @override
  String get groupsManageOnMac => 'エージェントの追加や削除は、パソコンの DJL で行ってください。';

  @override
  String get groupsReady => '準備完了';

  @override
  String get groupsStop => '停止';

  @override
  String get guardianLiveReason => '再試行の承認は、ライブセッション中のみ行えます。';

  @override
  String get guardianExpiredReason =>
      'この再試行は利用できなくなりました。Codex がもう一度操作をリクエストするのを待ってください。';

  @override
  String get guardianDesktopReason => 'この再試行は Codex Desktop で承認してください。';

  @override
  String get guardianUnsafeReason => 'この操作はここでは安全に再試行できません。Codex で承認してください。';

  @override
  String get guardianSubmittedReason =>
      '再試行の承認を送信しました。もう一度試す前に Codex を確認してください。';

  @override
  String get guardianUncertainReason =>
      '再試行の承認が Codex に届いていない可能性があります。もう一度試す前に Codex を確認してください。';

  @override
  String get guardianRequestedAction => 'リクエストされた操作';

  @override
  String get guardianRunCommand => 'コマンドを実行';

  @override
  String get guardianApplyFileChanges => 'ファイルの変更を適用';

  @override
  String guardianEditFile(String file) {
    return '$file を編集';
  }

  @override
  String guardianEditFiles(int count, String files) {
    return '$count 件のファイルを編集：$files';
  }

  @override
  String get guardianAccessNetwork => 'ネットワークにアクセス';

  @override
  String guardianAccessHost(String host) {
    return '$host にアクセス';
  }

  @override
  String get guardianRequestPermissions => '追加の権限をリクエスト';

  @override
  String get guardianRequestNetwork => 'ネットワークへのアクセスをリクエスト';

  @override
  String get guardianRequestFileAccess => 'ファイルへのアクセスをリクエスト';

  @override
  String get guardianRequestNetworkAndFileAccess => 'ネットワークとファイルへのアクセスをリクエスト';

  @override
  String get guardianReviewing => '審査中';

  @override
  String get guardianApproved => '承認済み';

  @override
  String get guardianDenied => '拒否済み';

  @override
  String get guardianTimedOut => 'タイムアウト';

  @override
  String get guardianStopped => '停止済み';

  @override
  String guardianUpdatedStatus(String status) {
    return '更新済み（$status）';
  }

  @override
  String get guardianDetailsUnavailable => '審査の詳細を取得できません。';

  @override
  String guardianAutoReviewTitle(String status) {
    return '自動審査 · $status';
  }

  @override
  String get guardianRiskLow => '低リスク';

  @override
  String get guardianRiskMedium => '中リスク';

  @override
  String get guardianRiskHigh => '高リスク';

  @override
  String guardianRiskOther(String level) {
    return 'リスク：$level';
  }

  @override
  String guardianAuthorization(String value) {
    return '承認：$value';
  }

  @override
  String get guardianApprovalRecorded => '承認を記録しました。再試行時にもう一度審査されます';

  @override
  String get guardianSubmittingApproval => '再試行の承認を送信中…';

  @override
  String get guardianApproveOneRetry => '再試行を 1 回承認';

  @override
  String get subagentsSubagent => 'サブエージェント';

  @override
  String get subagentsSpawnAgent => 'エージェントを起動';

  @override
  String get subagentsWaitForAgents => 'エージェントを待機';

  @override
  String get subagentsUpdateAgent => 'エージェントを更新';

  @override
  String get subagentsResumeAgent => 'エージェントを再開';

  @override
  String get subagentsCloseAgent => 'エージェントを終了';

  @override
  String get subagentsActivity => 'サブエージェントのアクティビティ';

  @override
  String get subagentsMetadataUnavailable => 'サブエージェントの情報を取得できません';

  @override
  String get activityCommand => 'コマンド';

  @override
  String get activityFileChanges => 'ファイルの変更';

  @override
  String activityFilesChanged(int count) {
    return '$count 件のファイルを変更';
  }

  @override
  String get activityToolActivity => 'ツールのアクティビティ';

  @override
  String get activityReadFile => 'ファイルを読み込み';

  @override
  String activityReadValue(String value) {
    return '$value を読み込み';
  }

  @override
  String get activitySearchFiles => 'ファイルを検索';

  @override
  String activitySearchValue(String value) {
    return '$value を検索';
  }

  @override
  String get activityListFiles => 'ファイルを一覧表示';

  @override
  String activityListFilesValue(String value) {
    return 'ファイルを一覧表示 $value';
  }

  @override
  String get statusTaskStatus => 'タスクの状態';

  @override
  String get statusAllowed => 'このデバイスではタスクの状態の表示が許可されています。';

  @override
  String get statusDenied =>
      'デバイスの設定で、ローカルのタスク状態の表示を許可してください。許可しなくてもチャットは使えます。';

  @override
  String get statusUnsupported => 'このデバイスではタスクの状態を利用できません。';

  @override
  String get statusChecking => 'デバイスの権限を確認中…';

  @override
  String get statusEnable => 'オンにする';

  @override
  String get statusRefresh => 'タスクの状態を更新';

  @override
  String get statusSystemSettings => '設定を開く';

  @override
  String pairingStateLabel(String state) {
    String _temp0 = intl.Intl.selectLogic(state, {
      'disconnected': '未接続',
      'resolving': '検索中',
      'connecting': '接続中',
      'connected': '接続済み',
      'offline': 'パソコンがオフライン',
      'suspended': '一時停止中',
      'other': '$state',
    });
    return '$_temp0';
  }

  @override
  String get settingsLanguage => '言語';

  @override
  String get settingsLanguageSystem => 'システムのデフォルト';

  @override
  String get workspaceUndoNoExactPatch => '完全なパッチが記録されていないため、取り消せません。';

  @override
  String get workspaceUndoRenames => '名前の変更はここでは取り消せません。';

  @override
  String get workspaceUndoBinary => 'バイナリ、名前の変更、権限、シンボリックリンクの変更はここでは取り消せません。';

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
  String get usageWindowFiveHours => '5時間';

  @override
  String get usageWindowCurrent => '現在';

  @override
  String usageResetsInDaysHours(int days, int hours) {
    return '$days日$hours時間後にリセット';
  }

  @override
  String usageResetsInHoursMinutes(int hours, int minutes) {
    return '$hours時間$minutes分後にリセット';
  }

  @override
  String usageResetsInMinutes(int minutes) {
    return '$minutes分後にリセット';
  }

  @override
  String get usageResetsSoon => 'まもなくリセット';

  @override
  String get usageMainAccount => 'メインアカウント';

  @override
  String get usageInUse => '使用中';

  @override
  String get usageStatusSignedIn => 'ログイン済み';

  @override
  String get usageStatusNotSignedIn => '未ログイン';

  @override
  String get usageStatusUnsupported => '非対応';

  @override
  String get usageStatusUnavailable => '利用不可';

  @override
  String get usageNoLimitData => '上限データなし';

  @override
  String usageSource(String source) {
    return '使用量の取得元：$source';
  }

  @override
  String usageCredits(String credits) {
    return '利用可能なクレジット $credits';
  }

  @override
  String get usageAccountsFooter => 'パソコンでログインしているすべての AI サブスクリプション。';

  @override
  String get usageMakeActive => '使用中にする';

  @override
  String get usageSignInOnComputer => 'パソコンでログイン';

  @override
  String get usageFinishSignIn => 'パソコンでログインを完了してください。';

  @override
  String get usageOpenOnComputerFailed =>
      'パソコンで DJL を開けませんでした。パソコンで DJL を開いてログインしてください。';

  @override
  String get usageMakeActiveFailed => 'アカウントを切り替えられませんでした。もう一度お試しください。';

  @override
  String get usageLineCredits => 'クレジット';

  @override
  String get usageLineOnDemand => '従量課金';

  @override
  String get usageLineExtraUsage => '追加使用量';

  @override
  String usageLineHours(String count) {
    return '$count 時間';
  }

  @override
  String usageLineDays(String count) {
    return '$count 日';
  }

  @override
  String usageLineRemaining(String amount) {
    return '残り $amount';
  }

  @override
  String usageLineOfRemaining(String amount, String total) {
    return '残り $amount（全 $total）';
  }

  @override
  String usageLineTokens(String count) {
    return '$count トークン';
  }

  @override
  String usageLineSessions(String count) {
    return '最近のセッション $count 件';
  }

  @override
  String get usageLineOneSession => '最近のセッション 1 件';

  @override
  String get desktopFeatureNeedsUpdate => 'この機能を使うにはパソコンの DJL を更新してください';

  @override
  String composerPopupGroupSuggested(String provider) {
    return '$provider 向け';
  }

  @override
  String get composerPopupGroupBuiltIn => '組み込み';

  @override
  String get composerPopupGroupClaude => 'Claude';

  @override
  String get composerPopupGroupCodex => 'Codex';

  @override
  String get composerPopupGroupShared => '共有';

  @override
  String get composerPopupGroupOtherSkills => 'その他のスキル';

  @override
  String get composerPopupGroupAgents => 'エージェント';

  @override
  String get composerPopupGroupPlugins => 'プラグイン';

  @override
  String get composerPopupGroupMcp => 'MCP';

  @override
  String get composerPopupGroupServers => 'サーバー';

  @override
  String get composerPopupGroupSubagents => 'サブエージェント';

  @override
  String get composerPopupGroupFiles => 'ファイル';

  @override
  String get composerPopupGroupCommands => 'コマンド';

  @override
  String get composerPopupGroupModels => 'モデル';

  @override
  String get composerPopupSourcePlugin => 'プラグイン';

  @override
  String get composerPopupSourceProject => 'プロジェクト';

  @override
  String get composerPopupSourcePersonal => '個人';

  @override
  String get composerPopupSourceSubagent => 'サブエージェントに委任';

  @override
  String get composerPopupTierApproveEach => '毎回承認';

  @override
  String get composerPopupTierFull => 'フル';

  @override
  String get composerPopupTierReadOnly => '読み取り専用';

  @override
  String composerPopupMcpServerOf(String plugin) {
    return '$plugin MCP サーバー';
  }

  @override
  String get composerPopupCommandClear => '新しいチャットを始める';

  @override
  String get composerPopupCommandModel => 'このチャットのモデルを切り替える';

  @override
  String get composerPopupCommandPlan => 'このチャットをプランモードにする';

  @override
  String get composerPopupCommandDefault => '通常のチャットモードに戻す';

  @override
  String get composerPopupCommandFast => '高速モードのオン・オフ';

  @override
  String get composerPopupCommandFork => '新しいチャットで続ける';

  @override
  String get composerPopupLoading => '読み込み中…';

  @override
  String get composerPopupEmpty => '一致する項目がありません';

  @override
  String get composerPopupError => 'パソコンから読み込めませんでした。タップして再試行。';

  @override
  String get composerPopupSearchFiles => '入力してファイルを検索';

  @override
  String get multipostMenuItem => 'SNS に投稿';

  @override
  String get multipostTextHint => '何を投稿しますか？';

  @override
  String get multipostAddVideo => '動画を選ぶ';

  @override
  String get multipostAccountsFrom => 'アカウントの取得元';

  @override
  String multipostScheduledFor(String time) {
    return '$time に投稿されます。その時刻はパソコンの DJL を開いたままにしてください。';
  }

  @override
  String get multipostScheduleInPast => 'これからの時刻を選んでください。';

  @override
  String multipostUploading(int percent) {
    return 'アップロード中 $percent%';
  }

  @override
  String get multipostCancelUpload => 'アップロードをキャンセル';

  @override
  String get multipostConnectOnComputer => 'パソコンでアカウントを接続';

  @override
  String get multipostConnectOnComputerBody =>
      'パソコンの DJL で SNS アカウントにログインすると、ここに表示されます。';

  @override
  String get multipostOpenAccounts => 'パソコンで開く';

  @override
  String get multipostFinishOnComputer => 'パソコンで完了してください';

  @override
  String get multipostOffline => 'パソコンがオフラインです。投稿にはパソコンが必要です。';

  @override
  String get multipostDesktopClosed => '投稿するにはパソコンで DJL を開いてください。';

  @override
  String get multipostTooLarge => 'このファイルは 100 MB を超えています。小さいものを選んでください。';

  @override
  String get multipostUnsupportedFile => '写真か動画を選んでください。';

  @override
  String get multipostHeicUnsupported =>
      'この写真形式はこのスマホから投稿できません。JPEG か PNG を選んでください。';

  @override
  String multipostQueued(String name) {
    return '$name への投稿を待っています…';
  }

  @override
  String get multipostCheckAgain => 'もう一度確認';

  @override
  String get multipostWhyPermission => 'この投稿はもう承認されていません。「再試行」を押してください。';

  @override
  String get multipostAutopilot => 'オートパイロット';

  @override
  String multipostAutopilotTitle(String name) {
    return '$name のオートパイロットをオンにしますか？';
  }

  @override
  String get multipostAutopilotBody => 'エージェントが毎回確認せずにこのアカウントへ投稿できます。';

  @override
  String multipostAutopilotDaily(int count) {
    return '1 日あたり最大 $count 件';
  }

  @override
  String get multipostAutopilotExpiry => '30 日後に自動でオフになります';

  @override
  String get multipostAutopilotOnBadge => 'オートパイロット オン';

  @override
  String get multipostCardTitle => '投稿の準備ができました';

  @override
  String get multipostCardPost => '投稿';

  @override
  String get multipostCardWaiting => '「投稿」を押すまで何も送信されません。';

  @override
  String get multipostCardReviewOnComputer =>
      'この投稿にはスマホで表示できない内容があります。パソコンで確認して投稿してください。';

  @override
  String get multipostDraftChanged => 'この投稿はパソコンで変更されました。最新版を表示しています。';

  @override
  String get multipostDontPost => '投稿しない';

  @override
  String get multipostTryAgain => '再試行';

  @override
  String get multipostNow => '今すぐ';

  @override
  String get multipostTitle => 'SNS に投稿';

  @override
  String get multipostAddMedia => '写真や動画を追加';

  @override
  String get multipostPostTo => '投稿先';

  @override
  String get multipostResults => '投稿結果';

  @override
  String get multipostPostNow => '今すぐ投稿';

  @override
  String get multipostSchedule => '公開を予約';

  @override
  String multipostWarnTooLong(String name, int count) {
    return '$name の文字数上限を $count 文字超えています。短くしないと $name で切れる場合があります。';
  }

  @override
  String multipostWarnTooManyTags(String name, int count) {
    return '$name のハッシュタグは $count 個までです。投稿が拒否されないよう、いくつか減らしてください。';
  }

  @override
  String multipostSkippedNeedsVideo(String name) {
    return '$name はスキップされました：動画が必要です。';
  }

  @override
  String multipostSkippedNeedsMedia(String name) {
    return '$name はスキップされました：写真か動画が必要です。';
  }

  @override
  String multipostSkippedUnsupported(String name) {
    return '$name はスキップされました：記事またはポッドキャスト専用です。詳細エディターを使ってください。';
  }

  @override
  String multipostPosting(String name) {
    return '$name に投稿しています…';
  }

  @override
  String multipostPosted(String name) {
    return '$name に投稿されました。';
  }

  @override
  String multipostScheduledLine(String name, String time) {
    return '$name への投稿を予約しました：$time。その時刻は DJL を開いたままにしてください。';
  }

  @override
  String multipostNeedsYou(String name) {
    return '$name の投稿は確認が必要です。';
  }

  @override
  String multipostFailed(String name) {
    return '$name に投稿できませんでした。';
  }

  @override
  String multipostUndo(String name, int count) {
    return '$count 秒後に $name へ投稿します…';
  }

  @override
  String multipostRetrying(String name, int count) {
    return '接続が切れました。$count 秒後に $name へもう一度投稿します…';
  }

  @override
  String get multipostViewIt => '投稿を見る';

  @override
  String get multipostWhyLimit =>
      'このアカウントは今日のオートパイロット上限に達しました。「アカウント」で上限を上げるか、明日もう一度お試しください。';

  @override
  String get multipostWhyAccount => 'このアカウントはもう一度ログインが必要です。';

  @override
  String get multipostWhyConnection =>
      '投稿中に DJL の接続が切れました。インターネットを確認して、もう一度お試しください。';

  @override
  String get multipostWhyClosed =>
      '投稿が終わる前に投稿ウィンドウが閉じました。ウィンドウを開いたまま、もう一度お試しください。';

  @override
  String get multipostWhyMedia => '写真または動画を追加できませんでした。もう一度試すか、別のファイルをお使いください。';

  @override
  String get multipostWhyUnknown => '投稿中に問題が発生しました。もう一度お試しください。';

  @override
  String get multipostAutopilotTurnOn => 'オートパイロットをオンにする';

  @override
  String get botsTab => 'バディ';

  @override
  String get botsPinned => 'ピン留め';

  @override
  String get botsYourTeam => 'あなたのチーム';

  @override
  String get botsHidden => '非表示のバディ';

  @override
  String get botsWorking => '作業中…';

  @override
  String get botsNeedsAnswer => '回答が必要です';

  @override
  String get botsFailed => '問題が発生しました';

  @override
  String get botsDone => '完了';

  @override
  String get botsEmptyTitle => 'まだバディがありません';

  @override
  String get botsEmptyBody => 'バディはパソコンで作成します。';

  @override
  String get botsConnectBody => 'バディはパソコンに保存されています。接続するとここに表示されます。';

  @override
  String get botsLoadFailed => 'バディを読み込めませんでした';

  @override
  String get botsChat => 'チャット';

  @override
  String botsHiddenCount(int count) {
    return '非表示のバディ · $count';
  }

  @override
  String botsOpenSettings(String name) {
    return '$name の設定';
  }

  @override
  String get botsPin => 'ピン留め';

  @override
  String get botsUnpin => 'ピン留めを外す';

  @override
  String get botsHide => '非表示';

  @override
  String get botsShow => 'リストに表示';

  @override
  String get botsProfile => 'プロフィール';

  @override
  String get botsName => '名前';

  @override
  String get botsNamePlaceholder => '名前をつけてください';

  @override
  String get botsWhatItDoes => 'できること';

  @override
  String get botsWhatItDoesPlaceholder => '1 行で。例:「事実を調べて確認します」';

  @override
  String get botsLook => '見た目';

  @override
  String get botsEmoji => '絵文字';

  @override
  String get botsColor => '色';

  @override
  String botsMascot(String name) {
    return '$nameのマスコット';
  }

  @override
  String get botsPersonality => '性格';

  @override
  String botsPersonalityHint(String name) {
    return '$name がどんな存在で、どう話し、何を決してしてはいけないか。';
  }

  @override
  String get botsPersonalityEmpty => '性格はまだありません。開いて書きましょう。';

  @override
  String get botsMemory => 'メモリー';

  @override
  String botsMemoryHint(String name) {
    return '$name があなたについて覚えたこと。自分で追記していきます。';
  }

  @override
  String get botsMemoryEmpty => 'まだ何も覚えていません。';

  @override
  String get botsTidy => '毎晩メモリーを整理';

  @override
  String botsTidyHint(String name) {
    return '3:00 に $name が重複をまとめ、古い行を削除します。新しい事実は追加しません。';
  }

  @override
  String get botsAi => 'AI モデル';

  @override
  String get botsNoModel => '未設定';

  @override
  String get botsBehavior => '動作';

  @override
  String get botsAskBeforeActing => '実行前に確認する';

  @override
  String botsAskBeforeActingHint(String name) {
    return '$name はファイルの変更やコマンドの実行前に確認します。新しいチャットとそのルーティンに適用されます。';
  }

  @override
  String get botsComputerUse => 'コンピューター操作';

  @override
  String botsComputerUseHint(String name) {
    return '$name が画面を見て、このコンピューターのアプリやウェブサイトを使えるようにします。';
  }

  @override
  String get botsVoice => '音声';

  @override
  String get botsReadAloud => '返信を読み上げる';

  @override
  String botsReadAloudHint(String name) {
    return '$name の返信をコンピューターが読み上げます。';
  }

  @override
  String get botsSpeed => '速度';

  @override
  String get botsRoutines => 'ルーティン';

  @override
  String botsRoutinesEmpty(String name) {
    return '$name にはまだルーティンがありません。追加すると決まった時間に動きます。';
  }

  @override
  String get botsRoutineNew => '新しいルーティン';

  @override
  String get botsRoutineScheduled => '予定あり';

  @override
  String get botsRoutinePaused => '一時停止中';

  @override
  String get botsRoutineRunNow => '今すぐ実行';

  @override
  String get botsRoutineStarted => '開始しました';

  @override
  String get botsRoutineDelete => '削除';

  @override
  String get botsRoutineDeleteTitle => 'このルーティンを削除しますか?';

  @override
  String botsRoutineDeleteBody(String name) {
    return '実行は止まります。$name がすでに投稿した内容はチャットに残ります。';
  }

  @override
  String botsRoutineToggle(String name) {
    return '$name を予定どおり実行';
  }

  @override
  String botsRoutineMore(String name) {
    return '$name のその他';
  }

  @override
  String botsScheduleDaily(String time) {
    return '毎日 $time';
  }

  @override
  String botsScheduleWeekdays(String time) {
    return '平日 $time';
  }

  @override
  String botsScheduleWeekly(String day, String time) {
    return '$day $time';
  }

  @override
  String botsScheduleEvery(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count 時間ごと',
    );
    return '$_temp0';
  }

  @override
  String botsScheduleOnce(String date, String time) {
    return '$date $time';
  }

  @override
  String botsRoutineWhat(String name) {
    return '$name に何をさせますか?';
  }

  @override
  String get botsRoutinePlaceholder => '競合他社のニュースを確認して、変わった点をまとめて';

  @override
  String botsRoutineHint(String name) {
    return '$name が予定どおり自分で実行し、結果をチャットに投稿します。';
  }

  @override
  String get botsRoutineSchedule => 'スケジュール';

  @override
  String get botsRoutineFrequency => '頻度';

  @override
  String get botsRoutineOnce => '1回だけ';

  @override
  String get botsRoutineDaily => '毎日';

  @override
  String get botsRoutineWeekdays => '平日';

  @override
  String get botsRoutineWeekly => '毎週';

  @override
  String get botsRoutineEveryFew => '数時間ごと';

  @override
  String get botsRoutineTime => '時刻';

  @override
  String get botsRoutineDate => '日付';

  @override
  String get botsRoutineDay => '曜日';

  @override
  String get botsRoutineHours => '実行の間隔(時間)';

  @override
  String get botsRoutineFewerHours => '間隔を短く';

  @override
  String get botsRoutineMoreHours => '間隔を長く';

  @override
  String get botsRoutineClock => '時刻はコンピューターの時計に合わせます。';

  @override
  String get botsRoutineCreate => '作成';

  @override
  String get botsRoutineCreateAnyway => 'このまま作成';

  @override
  String get botsFullAccessTitle => 'フルアクセス';

  @override
  String botsFullAccessBody(String name) {
    return '$name は確認せずに実行するため、スケジュール実行は各手順の承認なしで変更できます。';
  }

  @override
  String get botsSaved => '保存しました';

  @override
  String get botsSave => '保存';

  @override
  String get botsMenuNewChatWith => '新しいチャットの相手…';

  @override
  String get botsMenuShowHidden => '非表示のバディを表示';

  @override
  String get botsMenuHideHidden => '非表示のバディをたたむ';

  @override
  String get botsPickTitle => 'チャットを始める相手';

  @override
  String get botsClose => '閉じる';

  @override
  String get botsTurnOn => 'オンにする';

  @override
  String get botsMemoryChangedTitle => '開いた後にメモリーが変更されました。';

  @override
  String botsMemoryChangedBody(String name) {
    return '編集中に $name がメモリーに書き込みました。あなたの版を保存すると、その内容は置き換えられます。';
  }

  @override
  String get botsMemoryOverwrite => '上書き';

  @override
  String get botsMemoryKeepTheirs => '相手の版を残す';

  @override
  String get botsMemorySaveFailed => 'メモリーを保存できませんでした。もう一度お試しください。';

  @override
  String get botsRoutineIdeas => 'アイデア';

  @override
  String get botsRoutineIdeaSeoCheck => '週次 SEO チェック';

  @override
  String get botsRoutineIdeaSeoCheckPrompt =>
      'サイトの SEO を確認して（URL はあなたの記憶にあります。なければ一度だけ聞いて覚えて）：ページタイトル、説明文、見出し、リンク切れ、表示の遅いページ。最後に効果の大きい修正を 3 つ、順番に挙げて。Semrush が接続されていれば、主なキーワードの順位も添えて。';

  @override
  String get botsRoutineIdeaSalesDigest => '毎日の売上まとめ';

  @override
  String get botsRoutineIdeaSalesDigestPrompt =>
      '接続済みの決済サービス（Stripe、Square、PayPal）から昨日の売上と入金をまとめて。返金、失敗した決済、いつもと違う点を挙げ、先週の同じ曜日と比べて。どれも接続されていなければ、どれを接続すればよいか教えて。失敗した決済は挙げるだけで、再試行はしないで。';

  @override
  String get botsRoutineIdeaFollowUps => 'フォローアップ';

  @override
  String get botsRoutineIdeaFollowUpsPrompt =>
      '今日連絡すべき見込み客と顧客を挙げ、それぞれに短いメッセージの下書きを書いて。何も送信しないで。';

  @override
  String get botsRoutineIdeaWeeklyPosts => '今週の投稿アイデア';

  @override
  String get botsRoutineIdeaWeeklyPostsPrompt =>
      '今週の SNS 投稿を計画して：アイデア 3 つ、それぞれに書き出し、本文、投稿に最適な曜日を添えて。';

  @override
  String get botsRoutineIdeaCompetitors => '競合ウォッチ';

  @override
  String get botsRoutineIdeaCompetitorsPrompt =>
      '今週、競合のサイト、価格、発表に変化がないか確認し、対応すべきことを教えて。競合はあなたの記憶にあります。なければ一度だけ聞いて覚えて。';

  @override
  String get botsRoutineIdeaReplaceTitle => '入力した内容を置き換えますか？';

  @override
  String get botsRoutineIdeaReplaceBody => 'アイデアの内容が、入力した内容の代わりになります。';

  @override
  String get botsRoutineIdeaReplace => '置き換える';

  @override
  String get botsRoutineResultTitle => '最新の結果';

  @override
  String get botsRoutineResultAttention => '要確認';

  @override
  String get botsRoutineResultAlert => '警告';

  @override
  String botsRoutineResultUp(String label, String value, String percent) {
    return '$label $value、前回から $percent 増加';
  }

  @override
  String botsRoutineResultDown(String label, String value, String percent) {
    return '$label $value、前回から $percent 減少';
  }

  @override
  String botsRoutineResultSame(String label, String value) {
    return '$label $value、前回から変化なし';
  }

  @override
  String botsRoutineResultUpNoPercent(String label, String value) {
    return '$label $value、前回から増加';
  }

  @override
  String botsRoutineResultDownNoPercent(String label, String value) {
    return '$label $value、前回から減少';
  }

  @override
  String get botDraftsTitle => 'バディの下書き';

  @override
  String get botDraftApprove => '承認';

  @override
  String get botDraftEdit => '編集';

  @override
  String get botDraftSkip => 'スキップ';

  @override
  String botDraftTo(String recipient) {
    return '宛先: $recipient';
  }

  @override
  String get botDraftKindEmail => 'メール';

  @override
  String get botDraftKindPost => '投稿';

  @override
  String get botDraftKindMessage => 'メッセージ';

  @override
  String get botDraftKindInvoice => '請求書';

  @override
  String get botDraftKindOther => 'その他';

  @override
  String get botDraftUnknownBot => 'バディ';

  @override
  String get botDraftEditTitle => '承認する前に編集';

  @override
  String get botDraftEditHint => 'バディはこのテキストをそのまま送信します。';

  @override
  String get botDraftApproved => '承認しました。バディが今から送信します。';

  @override
  String get botDraftSkipped => 'スキップしました。バディは送信しません。';

  @override
  String get botsBusinessProfile => 'ビジネスプロフィール';

  @override
  String get botsBusinessIntro =>
      'すべてのバディが作業前にこれを読むので、サイトやお客様について何度も聞かれることはありません。';

  @override
  String get botsBusinessSite => 'ウェブサイト';

  @override
  String get botsBusinessWhat => '事業内容';

  @override
  String get botsBusinessProducts => '商品と価格';

  @override
  String get botsBusinessCustomers => 'お客様';

  @override
  String get botsBusinessCompetitors => '競合';

  @override
  String get botsBusinessTone => '文章のトーン';

  @override
  String get botsBusinessNotes => 'その他';

  @override
  String get botsBusinessSaved => '保存しました。各バディは次のメッセージから使います。';

  @override
  String get botsBusinessSaveFailed => 'ビジネスプロフィールを保存できませんでした';

  @override
  String get botsBusinessLoadFailed => 'ビジネスプロフィールを読み込めませんでした';

  @override
  String desktopBotHandoffFrom(String name) {
    return '$name から';
  }

  @override
  String get botsNewBot => '新しいバディ';

  @override
  String get botsNewBotPick => '出発点を選ぶ';

  @override
  String get botsNewBotReview => '自分好みに整える';

  @override
  String get botsNewBotCreate => 'バディを作成';

  @override
  String get botsNewBotPlugins => '相性のよいプラグイン';

  @override
  String get botsNewBotConnected => '接続済み';

  @override
  String get botsNewBotRoutines => 'これらのルーティンを設定';

  @override
  String get botsNewBotRoutinesHint =>
      'スケジュールどおりに実行され、バディのチャットに結果を投稿します。あとで変更や一時停止ができます。';

  @override
  String get botsNewBotBack => '戻る';

  @override
  String get botsNewBotConnect => 'パソコンで接続';

  @override
  String get botsNewBotConnectOpened => 'パソコンで開きました。そちらで接続してください。';

  @override
  String get botsNewBotConnectNoDesktop => '接続するにはパソコンで DJL を開いてください。';

  @override
  String botsNewBotCreated(String name) {
    return '$name の準備ができました。';
  }

  @override
  String get botsEmptyBodyNew => 'テンプレートを選んで最初のバディを作りましょう。';

  @override
  String botsNewBotRoutinesFailed(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'ルーティン $count 件を設定できませんでした。バディのルーティンから追加してください。',
      one: 'ルーティン $count 件を設定できませんでした。バディのルーティンから追加してください。',
    );
    return '$_temp0';
  }

  @override
  String get botsTemplateAssistantName => 'アシスタント';

  @override
  String get botsTemplateAssistantDescription => '予定、メール、質問など日々の手伝い。';

  @override
  String get botsTemplateAssistantStarter1 => '今週の予定を立てて';

  @override
  String get botsTemplateAssistantStarter2 => 'このメールに丁寧な返信を書いて';

  @override
  String get botsTemplateAssistantStarter3 => 'これをやさしい言葉で説明して';

  @override
  String get botsTemplateResearcherName => 'リサーチャー';

  @override
  String get botsTemplateResearcherDescription => '事実を調べて確認し、出典を示します。';

  @override
  String get botsTemplateResearcherStarter1 => '今週の AI の動きは?';

  @override
  String get botsTemplateResearcherStarter2 => 'この 3 つの製品を比べて';

  @override
  String get botsTemplateResearcherStarter3 => 'この主張の出典を探して';

  @override
  String get botsTemplateWriterName => 'ライター';

  @override
  String get botsTemplateWriterDescription => '投稿、記事、文書の下書きと推敲。';

  @override
  String get botsTemplateWriterStarter1 => '自社製品のブログ記事を書いて';

  @override
  String get botsTemplateWriterStarter2 => 'これを短くわかりやすくして';

  @override
  String get botsTemplateWriterStarter3 => 'メモを Word 文書にまとめて';

  @override
  String get botsTemplateDeveloperName => 'デベロッパー';

  @override
  String get botsTemplateDeveloperDescription => 'コードを作って直し、変更点を説明します。';

  @override
  String get botsTemplateDeveloperStarter1 => 'このエラーを直して';

  @override
  String get botsTemplateDeveloperStarter2 => '最近の変更をレビューして';

  @override
  String get botsTemplateDeveloperStarter3 => '簡単なランディングページを作って';

  @override
  String get botsTemplateAnalystName => 'データアナリスト';

  @override
  String get botsTemplateAnalystDescription => 'スプレッドシートを答えとダッシュボードに。';

  @override
  String get botsTemplateAnalystStarter1 => 'このスプレッドシートを要約して';

  @override
  String get botsTemplateAnalystStarter2 => '月別の売上をグラフにして';

  @override
  String get botsTemplateAnalystStarter3 => 'この CSV からダッシュボードを作って';

  @override
  String get botsTemplateAnalystRoutineWeeklyMetrics => '週次の指標まとめ（月曜 9:00）';

  @override
  String get botsTemplateAnalystRoutineNameWeeklyMetrics => '週次の指標まとめ';

  @override
  String get botsTemplatePresenterName => 'プレゼンター';

  @override
  String get botsTemplatePresenterDescription => 'メモからスライドを作ります。';

  @override
  String get botsTemplatePresenterStarter1 => 'このメモから 8 枚のスライドを作って';

  @override
  String get botsTemplatePresenterStarter2 => 'このレポートをピッチ資料にして';

  @override
  String get botsTemplatePresenterStarter3 => 'スライドに発表者ノートを追加して';

  @override
  String get botsTemplateSocialName => 'SNS 担当';

  @override
  String get botsTemplateSocialDescription => 'アカウントの投稿を計画して下書きします。';

  @override
  String get botsTemplateSocialStarter1 => '1 週間分の投稿を計画して';

  @override
  String get botsTemplateSocialStarter2 => 'ローンチ投稿を書いて';

  @override
  String get botsTemplateSocialStarter3 => 'これを小紅書向けに書き直して';

  @override
  String get botsTemplateComputerName => 'PC ヘルパー';

  @override
  String get botsTemplateComputerDescription => 'このコンピューターのアプリやサイトで作業します。';

  @override
  String get botsTemplateComputerStarter1 => 'このフォームを入力して';

  @override
  String get botsTemplateComputerStarter2 => '来月の東京行きの最安便を探して';

  @override
  String get botsTemplateComputerStarter3 => 'ダウンロードフォルダーを整理して';

  @override
  String get botsTemplateTranslatorName => '翻訳者';

  @override
  String get botsTemplateTranslatorDescription => '中国語、英語などを自然に翻訳します。';

  @override
  String get botsTemplateTranslatorStarter1 => 'これを英語に翻訳して';

  @override
  String get botsTemplateTranslatorStarter2 => 'これを自然な中国語にして';

  @override
  String get botsTemplateTranslatorStarter3 => '書式を保ったまま翻訳して';

  @override
  String get botsTemplateSeoName => 'SEO コーチ';

  @override
  String get botsTemplateSeoDescription => 'サイト診断、キーワード、構成案で検索流入を伸ばします。';

  @override
  String get botsTemplateSeoStarter1 => 'トップページの SEO を診断して';

  @override
  String get botsTemplateSeoStarter2 => '勝てそうなキーワードを 5 つ探して';

  @override
  String get botsTemplateSeoStarter3 => '次のブログ記事の構成案を書いて';

  @override
  String get botsTemplateSeoRoutineWeeklyAudit => '週次 SEO チェック（月曜 9:00）';

  @override
  String get botsTemplateSeoRoutineNameWeeklyAudit => '週次 SEO チェック';

  @override
  String get botsTemplateSeoRoutineWeeklyBriefs => '記事の構成案 2 本（金曜 10:00）';

  @override
  String get botsTemplateSeoRoutineNameWeeklyBriefs => '記事の構成案';

  @override
  String get botsTemplateGrowthName => 'グロースマーケター';

  @override
  String get botsTemplateGrowthDescription => '顧客を増やす投稿、メール、施策を計画します。';

  @override
  String get botsTemplateGrowthStarter1 => '今週の投稿を計画して';

  @override
  String get botsTemplateGrowthStarter2 => 'ローンチのメールを書いて';

  @override
  String get botsTemplateGrowthStarter3 => '低コストのグロース施策を 3 つ考えて';

  @override
  String get botsTemplateGrowthRoutineWeeklyPlan => '週次マーケティング計画（月曜 10:00）';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyPlan => '週次マーケティング計画';

  @override
  String get botsTemplateGrowthRoutineWeeklyResults => '週次の成果まとめ（金曜 16:00）';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyResults => '週次の成果まとめ';

  @override
  String get botsTemplateSalesName => '営業アシスタント';

  @override
  String get botsTemplateSalesDescription => '見込み客を調べ、アプローチ文を下書きし、フォローを忘れません。';

  @override
  String get botsTemplateSalesStarter1 => '商談前にこの会社を調べて';

  @override
  String get botsTemplateSalesStarter2 => '製品の営業メールを書いて';

  @override
  String get botsTemplateSalesStarter3 => '今日フォローすべき相手は？';

  @override
  String get botsTemplateSalesRoutineDailyFollowUps => 'フォローメールの下書き（平日 8:30）';

  @override
  String get botsTemplateSalesRoutineNameDailyFollowUps => 'フォローメールの下書き';

  @override
  String get botsTemplateMoneyName => 'お金の管理';

  @override
  String get botsTemplateMoneyDescription => '売上、決済、請求書を見守り、対応が必要なものを知らせます。';

  @override
  String get botsTemplateMoneyStarter1 => '先週の売上はどうだった？';

  @override
  String get botsTemplateMoneyStarter2 => '未払いの請求書を一覧にして';

  @override
  String get botsTemplateMoneyStarter3 => '買わなくなった顧客は？';

  @override
  String get botsTemplateMoneyRoutineDailyDigest => 'お金のまとめ（毎日 8:00）';

  @override
  String get botsTemplateMoneyRoutineNameDailyDigest => 'お金のまとめ';

  @override
  String get botsTemplateMoneyRoutineWeeklyUnpaid => '未払いの請求書（金曜 16:00）';

  @override
  String get botsTemplateMoneyRoutineNameWeeklyUnpaid => '未払いの請求書';

  @override
  String get chatsFilterAll => 'すべて';

  @override
  String get chatsEmptyRunning => '実行中のものはありません。';

  @override
  String get chatsEmptyNeedsYou => '対応が必要なものはありません。';

  @override
  String get chatsFilterYourTurn => 'あなたの番';

  @override
  String get chatsFilterWorking => '作業中';

  @override
  String get chatsFilterToCheck => '確認待ち';

  @override
  String get chatsViewSimple => 'シンプル';

  @override
  String get chatsViewDetailed => '詳細';

  @override
  String get chatsSectionNow => '進行中';

  @override
  String get chatsSectionRecent => '最近';

  @override
  String chatsFinished(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count件完了',
    );
    return '$_temp0';
  }

  @override
  String get chatsApprove => '承認';

  @override
  String get chatsAskWhy => '理由を聞く';

  @override
  String get chatsOpenChat => 'チャットを開く';

  @override
  String get chatsReady => '完了';

  @override
  String chatsAgentWorking(String agent) {
    return '$agentが作業中';
  }

  @override
  String chatsAskAgent(String agent) {
    return '$agentに頼む…';
  }

  @override
  String get chatsEmptyToCheck => '確認するものはまだありません。';

  @override
  String get chatsStartersTitle => '試してみる';

  @override
  String get chatsStarterTests => 'テストを実行して失敗を直す';

  @override
  String get chatsStarterChanges => 'コミット前の変更をレビューする';

  @override
  String get chatsStarterExplain => 'このプロジェクトの構成を説明する';

  @override
  String get chatsStarterReleaseNotes => '最近のコミットからリリースノートを書く';
}
