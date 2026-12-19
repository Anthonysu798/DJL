// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Chinese (`zh`).
class AppLocalizationsZh extends AppLocalizations {
  AppLocalizationsZh([String locale = 'zh']) : super(locale);

  @override
  String get appName => 'DJL';

  @override
  String get commonCancel => '取消';

  @override
  String get commonTryAgain => '重试';

  @override
  String get chatUiAccessAskTitle => '需要批准';

  @override
  String get chatUiAccessAskDetail => '编辑外部文件和联网前总是先询问';

  @override
  String get chatUiAccessAutoTitle => '替我批准';

  @override
  String get chatUiAccessAutoDetail => '仅在操作可能不安全时询问';

  @override
  String get chatUiAccessFullTitle => '完全访问';

  @override
  String get chatUiAccessFullDetail => '完全访问电脑（风险较高）';

  @override
  String get chatUiAccessHint => '更改 Codex 请求权限的方式';

  @override
  String get chatUiAccessFullConfirmTitle => '允许完全访问电脑？';

  @override
  String get chatUiAccessFullConfirmBody => '智能体可以在工作区之外修改文件、运行命令，且无需你批准。';

  @override
  String get chatUiAccessFullConfirm => '允许完全访问';

  @override
  String get chatUiAttentionNoMatches => '没有匹配的待处理事项';

  @override
  String get chatUiAttentionAllCaughtUp => '都处理完了';

  @override
  String get chatUiAttentionNoMatchesHint => '换个项目、对话或状态试试。';

  @override
  String get chatUiAttentionEmptyHint => '待批准的操作、智能体的提问、失败的运行和已完成的工作会显示在这里。';

  @override
  String get chatUiAttentionNeedsYou => '需要你处理';

  @override
  String get chatUiAttentionReadyToReview => '可以查看';

  @override
  String get chatUiAgoNow => '刚刚';

  @override
  String chatUiAgoMinutes(int minutes) {
    return '$minutes 分钟前';
  }

  @override
  String chatUiAgoHours(int hours) {
    return '$hours 小时前';
  }

  @override
  String chatUiAgoDays(int days) {
    return '$days 天前';
  }

  @override
  String get chatUiAttentionTitle => '待处理';

  @override
  String get chatUiAttentionConnectionChanged => '连接已变化。请返回后重新打开“待处理”。';

  @override
  String get chatUiAttentionSearch => '搜索待处理事项';

  @override
  String get appSavedConnectionsUnreadable => '无法读取已保存的电脑连接信息。你已保存的连接仍然保留。';

  @override
  String get appRestoreMacsFailed => '无法恢复已保存的电脑。请解锁设备后重试。';

  @override
  String get appLinkedConversationFailed => '无法打开链接中的对话。请检查网络连接后重试。';

  @override
  String get appLinkedAccountUnavailable => '账号信息仍不可用。加载完成后，请重新打开链接中的对话。';

  @override
  String get appAccountStillLoading => '账号信息仍在加载，请稍后重试。';

  @override
  String get appRenameChat => '重命名对话';

  @override
  String get appRenameChatPlaceholder => '标题';

  @override
  String get appSave => '保存';

  @override
  String get appOpenNavigation => '打开导航';

  @override
  String get appAccountUnavailable => '账号信息不可用。';

  @override
  String get appRetryAccount => '重新加载账号';

  @override
  String get appImages => '图片';

  @override
  String get appNotifications => '通知';

  @override
  String get appRetryLinkedConversation => '重新打开链接中的对话';

  @override
  String get coreBack => '返回';

  @override
  String get coreMenu => '菜单';

  @override
  String get coreChatActions => '对话操作';

  @override
  String get coreSessionEnded => '登录已失效，请重新登录。';

  @override
  String coreCloudRequestFailed(int status) {
    return 'DJL Cloud 请求失败（$status）。';
  }

  @override
  String get coreAccountChanged => '账号已切换。';

  @override
  String get corePleaseSignIn => '请登录。';

  @override
  String get coreNoAccessToken => 'DJL Cloud 没有返回访问令牌。';

  @override
  String get coreCloudTimeout => 'DJL Cloud 响应超时。';

  @override
  String get coreCloudUnreachable => '无法连接到 DJL Cloud，请检查网络连接。';

  @override
  String get corePleaseSignInAgain => '请重新登录。';

  @override
  String get coreInvalidPushRegistration => '通知注册信息无效。';

  @override
  String get corePushNotAcknowledged => '通知注册未获确认。';

  @override
  String get coreCloudResponseUnreadable => '当前版本无法读取 DJL Cloud 的响应。';

  @override
  String get coreInvalidDesktopEnvelope => '来自电脑的消息无效或已被重复发送。';

  @override
  String get coreDesktopMessageUnauthenticated => '无法验证来自电脑的消息。';

  @override
  String get gitThreadChangedReopenAction => '对话状态已变化，请重新打开此分支或工作树操作。';

  @override
  String get gitWaitForThread => '请等这个对话完成后，再切换分支或工作树。';

  @override
  String get gitWaitForOperation => '请等当前 Git 操作完成后，再切换分支或工作树。';

  @override
  String get gitNotRepositorySentence => '此文件夹不是 Git 仓库。';

  @override
  String get gitNotRepository => '此文件夹不是 Git 仓库';

  @override
  String get gitNoLongerRepository => '此文件夹已不再是 Git 仓库。请先刷新，再创建分支或工作树。';

  @override
  String get gitContinue => '继续';

  @override
  String get gitOk => '好';

  @override
  String get gitCreate => '创建';

  @override
  String get gitClose => '关闭';

  @override
  String get gitDone => '完成';

  @override
  String get gitGenerating => '正在生成…';

  @override
  String get gitGenerateMessage => '生成提交说明';

  @override
  String get gitCommitAllTitle => '提交当前所有改动';

  @override
  String get gitCommitPublishTitle => '提交并发布改动';

  @override
  String get gitCommitMessageLabel => '提交说明';

  @override
  String get gitPublishBranchTitle => '发布此分支？';

  @override
  String get gitPublishCommitPushBody => '提交当前所有改动，并将此分支推送到远程仓库。';

  @override
  String get gitPublishFeatureBranchPrBody =>
      '准备一个功能分支，提交所有改动，推送分支，并在 GitHub 上创建拉取请求。';

  @override
  String get gitPublishCommitPrBody => '提交所有改动，推送分支，并在 GitHub 上创建拉取请求。';

  @override
  String get gitCommitCreateSwitch => '提交、创建并切换';

  @override
  String get gitCreateManagedWorktree => '创建托管工作树';

  @override
  String get gitCreateWorktree => '创建工作树';

  @override
  String get gitBranchName => '分支名称';

  @override
  String get gitBaseBranch => '基础分支';

  @override
  String get gitMoveCurrentChanges => '移动当前改动';

  @override
  String get gitCopyCurrentChanges => '复制当前改动';

  @override
  String get gitLeaveChangesHere => '改动留在这里';

  @override
  String get gitInitializeTitle => '初始化 Git？';

  @override
  String get gitInitializeBody => '在此工作区中创建 Git 仓库。';

  @override
  String get gitPushTitle => '推送分支？';

  @override
  String get gitPushBody => '将已提交的改动推送到已配置的远程仓库。';

  @override
  String get gitLocalChangesNeedAttention => '本地改动需要处理';

  @override
  String get gitUpdateRepositoryTitle => '更新仓库？';

  @override
  String get gitDirtyAndBehindBody =>
      '你有本地改动，而远程分支也有了新提交。只有准备好处理这些改动时，才使用变基拉取。';

  @override
  String get gitPullBody => '将远程提交拉取到此分支。';

  @override
  String get gitPullAndRebase => '拉取并变基';

  @override
  String get gitUpdate => '更新';

  @override
  String get gitTransferChangesTitle => '转移改动';

  @override
  String get gitTargetWorkspacePath => '目标工作区路径';

  @override
  String get gitRemoveWorktreeTitle => '移除此工作树？';

  @override
  String get gitRemoveWorktreeBody => '移除此分支的托管工作树。电脑端不会移除主检出目录。';

  @override
  String get gitDiscardTitle => '放弃本地改动？';

  @override
  String get gitDiscardBody => '放弃本地文件改动，并将此分支重置为远程版本。';

  @override
  String get gitPrDraftTitle => '拉取请求草稿';

  @override
  String get gitCopyDraft => '复制草稿';

  @override
  String get gitCreatePrTitle => '创建拉取请求？';

  @override
  String get gitCreatePrBody =>
      '电脑端会在需要时推送此分支，根据已提交的改动生成标题和描述，并在 GitHub 上创建拉取请求。';

  @override
  String get gitNoChangesToShow => '仓库没有可显示的改动。';

  @override
  String get gitBranchSwitchFailed => '无法切换分支';

  @override
  String get gitBranchOpenElsewhere => '无法切换分支：此分支已在另一个工作树中打开。';

  @override
  String get gitErrorTitle => 'Git 出错';

  @override
  String get gitOpenPr => '打开 PR';

  @override
  String get gitLoadingChanges => '正在加载改动';

  @override
  String get gitLoadingChangesEllipsis => '正在加载改动…';

  @override
  String get gitChangesUnavailable => '无法获取改动';

  @override
  String get gitNoChanges => '没有改动';

  @override
  String get gitDesktopChanged => '已连接的电脑已变化，请从对应的工作区重新打开 Git。';

  @override
  String get gitChooseWorkspace => '请先选择电脑上的工作区，再使用 Git。';

  @override
  String get gitWorking => '正在处理…';

  @override
  String get gitRetryStatus => '重新获取 Git 状态';

  @override
  String get gitWorktreeUnavailable => '工作树不可用';

  @override
  String get gitActionsLabel => 'Git 操作';

  @override
  String get gitRefreshStatus => '刷新 Git 状态';

  @override
  String get gitShowMenu => '显示菜单';

  @override
  String get gitInitializeRepository => '初始化仓库';

  @override
  String get gitCreateBranch => '创建分支';

  @override
  String get gitTransferToWorkspace => '将改动转移到工作区';

  @override
  String get gitRemoveManagedWorktree => '移除托管工作树';

  @override
  String get gitGeneratePrDraft => '生成 PR 草稿';

  @override
  String get gitCreatePullRequest => '创建拉取请求';

  @override
  String get gitCommitAndPushMenu => '提交并推送';

  @override
  String get gitCommitPushCreatePrMenu => '提交、推送并创建 PR';

  @override
  String get gitDiscardAndReset => '放弃改动并重置为远程版本';

  @override
  String get gitWorktreeReady => '工作树已就绪';

  @override
  String get gitOpenChat => '打开对话';

  @override
  String get gitOpenPullRequest => '打开拉取请求';

  @override
  String get gitDetachedHead => '游离 HEAD';

  @override
  String get gitNoUpstream => '没有上游分支';

  @override
  String gitAheadBehind(int ahead, int behind) {
    return '领先 $ahead · 落后 $behind';
  }

  @override
  String get gitCommitChanges => '提交改动';

  @override
  String get gitPush => '推送';

  @override
  String get gitPullTitle => '拉取改动？';

  @override
  String get gitPull => '拉取';

  @override
  String get gitViewDiff => '查看改动';

  @override
  String get gitCurrentBranch => '当前分支';

  @override
  String get gitBranchFallback => '分支';

  @override
  String get gitWriterModel => 'Git 撰写模型';

  @override
  String get gitConnectCodexModel => '在你的电脑上连接 Codex 模型，即可生成提交说明和 PR 草稿。';

  @override
  String gitChangedFilesCount(int count) {
    return '共 $count 个文件有改动';
  }

  @override
  String get gitActionInitialize => '初始化 Git';

  @override
  String get gitActionChanges => '改动';

  @override
  String get gitActionCommit => '提交';

  @override
  String get gitActionCommitAndPush => '提交并推送';

  @override
  String get gitActionCommitPushPr => '提交、推送并创建 PR';

  @override
  String get gitActionCreatePr => '创建 PR';

  @override
  String get gitSectionSetup => '准备';

  @override
  String get gitSectionWrite => '写入';

  @override
  String get gitStatusNotInitialized => 'Git 尚未初始化';

  @override
  String get gitStatusUpToDate => '仓库已是最新';

  @override
  String get gitStatusAheadOnly => '本地分支领先于远程';

  @override
  String get gitStatusBehindOnly => '远程分支领先于本地分支';

  @override
  String get gitStatusDiverged => '本地与远程分支已分叉';

  @override
  String get gitStatusDirty => '本地仓库有未提交的改动';

  @override
  String get gitStatusDirtyAndBehind => '有本地改动，且远程分支已有新提交';

  @override
  String get gitStatusNoUpstream => '分支尚未发布';

  @override
  String get gitStatusDetachedHead => '无法获取当前分支';

  @override
  String get gitStatusUnavailable => '无法获取仓库状态';

  @override
  String gitReviewLocalCommits(int count) {
    return '$count 个本地提交';
  }

  @override
  String get gitReviewTheCurrentBranch => '当前分支';

  @override
  String gitReviewCreatingFrom(String name, String source) {
    return '你正在从 $source 创建“$name”。可以把本地改动带到新分支，也可以先提交，再创建并切换。';
  }

  @override
  String gitReviewCommitsStayPrefix(
    String base,
    String commits,
    String message,
  ) {
    return '$base 上有 $commits尚未推送到远程，这些提交会保留在 $base 的历史中。$message';
  }

  @override
  String get gitReviewFilesWithChanges => '有本地改动的文件：';

  @override
  String gitReviewMoreFiles(int count) {
    return '另有 $count 个文件';
  }

  @override
  String gitReviewBringChangesTitle(String name) {
    return '把本地改动带到“$name”？';
  }

  @override
  String get gitReviewCarryToNewBranch => '带到新分支';

  @override
  String gitReviewCommitsStayTitle(String base) {
    return '本地提交会保留在 $base';
  }

  @override
  String gitReviewBranchCommitsStay(String base, String commits, String name) {
    return '$base 上有 $commits尚未推送到远程。现在创建“$name”会从当前 HEAD 开始新分支，但这些提交仍会保留在 $base 的历史中。';
  }

  @override
  String get gitReviewCreateAnyway => '仍然创建';

  @override
  String get gitReviewManagedWorktreeNoun => '托管工作树';

  @override
  String gitReviewQuotedName(String name) {
    return '“$name”';
  }

  @override
  String get gitReviewCopyTitle => '从当前分支复制本地改动';

  @override
  String get gitReviewMoveTitle => '从当前分支移动本地改动';

  @override
  String get gitReviewVerbCopy => '复制';

  @override
  String get gitReviewVerbMove => '移动';

  @override
  String gitReviewOnlyCurrentBranch(
    String target,
    String verb,
    String current,
  ) {
    return '创建$target时，只能$verb当前分支的本地改动。请把基础分支切换为“$current”，或先清理本地改动再创建工作树。';
  }

  @override
  String gitReviewCopiedInto(String worktree) {
    return '本地改动也会复制到$worktree；被忽略的文件会留在这里。';
  }

  @override
  String gitReviewMovedInto(String worktree) {
    return '本地改动会移到$worktree；被忽略的文件会留在这里。';
  }

  @override
  String get gitReviewTheManagedWorktree => '托管工作树';

  @override
  String get gitReviewTheNewWorktree => '新工作树';

  @override
  String gitReviewWorktreeCommitsStay(
    String base,
    String commits,
    String target,
    String from,
    String suffix,
  ) {
    return '$base 上有 $commits尚未推送到远程。从 $from 创建$target会从当前 HEAD 开始，但这些提交也仍会保留在 $base 的历史中。$suffix';
  }

  @override
  String get gitBadgeOpenWorktree => '已在工作树中打开';

  @override
  String get gitBadgeOpenElsewhere => '已在别处打开';

  @override
  String get gitActionCompleted => 'Git 操作已完成。';

  @override
  String gitActionFailed(String error) {
    return '$error 操作结果未知，请先刷新再重试。';
  }

  @override
  String get gitDismissMenu => '关闭菜单';

  @override
  String get gitDiffPatch => '补丁';

  @override
  String gitDiffLine(int line) {
    return '第 $line 行';
  }

  @override
  String gitDiffLines(int first, int last) {
    return '第 $first-$last 行';
  }

  @override
  String get gitDismissBranchPicker => '关闭分支选择器';

  @override
  String get gitBadgeCurrent => '当前';

  @override
  String get gitBadgeDefault => '默认';

  @override
  String get gitCloseBranchPicker => '关闭分支选择器';

  @override
  String get gitBranchPickerStale => '对话或电脑已变化，请关闭后重新打开分支选择器。';

  @override
  String get gitSearchBranches => '搜索分支';

  @override
  String get gitClearBranchSearch => '清除分支搜索';

  @override
  String get gitBranches => '分支';

  @override
  String get gitNoBranchesFound => '未找到分支';

  @override
  String get gitNoBranchesHint => '换个关键词搜索，或刷新分支列表。';

  @override
  String gitCreateAndCheckout(String name) {
    return '创建并切换到“$name”';
  }

  @override
  String get gitNewBranchEllipsis => '新建分支…';

  @override
  String get gitSwitching => '正在切换…';

  @override
  String get gitRefreshing => '正在刷新…';

  @override
  String get gitReloadBranchList => '重新加载分支列表';

  @override
  String get gitCloseWorktreeReview => '关闭工作树确认';

  @override
  String get gitHandoffTitle => '将对话移交到工作树';

  @override
  String get gitForkTitle => '将对话分叉到新工作树';

  @override
  String get gitHandoff => '移交';

  @override
  String get gitFork => '分叉';

  @override
  String get gitHandoffMessage => '在新工作树中创建并检出一个分支，以便并行继续。分支名会自动加上 djl/ 前缀。';

  @override
  String get gitForkMessage => '在新工作树中创建并检出一个分支，然后把此对话分叉到该检出目录，作为一个新对话。';

  @override
  String get gitStartsFromBase => '从此基础分支开始。';

  @override
  String get gitLoadingWorktreeBranches => '正在加载工作树分支';

  @override
  String get gitPreparingWorktree => '正在准备工作树';

  @override
  String get gitNewBranch => '新建分支';

  @override
  String get gitNewBranchBody => '将在本地创建并检出分支。未提交的改动会保留在当前工作副本中。';

  @override
  String get gitThreadChangedReopenGit => '对话状态已变化，请关闭后重新打开此 Git 操作。';

  @override
  String get gitRepositoryChanges => '仓库改动';

  @override
  String gitFilesChanged(int count) {
    return '$count 个文件有改动';
  }

  @override
  String get gitExpandAll => '全部展开';

  @override
  String get gitCollapseAll => '全部收起';

  @override
  String gitPatchIndex(int index, int total) {
    return '补丁 $index/$total';
  }

  @override
  String get chatUiComposerOptions => '输入选项';

  @override
  String get chatUiStopDictation => '停止听写';

  @override
  String get chatUiStartDictation => '开始听写';

  @override
  String get chatUiResumeQueued => '继续发送排队的消息';

  @override
  String get chatUiStopTurn => '停止本轮';

  @override
  String get chatUiSendToDesktop => '发送到电脑';

  @override
  String get chatUiStartingRun => '正在开始运行';

  @override
  String get chatUiRemoveImage => '移除图片';

  @override
  String get chatUiAttachedImage => '已添加的图片';

  @override
  String chatUiDesktopImage(String source) {
    return '电脑上的图片：$source';
  }

  @override
  String get chatUiImagePreviewUnavailable => '无法预览图片';

  @override
  String get chatUiAddDesktopContext => '添加电脑上的上下文';

  @override
  String get chatUiEmptyGeneralTitle => '今天想做点什么？';

  @override
  String get chatUiEmptyFolderPrefix => '想在 ';

  @override
  String get chatUiEmptyFolderSuffix => ' 里做什么？';

  @override
  String get chatUiEmptyGreeting => '你好！有什么可以帮你？';

  @override
  String get chatUiEncryptedCaption => '与电脑之间的对话已端到端加密';

  @override
  String get chatUiUserMessage => '你的消息';

  @override
  String get chatUiAssistantMessage => '助手的回复';

  @override
  String get chatUiThreadActions => '对话操作';

  @override
  String get chatUiBranchesAndWorktrees => '分支和工作树';

  @override
  String get chatUiGitActions => 'Git 操作';

  @override
  String get chatUiWorking => '正在处理…';

  @override
  String get chatUiThinking => '正在思考…';

  @override
  String get chatUiScrollToLatest => '滚动到最新消息';

  @override
  String get chatUiSavedToPhotos => '已存入相册。';

  @override
  String get chatUiShareImageFailed => '无法分享这张图片，请重试。';

  @override
  String get chatUiSaveImageFailed => '无法保存这张图片，请重试。';

  @override
  String get chatUiLoadImageFailed => '无法加载这张图片。';

  @override
  String get chatUiRetry => '重试';

  @override
  String get chatUiImageReopenWorkspace => '请重新连接，或从它所在的工作区重新打开这张图片。';

  @override
  String get chatUiImageReopenChat => '请从它所在的配对对话中重新打开这张图片。';

  @override
  String chatUiOpenImage(String name) {
    return '打开图片 $name';
  }

  @override
  String get chatUiClose => '关闭';

  @override
  String get chatUiShare => '分享';

  @override
  String get chatUiSaveToPhotos => '存入相册';

  @override
  String get chatUiModelsGroup => '模型';

  @override
  String get chatUiRefreshModels => '刷新模型';

  @override
  String get chatUiDone => '完成';

  @override
  String get chatUiLoadingModels => '正在加载模型';

  @override
  String get chatUiNoModels => '没有可用的模型';

  @override
  String get chatUiNoModelsHint => '请先在电脑上的 DJL 中连接一个服务商，然后刷新模型列表。';

  @override
  String get chatUiNoMatchingModels => '没有匹配的模型';

  @override
  String get chatUiSearchModels => '搜索服务商或模型';

  @override
  String get chatUiClearModelSearch => '清除模型搜索';

  @override
  String get chatUiNavCloudChat => '云端对话';

  @override
  String get chatUiNavRemote => '远程';

  @override
  String get chatUiNavSearchFailed => '无法搜索对话。';

  @override
  String get chatUiNavRetrySearch => '重新搜索';

  @override
  String get chatUiNavSearching => '正在搜索对话…';

  @override
  String get chatUiNavPinned => '已置顶';

  @override
  String get chatUiNavPinnedEmpty => '把常用的对话放在手边。\n长按对话即可置顶。';

  @override
  String get chatUiNavRecent => '最近的对话';

  @override
  String get chatUiNavRecentEmpty => '你的对话会显示在这里。';

  @override
  String get chatUiNoMatchingChats => '没有匹配的对话';

  @override
  String get chatUiCloseSearch => '关闭搜索';

  @override
  String get chatUiSearchChats => '搜索对话';

  @override
  String get chatUiChatButton => '对话';

  @override
  String get chatUiNewChat => '新对话';

  @override
  String get chatUiSettings => '设置';

  @override
  String get chatUiMoreActions => '更多操作';

  @override
  String get chatUiMenuNewChat => '新对话';

  @override
  String get chatUiMenuQuickChat => '快速对话';

  @override
  String get chatUiMenuNewProject => '新项目';

  @override
  String get chatUiMenuConnections => '连接';

  @override
  String get chatUiMenuSecurePairing => '安全配对详情';

  @override
  String get chatUiMenuYourMac => '你的电脑';

  @override
  String get chatUiMenuActiveChats => '进行中的对话';

  @override
  String get chatUiArchivedChats => '已归档的对话';

  @override
  String get chatUiMenuRefresh => '刷新';

  @override
  String get chatUiMenuDisconnect => '断开连接';

  @override
  String get chatUiOpenNavigation => '打开导航';

  @override
  String get chatUiSearchConversations => '搜索对话';

  @override
  String get chatUiDismissSearch => '关闭搜索';

  @override
  String get chatUiStatusConnecting => '正在连接';

  @override
  String get chatUiStatusDeviceOffline => '设备离线';

  @override
  String chatUiStatusDeviceOfflineSince(String time) {
    return '自 $time 起睡眠或离线';
  }

  @override
  String get chatUiStatusOffline => '离线';

  @override
  String chatUiConnectionStatus(String status) {
    return '连接状态：$status';
  }

  @override
  String get chatUiGroups => '群聊';

  @override
  String get homeTabChats => '聊天';

  @override
  String get homeGreetingMorning => '早上好';

  @override
  String get homeGreetingAfternoon => '下午好';

  @override
  String get homeGreetingEvening => '晚上好';

  @override
  String get chatUiExpandAll => '全部展开';

  @override
  String get chatUiCollapseAll => '全部收起';

  @override
  String chatUiCollapseChildChats(String title) {
    return '收起“$title”的子对话';
  }

  @override
  String chatUiExpandChildChats(String title) {
    return '展开“$title”的子对话';
  }

  @override
  String get chatUiDesktopChatActions => '对话操作';

  @override
  String get chatUiArchiveProject => '归档项目';

  @override
  String get chatUiRemoveFromPhone => '从手机上移除';

  @override
  String chatUiArchiveProjectTitle(String name) {
    return '归档“$name”？';
  }

  @override
  String get chatUiArchiveProjectBody => '这个项目中所有进行中的对话都会被归档。';

  @override
  String chatUiRemoveProjectTitle(String name) {
    return '从这台手机上移除“$name”？';
  }

  @override
  String get chatUiRemoveProjectBody =>
      '这个项目的对话只会从这台手机上的 DJL 中删除，你的电脑和 Codex observer 中的内容不受影响。';

  @override
  String chatUiExpandProject(String name) {
    return '展开项目 $name';
  }

  @override
  String chatUiCollapseProject(String name) {
    return '收起项目 $name';
  }

  @override
  String chatUiNewChatIn(String name) {
    return '在 $name 中新建对话';
  }

  @override
  String get chatUiNewGroup => '新群聊';

  @override
  String get chatUiGroupButton => '群聊';

  @override
  String get chatUiOfflineSavedChats => '离线 · 显示已保存的对话';

  @override
  String get chatUiReconnect => '重新连接';

  @override
  String get chatUiNoMatchingChatsPeriod => '没有匹配的对话。';

  @override
  String get chatUiNoStudioThreads => '还没有工作对话';

  @override
  String get chatUiNoProjectChats => '还没有代码对话';

  @override
  String get desktopAttentionApproval => '需要批准';

  @override
  String get desktopAttentionQuestion => '智能体有问题要问你';

  @override
  String get desktopAttentionFailedRun => '运行失败';

  @override
  String get desktopAttentionBlockedGoal => '目标需要处理';

  @override
  String get desktopAttentionCompletedRun => '待查看';

  @override
  String get desktopFailurePermission => '请查看申请的权限，或更改此对话的访问模式，然后重新运行。';

  @override
  String get desktopFailureSignIn => '请在你的电脑上重新登录，然后重新运行。';

  @override
  String get desktopFailureTimeout => '请检查电脑的连接，然后重新运行。';

  @override
  String get desktopFailureNetwork => '请确认电脑和中继服务都在线，然后重新运行。';

  @override
  String get desktopFailureCheck => '打开对话查看未通过的检查，修复后重试。';

  @override
  String get desktopFailureGeneric => '打开对话查看最后一步，解决问题后重试。';

  @override
  String desktopAttentionAllowCommand(String command) {
    return '允许 Codex 运行“$command”吗？';
  }

  @override
  String get desktopAttentionAwaitingPermission => 'Codex 正在等待你的许可才能继续。';

  @override
  String get desktopAttentionAnswerAgent => '打开对话回复智能体。';

  @override
  String get desktopGoalBlocked => '目标受阻。打开对话看看智能体需要什么。';

  @override
  String get desktopGoalUsageLimited => '已达用量上限，此目标已暂停。请先查看对话再继续。';

  @override
  String get desktopGoalBudgetLimited => '此目标已用完预算。请先查看结果，再决定下一步。';

  @override
  String get desktopRunFinishedReview => '运行已完成。继续之前，请查看结果和文件改动。';

  @override
  String get desktopScopeStudio => '工作';

  @override
  String get desktopScopeProjects => '代码';

  @override
  String get desktopNoProject => '无项目';

  @override
  String get desktopGroupPinned => '已置顶';

  @override
  String get desktopUntitledChat => '未命名对话';

  @override
  String get desktopComposerTooManyImages => '最多只能选择 4 张图片。';

  @override
  String get desktopContextIncomplete => '所选的上下文不完整。请移除后重新选择。';

  @override
  String get desktopApproveForMeUnsupported =>
      '此运行环境不支持“替我批准”。请在你的电脑上更新 Codex 后重试。';

  @override
  String get desktopEnterChatName => '请输入对话名称。';

  @override
  String get desktopContextPickerStale => '已连接的电脑已更换。请重新打开上下文选择器。';

  @override
  String get desktopNoSkillList => '电脑未返回技能列表。';

  @override
  String get desktopNoPluginList => '电脑未返回插件列表。';

  @override
  String get desktopNoFileMatches => '电脑未返回匹配的文件。';

  @override
  String get desktopPairedDisconnectedOrChanged => '已配对的电脑已断开或已更换。';

  @override
  String get desktopPairedChangedRefreshOverview => '已配对的电脑已更换。请刷新概览。';

  @override
  String get desktopPairedChangedRefreshChats => '已配对的电脑已更换。请刷新对话列表。';

  @override
  String get desktopIdentityMismatch => '电脑的身份或安全协议与配对信息不符。';

  @override
  String get desktopHandshakeUnverified => '无法验证电脑的握手签名。';

  @override
  String get desktopHandshakeTimedOut => '与电脑的安全握手超时。';

  @override
  String get desktopSecureConnectionRefused => '电脑拒绝了安全连接。';

  @override
  String get desktopHandshakeInterrupted => '安全握手期间，与电脑的连接中断。';

  @override
  String get desktopSecureConnectionRejected => '与电脑的安全连接被拒绝。';

  @override
  String get desktopInvalidFrame => '电脑发来的数据无效。';

  @override
  String get desktopSecureTransportFailed => '与电脑的安全传输失败。';

  @override
  String get desktopUnencryptedRejected => '已拒绝来自电脑的未加密数据。';

  @override
  String get desktopPayloadDecodeFailed => '部分来自电脑的数据无法解析。';

  @override
  String get desktopRequestFailed => '电脑请求失败。';

  @override
  String get desktopIsDisconnected => '电脑已断开连接。';

  @override
  String get desktopConnectionChanged => '与电脑的连接已变更。';

  @override
  String get desktopRequestTimedOut => '电脑请求超时，结果未知。请先刷新再重试。';

  @override
  String get desktopDisconnectedRefresh => '电脑已断开连接。请先刷新再重试操作。';

  @override
  String get desktopVerifiedHostRequired => '需要一台已保存且已验证的电脑。';

  @override
  String get desktopResponseFailed => '电脑未能完成这次回复。请检查服务商设置后重试。';

  @override
  String get desktopWaitBeforeMovingProject => '请等当前对话的操作完成后，再移动它的项目。';

  @override
  String get desktopProviderUnavailable => '此对话的服务商不可用。请在电脑上连接该服务商，或选择其他服务商。';

  @override
  String get desktopReopenBeforeRestore => '请重新打开此对话，确认这一轮后再恢复改动。';

  @override
  String get desktopSwitchCancelled => '已取消切换。请选择要重新连接的设备。';

  @override
  String get desktopSelectionClearUnconfirmed =>
      '无法确认已清除保存的选择。请解锁设备，然后选择一台已保存的电脑来恢复。';

  @override
  String get desktopLinkIdentityUnavailable => '找不到此链接对应的电脑身份。请从已验证的电脑打开对话。';

  @override
  String get desktopChooseMatchingMac => '请选择与此链接匹配的已保存电脑，其验证身份必须一致。';

  @override
  String get desktopWaitingForMac => '正在等待所选的电脑。等它可用时再重试。';

  @override
  String get desktopLinkedConversationUnavailable => '链接指向的电脑对话不可用。';

  @override
  String get desktopLinkedConversationLoadFailed => '无法加载链接指向的对话。请在所选的电脑上重试。';

  @override
  String get desktopDevicePreferencesLoadFailed => '无法加载本机的设备偏好设置。请解锁设备后重试。';

  @override
  String get desktopSavedDesktopsOpenFailed => '无法打开已保存的电脑。请解锁设备后重试。';

  @override
  String get desktopModelUnavailable => '所选模型在电脑上不可用。请选择一个可用的模型。';

  @override
  String get desktopStopRunsUnconfirmed => '无法确认运行已停止，它们可能仍在另一台电脑上运行。';

  @override
  String get desktopPairingIdentityReadFailed =>
      '无法读取你的安全配对身份。请解锁设备，然后选择“重新连接”。';

  @override
  String get desktopRuntimeOtherHistory => '运行环境返回了另一个对话的历史记录。';

  @override
  String get desktopLinkedHistoryUnverified => '无法验证链接对话的历史记录。';

  @override
  String get desktopIdleChatAndProjectRequired => '需要当前对话处于空闲状态，并有一个有效的项目。';

  @override
  String get desktopProjectChangeUnverified => '运行环境未确认此对话的项目变更。';

  @override
  String get desktopForkUnidentified => '运行环境未识别出新建的分叉。请先刷新再重试。';

  @override
  String get desktopForkNotSeparate => '运行环境未创建独立的对话。';

  @override
  String get desktopForkUnsupported => '此运行环境不支持分叉对话。请在电脑上更新 DJL 后重试。';

  @override
  String get desktopReadSettingsFirst => '请先读取已保存的设置，再新建对话。';

  @override
  String get desktopConnectMacWithModels => '请先连接一台有可用模型的电脑，再新建对话。';

  @override
  String get desktopChatCreatedElsewhere => '电脑在另一个项目文件夹中创建了对话。你的本地草稿已保留。';

  @override
  String get desktopDraftContextOtherFolder => '草稿中的上下文属于另一个项目文件夹。请移除后重新选择。';

  @override
  String get desktopQueuedPlanModelRequired => '发送这条排队的草稿前，请选择一个支持计划模式的可用模型。';

  @override
  String get desktopChooseModelFirst => '请先选择一个可用的模型。';

  @override
  String get desktopRunChangedBeforeQueue => '排队消息发送前，当前运行已变化。请先刷新再继续。';

  @override
  String get desktopRunChangedBeforeSteer => '当前运行已变化。请先刷新再引导。';

  @override
  String get desktopModelBeforeLeavingPlan => '退出计划模式前，请选择一个可用的模型。';

  @override
  String get desktopPlanModeUnsupported => '此运行环境不支持计划模式，已作为普通消息发送。';

  @override
  String get desktopRunIdPending => '当前运行尚未发布 ID，请稍后再试。';

  @override
  String get desktopRuntimeOtherTurnPage => '运行环境返回了另一个对话的轮次。';

  @override
  String get desktopRuntimeNoTurnState => '运行环境未返回此对话的轮次状态。';

  @override
  String get desktopRuntimeInvalidTurnState => '运行环境返回的轮次状态无效。';

  @override
  String get desktopRetryApprovalUnacknowledged => '电脑未确认重试批准。';

  @override
  String get desktopDeviceFallbackName => '设备';

  @override
  String get desktopServerThisComputer => '这台电脑';

  @override
  String get desktopServerReadOnly => '只读';

  @override
  String get desktopServerApproveOnComputer => '在电脑上批准';

  @override
  String get desktopWorkOnMenu => '工作位置';

  @override
  String desktopMachineAdd(String name) {
    return '添加 $name';
  }

  @override
  String get desktopMachineAddDetail => '无需输入代码';

  @override
  String get desktopDeviceChangeUnconfirmed =>
      '无法确认更改。请检查保存的名称后重试。如果此设备已被移除或替换，请关闭并重新打开编辑器。';

  @override
  String get desktopPreferencesReloadFailed =>
      '无法确认或重新加载本机偏好设置。请解锁设备并重试，然后再保存。';

  @override
  String get desktopRunChangedBeforePlan => '当前运行已变化。请先刷新再执行此计划。';

  @override
  String get desktopQueueMessageArrived => '消息已送达。请先查看结果，再继续发送排队的消息。';

  @override
  String get desktopQueueDeliveryUnconfirmed => '未能确认排队消息已送达。请重新打开此对话后再重试。';

  @override
  String get desktopRequestFromEarlierSession => '此请求来自之前的电脑会话。请刷新对话。';

  @override
  String get desktopUndoReconnect => '请先重新连接电脑，再查看撤销。';

  @override
  String get desktopUndoReopen => '请重新打开此对话，确认回复后再撤销改动。';

  @override
  String get desktopUndoRepoBusy => '此仓库中有对话正在运行。请稍候再撤销回复。';

  @override
  String get desktopUndoWaitResponse => '请等当前回复完成后再撤销改动。';

  @override
  String get desktopUndoPersistFailed => '无法保存撤销结果。';

  @override
  String get desktopUndoRepoUnverified => '无法验证此回复所在的仓库。请重新连接后再查看。';

  @override
  String get desktopReconnectToRefreshModels => '请重新连接电脑以刷新模型。';

  @override
  String get desktopAccessModeNotApplied => '电脑未应用所请求的访问模式。';

  @override
  String get desktopSubagentOfflineCached => '离线 · 缓存的详情';

  @override
  String get desktopSubagentLoading => '正在加载智能体详情';

  @override
  String get desktopSubagentLoaded => '详情已加载';

  @override
  String get desktopSubagentIdentityUnknown => '智能体身份未知';

  @override
  String get desktopSubagentLoadFailed => '无法加载智能体详情';

  @override
  String get desktopSavedDeviceChanged => '此已保存的设备有变化。请重新选择。';

  @override
  String get desktopMacIdentityMismatch => '所选电脑的身份不匹配。';

  @override
  String get desktopOfflineChatsOpenFailed => '无法打开离线对话。请解锁设备或重新连接以加载。';

  @override
  String get desktopOfflineChatsSaveFailed => '无法保存离线对话。请解锁设备后重试。';

  @override
  String get desktopChoosePairedDesktop => '请选择一台已配对的电脑。';

  @override
  String get desktopSavedLocallyUnconfirmed => '已保存在此设备上。无法确认电脑上的更改，请先刷新再重试。';

  @override
  String get desktopImageEmptyOrTooLarge => '所选图片为空或过大。请选择较小的图片。';

  @override
  String get desktopImageUnsupported => '所选文件不是受支持的图片。';

  @override
  String get desktopImageResizeFailed => '此设备无法调整图片尺寸。请选择不超过 1600 像素的图片。';

  @override
  String get desktopImageTooLarge => '所选图片过大。请选择较小的图片。';

  @override
  String get desktopContextFolderChanged => '项目文件夹已更改。请移除现有上下文，或返回原来的文件夹。';

  @override
  String get desktopPickerOpenFailed => '无法打开选择器。请重试。';

  @override
  String get desktopWorktreeStale => '已连接的电脑或对话有变化。请重新打开此工作树操作。';

  @override
  String get desktopNotGitRepository => '此文件夹已不再是 Git 仓库。';

  @override
  String get desktopBranchAlreadyExists => '分支已存在';

  @override
  String get desktopWorktreeUnidentified => '电脑未识别出新的工作树。请先刷新再重试。';

  @override
  String get desktopForkUnverified => '无法验证分叉结果。';

  @override
  String get desktopHandoffUnverified => '电脑未确认移交目标。请检查两个文件夹后再重试。';

  @override
  String get desktopWorktreePathUnavailable => '工作树路径不可用。';

  @override
  String get desktopLocalCheckoutUnresolved => '无法找到此工作树对应的本地检出。';

  @override
  String get desktopWorktreeHandoffFailed => '工作树移交失败';

  @override
  String get desktopWorktreeForkFailed => '工作树分叉失败';

  @override
  String desktopAccessModeNotAppliedBy(String method) {
    return '$method 未应用所选的访问模式。';
  }

  @override
  String desktopApprovalReviewerNotApplied(String method) {
    return '$method 未应用所选的审批方。';
  }

  @override
  String desktopApprovalPolicyNotApplied(String method) {
    return '$method 未应用所选的审批策略。';
  }

  @override
  String desktopSandboxNotApplied(String method) {
    return '$method 未应用所选的沙盒权限。';
  }

  @override
  String desktopForkResultUnknown(String error) {
    return '$error 无法确定分叉是否成功，请先刷新再重试。';
  }

  @override
  String desktopSendResultUnknown(String error) {
    return '$error 无法确定是否已发送，请先刷新对话再重试。';
  }

  @override
  String desktopQueuePaused(String reason) {
    return '排队已暂停：$reason';
  }

  @override
  String desktopWorktreeExists(String branch) {
    return '“$branch”的工作树已存在。请换一个名称。';
  }

  @override
  String desktopRollbackFailed(String reason) {
    return '无法自动移回已跟踪的改动：$reason。请检查两个文件夹后再重试。';
  }

  @override
  String desktopWorktreeKeptAt(String path) {
    return '新的工作树已保留在 $path。请检查后再重试。';
  }

  @override
  String get desktopWorktreeMayExist => '可能已创建了一个工作树，并已保留。请刷新并检查后再重试。';

  @override
  String get pairingEnterTenCharCode => '请输入电脑端“远程”设置中显示的 10 位配对码。';

  @override
  String get pairingSecureRelayRequired => '配对需要使用安全的中继地址。';

  @override
  String get pairingPairedMac => '已配对的电脑';

  @override
  String pairingDeviceLimit(int count, String connections) {
    return '最多可以配对 $count 台电脑。请先在“$connections”中移除一台，再添加新的。';
  }

  @override
  String get pairingNotAPairingCode => '这不是 DJL 的配对二维码或配对码。';

  @override
  String get pairingUpdateDesktop => '请更新电脑上的 DJL：此配对使用了不同的协议。';

  @override
  String get pairingProofMismatch => '配对码或二维码不匹配，请重新生成后再试。';

  @override
  String get pairingInvalidIdentifier => '设备或会话标识无效。';

  @override
  String get pairingInvalidIdentityKey => '电脑身份密钥无效。';

  @override
  String get pairingCodeExpired => '此配对码已过期，请在电脑上生成新的配对码。';

  @override
  String get pairingPrefsUnavailable => '已保存的设备偏好设置不可用。';

  @override
  String get pairingDeviceChangedReopen => '此设备的保存信息已变化，请关闭后重新打开编辑页面。';

  @override
  String get pairingRecoverSelectionFailed => '无法恢复已保存的选择。请先解锁设备并重试，再选择电脑。';

  @override
  String get pairingDeviceChangedChooseAgain => '已保存的设备有变化，请重新选择。';

  @override
  String get pairingConfirmSavedFailed => '无法确认所选电脑已保存。请解锁设备，再选择一台已保存的电脑来恢复。';

  @override
  String get pairingRelayDifferentIdentity => '可信中继返回了不同的电脑身份，请重新配对。';

  @override
  String get pairingRelayTemporarilyUnavailable => '电脑中继暂时不可用。';

  @override
  String get pairingRelayInvalidResponse => '电脑中继返回了无效的响应。';

  @override
  String get pairingTrustedComputerOffline => '受信任的电脑已离线。';

  @override
  String get pairingServiceUnavailable => '电脑配对服务不可用。';

  @override
  String get pairingRelayUnreachable => '无法连接电脑中继。';

  @override
  String get pairingRelayUnsupportedMethod => '该中继不支持这种配对方式。';

  @override
  String get pairingRelayRequired => '请填写中继地址。';

  @override
  String get pairingEnterOneTimeCode => '输入一次性配对码';

  @override
  String get pairingFindCodeHint =>
      '在电脑版 DJL 的“设置 → 远程”中可以找到配对码，也可以粘贴从那里复制的完整配对码。';

  @override
  String get pairingCodeLabel => '配对码';

  @override
  String get pairingRelayConfigured => '中继已设置';

  @override
  String get pairingRelaySettings => '中继设置';

  @override
  String get pairingInProgress => '正在配对…';

  @override
  String get pairingPair => '配对';

  @override
  String get pairingSecureDetailsTitle => '安全配对详情';

  @override
  String get pairingSecureDetailsBody => '在电脑上打开 DJL →“设置”→“远程”，复制配对码，然后粘贴到这里。';

  @override
  String get pairingPasteCode => '粘贴配对码';

  @override
  String get pairingPayloadHint => 'RMX1:… 或二维码 JSON';

  @override
  String get pairingPairSecurely => '安全配对';

  @override
  String get pairingRelayUrlLabel => '电脑中继地址';

  @override
  String get pairingSwitchDeviceTitle => '要切换设备吗？';

  @override
  String get pairingSwitchDeviceBody => 'DJL 会尝试停止这台电脑上正在进行的任务，并重新加载另一台设备的对话。';

  @override
  String get pairingSwitch => '切换';

  @override
  String get pairingCancellingSwitch => '正在取消切换…';

  @override
  String get pairingSwitchingDevice => '正在切换设备…';

  @override
  String get pairingCancelSwitch => '取消切换';

  @override
  String get pairingChooseMatchingMac => '请选择与此链接已验证身份相符的电脑。';

  @override
  String get pairingChooseMacForLink => '请选择一台已保存的电脑来打开链接中的对话。';

  @override
  String get pairingOpeningLinkedConversation => '正在打开链接中的电脑对话…';

  @override
  String get pairingRetryDesktopLink => '重新打开链接';

  @override
  String get pairingCancelDesktopLink => '取消打开链接';

  @override
  String get pairingMatchesLinkIdentity => '与此链接的已验证身份相符';

  @override
  String get pairingDifferentIdentity => '电脑身份不同';

  @override
  String get pairingSavedVerifiedIdentity => '已保存并验证的电脑身份';

  @override
  String get pairingReconnect => '重新连接';

  @override
  String get pairingConnections => '连接';

  @override
  String get pairingScanQrCode => '扫描二维码';

  @override
  String get pairingPairWithCode => '用配对码配对';

  @override
  String get pairingConnectToDesktop => '连接电脑版 DJL';

  @override
  String get pairingChooseSavedMac => '选择已保存的电脑';

  @override
  String get pairingFirstPairingHint =>
      '在你的 Mac、Windows 或 Linux 电脑上打开 DJL，然后进入“设置 → 远程”。';

  @override
  String get pairingGetDesktop => '获取电脑版 DJL';

  @override
  String get pairingScanTitle => '扫描电脑版 DJL 二维码';

  @override
  String get pairingCameraDenied => '相机权限已被拒绝。你可以改为粘贴配对码。';

  @override
  String get pairingScanUnsupported => '此设备无法扫描二维码。你可以改为粘贴配对码。';

  @override
  String get pairingCameraUnavailable => '相机不可用。你可以改为粘贴配对码。';

  @override
  String get pairingSwitchDevice => '切换设备';

  @override
  String get pairingSwitchTo => '切换到';

  @override
  String get pairingStatusSwitching => '正在切换…';

  @override
  String get pairingStatusConnected => '已连接';

  @override
  String get pairingStatusSelected => '已选择';

  @override
  String get pairingStatusPrevious => '上次使用';

  @override
  String get pairingStatusSaved => '已保存';

  @override
  String get pairingForget => '移除';

  @override
  String get pairingForgetDeviceTitle => '要移除这台设备吗？';

  @override
  String pairingForgetDeviceBody(String name) {
    return '将从这部手机上移除“$name”。如需重新连接，请再次扫描它的二维码。';
  }

  @override
  String get pairingActiveBadge => '当前';

  @override
  String pairingShowInMenu(String name) {
    return '在设备菜单中显示“$name”';
  }

  @override
  String get pairingMenuVisibilityUnavailable => '无法设置菜单显示';

  @override
  String get pairingClose => '关闭';

  @override
  String get pairingActiveDevice => '当前设备';

  @override
  String pairingActiveDeviceNamed(String name) {
    return '当前设备：$name';
  }

  @override
  String pairingDevicesInMenu(int count) {
    return '菜单中有 $count 台设备';
  }

  @override
  String get pairingDevices => '设备';

  @override
  String get pairingNoDevices => '还没有配对的设备。';

  @override
  String get pairingScanQr => '扫码';

  @override
  String get pairingForgetDesktop => '移除电脑';

  @override
  String get pairingRecencyNow => '刚刚';

  @override
  String pairingRecencyMinutes(int count) {
    return '$count 分钟';
  }

  @override
  String pairingRecencyHours(int count) {
    return '$count 小时';
  }

  @override
  String pairingRecencyDays(int count) {
    return '$count 天';
  }

  @override
  String pairingRecencyAgo(String age) {
    return '$age前';
  }

  @override
  String pairingRecencyIn(String age) {
    return '$age后';
  }

  @override
  String get chatUiCloseNavigation => '关闭导航';

  @override
  String get chatUiRuntime => '运行位置';

  @override
  String get chatUiContinueIn => '继续于';

  @override
  String get chatUiLocal => '本地';

  @override
  String get chatUiWorktree => '工作树';

  @override
  String get chatUiCurrentBranch => '当前分支';

  @override
  String get chatUiCollapseProjectControls => '收起项目控制';

  @override
  String get chatUiExpandProjectControls => '展开项目控制';

  @override
  String get chatUiQueuedMessages => '排队中的消息';

  @override
  String get chatUiQueuedHint => '查看排队中的追问';

  @override
  String get chatUiQueued => '排队中';

  @override
  String get chatUiQueuedNeedsPlanModel => '请先选择支持计划模式的模型，再把这条草稿移到输入框。';

  @override
  String chatUiImageCount(int count) {
    return '$count 张图片';
  }

  @override
  String get chatUiAttachedContext => '已添加的上下文';

  @override
  String get chatUiMoveDraftToInput => '移到输入框';

  @override
  String get chatUiSteerQueued => '立即插入这条排队消息';

  @override
  String get chatUiSteer => '插入';

  @override
  String get chatUiDeleteQueued => '删除排队中的消息';

  @override
  String get chatUiCopyResponse => '复制回复';

  @override
  String get chatUiCopied => '已复制';

  @override
  String get chatUiLoading => '正在加载…';

  @override
  String get chatUiSelectModel => '选择模型';

  @override
  String get chatUiSpeed => '速度';

  @override
  String get chatUiSpeedFast => '快速';

  @override
  String get chatUiChatControls => '对话设置';

  @override
  String get chatUiControlsConnectionChanged => '连接已变化，请重新打开对话设置。';

  @override
  String get chatUiEffort => '努力';

  @override
  String get chatUiEffortFaster => '更快';

  @override
  String get chatUiEffortSmarter => '更聪明';

  @override
  String get chatUiEffortRecommended => '推荐';

  @override
  String get chatUiAboutEffort => '关于思考强度';

  @override
  String get chatUiEffortNote =>
      '强度越高，回答前思考得越久。Ultracode 还会让 Claude 自行规划多步骤的工作流程。';

  @override
  String get chatUiEffortNoteBasic => '强度越高，回答前思考得越久。';

  @override
  String get chatUiCopySessionId => '复制会话 ID';

  @override
  String get chatUiRenameChat => '重命名对话';

  @override
  String get chatUiUnpinChat => '取消置顶';

  @override
  String get chatUiPinChat => '置顶对话';

  @override
  String get chatUiUnarchiveChat => '取消归档';

  @override
  String get chatUiArchiveChat => '归档对话';

  @override
  String get chatUiRemoveFromDevice => '从这台设备上移除';

  @override
  String get chatUiSessionIdCopied => '已复制会话 ID。';

  @override
  String get chatUiRemoveChatTitle => '从这台设备上移除这个对话？';

  @override
  String get chatUiRemoveChatBodyArchived => '对话仍会保留在你的电脑上。子智能体的对话会在本地归档。';

  @override
  String get chatUiRemoveChatBody => '对话仍会保留在你的电脑上，并在电脑上归档。子智能体的对话会在本地归档。';

  @override
  String get chatUiRemoveChat => '移除对话';

  @override
  String get chatUiChatName => '对话名称';

  @override
  String get chatUiSaveName => '保存名称';

  @override
  String get chatUiCopyPathFailed => '无法复制路径，请重试。';

  @override
  String get chatUiConversationChanged => '对话已变化';

  @override
  String get chatUiCloseLocation => '关闭位置信息';

  @override
  String get chatUiThreadLabel => '对话';

  @override
  String get chatUiRenameConversation => '重命名对话';

  @override
  String get chatUiPathLabel => '路径';

  @override
  String get chatUiPathCopied => '已复制路径';

  @override
  String get chatUiCopyPath => '复制路径';

  @override
  String get chatUiLocationStale => '请关闭此页面，再重新打开对话位置。';

  @override
  String get chatUiMoreThreadActions => '更多对话操作';

  @override
  String chatUiPreviousMessages(int count) {
    return '更早的 $count 条消息';
  }

  @override
  String chatUiMoreToolCalls(int count) {
    return '另有 $count 次工具调用';
  }

  @override
  String chatUiRanCommands(int count) {
    return '运行了 $count 条命令';
  }

  @override
  String chatUiCommandsFailed(int count) {
    return '$count 条失败';
  }

  @override
  String chatUiCommandsStopped(int count) {
    return '$count 条已停止';
  }

  @override
  String get chatUiCollapsePreviousMessages => '收起更早的消息';

  @override
  String get chatUiExpandPreviousMessages => '展开更早的消息';

  @override
  String get chatUiCollapseCommands => '收起命令';

  @override
  String get chatUiExpandCommands => '展开命令';

  @override
  String get chatUiCollapseToolCalls => '收起工具调用';

  @override
  String get chatUiExpandToolCalls => '展开工具调用';

  @override
  String get chatUiQuestions => '问题';

  @override
  String chatUiQuestionPage(int page, int total) {
    return '第 $page 个，共 $total 个';
  }

  @override
  String get chatUiQuestionResponseUnknown => '之前的回复可能已经发出。请先在电脑上确认，再重新回复。';

  @override
  String get chatUiBack => '上一步';

  @override
  String get chatUiQuestionClosing => '正在关闭…';

  @override
  String get chatUiQuestionEsc => '关闭';

  @override
  String get chatUiNext => '下一步';

  @override
  String get chatUiResponseSent => '回复已发送';

  @override
  String get chatUiSendingDots => '正在发送…';

  @override
  String get chatUiSend => '发送';

  @override
  String chatUiSelectUpTo(int limit) {
    return '最多选择 $limit 项';
  }

  @override
  String get chatUiOtherAnswer => '其他回答';

  @override
  String get chatUiYourAnswer => '你的回答';

  @override
  String get settingsFontSystem => '系统默认';

  @override
  String get settingsUnlockReason => '解锁 DJL 和你的远程编程会话。';

  @override
  String get settingsUsageWeekly => '每周';

  @override
  String settingsUsageWeeks(int count) {
    return '$count 周';
  }

  @override
  String settingsUsageDays(int count) {
    return '$count 天';
  }

  @override
  String settingsUsageHours(int count) {
    return '$count 小时';
  }

  @override
  String settingsUsageMinutes(int count) {
    return '$count 分钟';
  }

  @override
  String get settingsThemeSystem => '跟随系统';

  @override
  String get settingsThemeLight => '浅色';

  @override
  String get settingsThemeDark => '深色';

  @override
  String get settingsAppearance => '外观';

  @override
  String get settingsFont => '字体';

  @override
  String get settingsLiquidGlass => '液态玻璃';

  @override
  String get settingsHaptics => '触感反馈';

  @override
  String get settingsNewChats => '新对话';

  @override
  String get settingsNewChatMode => '默认模式';

  @override
  String get settingsHapticsDetail => '按下、选择和发送时的轻微震动。';

  @override
  String get settingsTheme => '主题';

  @override
  String get settingsNotifications => '通知';

  @override
  String get settingsInAppAlertsFooter => '其他对话的任务完成时显示横幅提醒。';

  @override
  String get settingsInAppAlerts => '应用内提醒';

  @override
  String get settingsVoice => '语音';

  @override
  String get settingsVoiceFooter => '发送前可检查听写内容。回复使用设备的语音朗读。';

  @override
  String get settingsSpeakReplies => '朗读新回复';

  @override
  String get settingsRetryReading => '重新读取设置';

  @override
  String get settingsErrorPartialSave => '部分默认设置可能未完整保存。请检查重新加载的选项后重试。';

  @override
  String get settingsErrorPartialReload => '默认设置可能未完整保存，且无法重新加载偏好设置。请先重新读取设置。';

  @override
  String get settingsErrorRead => '无法读取已保存的设置。请重试以保留你的偏好。';

  @override
  String get settingsErrorSave => '无法保存此设置，之前的选择保持不变。请重试。';

  @override
  String settingsUsageResets(String when) {
    return '$when 重置';
  }

  @override
  String get settingsUsage => '用量';

  @override
  String get settingsUsageFooter => '来自已配对设备的账号整体速率限制。';

  @override
  String get settingsUsageLoading => '正在加载当前限额…';

  @override
  String get settingsUsageConnect => '连接已配对的设备以加载当前限额。';

  @override
  String get settingsUsageUnavailable => '此账号暂无速率限制信息。';

  @override
  String settingsUsageLeft(int percent) {
    return '剩余 $percent%';
  }

  @override
  String get settingsUsageStale => '这是上次获取的限额。重新连接或刷新即可更新。';

  @override
  String get settingsUsageRefreshTooltip => '刷新用量';

  @override
  String get settingsUsageRefreshing => '正在刷新…';

  @override
  String get settingsUsageRefresh => '刷新';

  @override
  String get settingsUsageRuntimeUnavailable => '此运行环境暂无速率限制信息。';

  @override
  String get settingsUsageLoadFailed => '无法加载当前限额。请重试。';

  @override
  String get settingsTitle => '设置';

  @override
  String get settingsOpenCloudChat => '打开 DJL Cloud 对话';

  @override
  String get settingsSignInCloud => '登录 DJL Cloud';

  @override
  String get settingsCloudSubtitle => '无需电脑，也能对话、生成图片和运行后台任务';

  @override
  String get settingsDevicePermissions => '设备权限';

  @override
  String get settingsDevice => '设备';

  @override
  String get settingsMyMacs => '我的电脑';

  @override
  String get settingsLocked => 'DJL 已锁定';

  @override
  String get settingsPreparing => '正在准备 DJL';

  @override
  String get settingsStartFailed => '无法启动 DJL';

  @override
  String get settingsPrivateNote => '你离开时，远程会话会保持私密。';

  @override
  String get settingsRetryStartup => '重新启动';

  @override
  String get settingsUnlockHint => '使用面容 ID、触控 ID 或设备密码验证';

  @override
  String get settingsUnlocking => '正在解锁…';

  @override
  String get settingsUnlock => '解锁 DJL';

  @override
  String get settingsLockSetup => '请设置面容 ID、触控 ID 或设备密码来解锁 DJL。';

  @override
  String get settingsLockStillLocked => 'DJL 仍处于锁定状态。请解锁 DJL 以继续。';

  @override
  String get settingsLockCancelled => '验证已取消或不可用。请解锁 DJL 以继续。';

  @override
  String get settingsBridgeUnknown => '未知';

  @override
  String get settingsBridgeInstalled => '已安装';

  @override
  String get settingsBridgeUpToDate => '已是最新';

  @override
  String get settingsBridgeUpdateAvailable => '有可用更新';

  @override
  String get settingsBridgeDifferentBuild => '版本不同';

  @override
  String get settingsBridgeConnectHint => '连接你的电脑以查看它的 DJL 版本。';

  @override
  String get settingsBridgeStaleHint => '这是上次获取的版本。重新连接即可再次检查。';

  @override
  String get settingsBridgeMatches => '电脑上的 DJL 已是最新版本。';

  @override
  String get settingsBridgeNewer => 'DJL 有新版本可用。请更新电脑上的 DJL。';

  @override
  String get settingsBridgeDifferent => '你的电脑运行的版本与最新发布版本不同。';

  @override
  String get settingsBridgeStatus => '状态';

  @override
  String settingsBridgeLastKnown(String status) {
    return '上次获取 · $status';
  }

  @override
  String get settingsVersion => '版本';

  @override
  String get settingsBridgeLatest => '最新版本';

  @override
  String get settingsBridgeUpdate => '更新电脑上的 DJL';

  @override
  String get settingsBridgeCheck => '检查 DJL 更新';

  @override
  String settingsElapsedDays(int days) {
    return '$days 天';
  }

  @override
  String settingsElapsedHours(int hours, int minutes) {
    return '$hours 小时 $minutes 分钟';
  }

  @override
  String settingsElapsedMinutes(int minutes, int seconds) {
    return '$minutes 分钟 $seconds 秒';
  }

  @override
  String settingsElapsedSeconds(int seconds) {
    return '$seconds 秒';
  }

  @override
  String get settingsArchived => '已归档';

  @override
  String get settingsArchivedChats => '已归档对话';

  @override
  String settingsArchivedSaved(int count) {
    return '本地已保存 $count 个';
  }

  @override
  String get settingsArchivedActions => '已归档对话操作';

  @override
  String get settingsUnarchive => '取消归档';

  @override
  String get settingsRemoveFromPhone => '从手机移除';

  @override
  String get settingsRemove => '移除';

  @override
  String get settingsNoArchived => '没有已归档的对话';

  @override
  String settingsRemoveTitle(String title) {
    return '要从这台手机移除“$title”吗？';
  }

  @override
  String get settingsRemoveBody => '这只会从这台手机上的 DJL 中移除该对话，已配对电脑上的内容不受影响。';

  @override
  String get settingsCloudRefreshFailed => '无法刷新账号和 Cloud 设置。';

  @override
  String get settingsLinkFailed => '无法打开此链接。请重试。';

  @override
  String get settingsOpenNotificationsFailed => '无法打开通知设置。请重试。';

  @override
  String get settingsAlertsUnavailable => '不可用';

  @override
  String get settingsAlertsOff => '已关闭';

  @override
  String get settingsAlertsEnabled => '已开启';

  @override
  String get settingsAlertsNotEnabled => '未开启';

  @override
  String get settingsBack => '返回';

  @override
  String get settingsOpenNavigation => '打开导航';

  @override
  String get settingsRetry => '重试';

  @override
  String get settingsAccount => '账号';

  @override
  String get settingsDjlAccount => 'DJL 账号';

  @override
  String get settingsAvailableCredits => '可用额度';

  @override
  String get settingsConversations => '对话';

  @override
  String get settingsArchivedChatsRow => '已归档对话';

  @override
  String get settingsRemoteAccess => '远程访问';

  @override
  String get settingsBackgroundAlerts => '后台提醒';

  @override
  String get settingsEnableBackgroundAlerts => '开启后台提醒';

  @override
  String get settingsOpenNotificationSettings => '打开通知设置';

  @override
  String get settingsVoiceIos =>
      '听写内容只保留在你的 iPhone 上。发送前可检查文字。回复使用 iPhone 的语音朗读。';

  @override
  String get settingsVoiceDevice => '听写内容只保留在你的设备上。发送前可检查文字。回复使用设备的语音朗读。';

  @override
  String get settingsAbout => '关于';

  @override
  String get settingsTerms => '条款';

  @override
  String get settingsPrivacy => '隐私';

  @override
  String get settingsRetryLocalPrefs => '重新读取本地偏好';

  @override
  String get settingsDeviceNameOnPhone => '这台手机上显示的设备名称';

  @override
  String get settingsEditDeviceNameTooltip => '编辑设备名称';

  @override
  String get settingsClose => '关闭';

  @override
  String get settingsEditDeviceNameTitle => '编辑设备名称';

  @override
  String get settingsDeviceName => '设备名称';

  @override
  String get settingsNicknameNote => '这个昵称只保存在这台手机上，并会显示在所有出现该设备的地方。';

  @override
  String get settingsDeviceChanged => '这个已保存的设备发生了变化。请关闭后重新打开编辑器。';

  @override
  String get settingsUseDefault => '使用默认名称';

  @override
  String get settingsSave => '保存';

  @override
  String get settingsAboutFooter =>
      '与已配对电脑之间的对话采用端到端加密。DJL Cloud 对话在传输中加密，并存储在 DJL 服务器上。';

  @override
  String get settingsHowDjlWorks => 'DJL 的工作原理';

  @override
  String get settingsChatSupport => '交流与支持';

  @override
  String get settingsPrivacyPolicy => '隐私政策';

  @override
  String get settingsTermsOfUse => '使用条款';

  @override
  String get settingsAboutDjl => '关于 DJL';

  @override
  String get settingsOpenSource => '开源';

  @override
  String get settingsMitLicense => 'MIT 许可证';

  @override
  String get hostYourMac => '你的电脑';

  @override
  String get hostUpdating => '电脑上的 DJL 正在更新。完成后这台手机会自动重新连接。';

  @override
  String get hostCheckingVersion => '正在检查电脑上的 DJL 版本…';

  @override
  String hostNowVersion(String version) {
    return '电脑上的 DJL 现在是 $version。';
  }

  @override
  String hostStillVersion(String version) {
    return '电脑上的 DJL 仍是 $version，可能已经是最新版本。';
  }

  @override
  String get hostConnectedFooter => '你的对话经由 DJL 中继发送到电脑上的 DJL，全程端到端加密，中继无法读取。';

  @override
  String get hostReconnectFooter => '在你的电脑上打开 DJL 即可重新连接。';

  @override
  String get hostDjlVersion => 'DJL 版本';

  @override
  String get hostCheckFailedNow => '刚才无法检查你的电脑。';

  @override
  String get hostReconnecting => '正在重新连接…';

  @override
  String get hostWakeScreen => '唤醒屏幕';

  @override
  String get hostWakeScreenDetail => '在 DJL 运行时点亮你的电脑屏幕。';

  @override
  String get hostKeepAwake => '让电脑保持唤醒';

  @override
  String get hostKeepAwakeDetail => 'DJL 打开期间防止你的电脑进入睡眠。建议在充电时使用。';

  @override
  String get hostUpdates => '更新';

  @override
  String get hostUpdateDjl => '更新 DJL';

  @override
  String get hostUpdateDjlDetail => '在你的电脑上安装最新版 DJL，然后重新连接。';

  @override
  String get hostNotConnected => '未连接';

  @override
  String get hostConnectedChecking => '已连接 · 正在检查';

  @override
  String get hostConnected => '已连接';

  @override
  String hostStatusLabel(String status) {
    return '电脑上的 DJL，$status';
  }

  @override
  String get hostDjlOnYourMac => '电脑上的 DJL';

  @override
  String get hostUpdateTitle => '要更新电脑上的 DJL 吗？';

  @override
  String hostUpdateCurrent(String version) {
    return '你的电脑上的 DJL 版本为 $version。';
  }

  @override
  String get hostUpdateBody => 'DJL 会在你的电脑上重启以安装最新版本。这台手机会短暂断开，然后自动重新连接。';

  @override
  String get hostUpdate => '更新';

  @override
  String get hostContinueOnDesktop => '在电脑上继续';

  @override
  String get hostContinueTitle => '要在电脑上继续吗？';

  @override
  String get hostContinueBody => '在电脑上的 DJL 中打开这个对话。';

  @override
  String get hostContinue => '继续';

  @override
  String get hostActionFinished => '操作已完成。';

  @override
  String get hostErrorUnsupported => '电脑上的 DJL 暂不支持此操作。请更新电脑上的 DJL。';

  @override
  String get hostErrorRefused => '你的电脑拒绝了此操作。请检查电脑上的 DJL 后重试。';

  @override
  String get hostErrorUncertain => '无法确定操作是否成功。请先检查你的电脑再重试。';

  @override
  String get hostCheckFailed => '无法检查你的电脑。请重试。';

  @override
  String get hostCheckingFirst => '正在检查你的电脑，请稍后再试。';

  @override
  String get hostConnectFirst => '请先连接你的电脑。';

  @override
  String get hostNotConfirmed => '你的电脑没有确认此操作。请先检查再重试。';

  @override
  String get hostOpenedOnMac => '已在电脑上的 DJL 中打开。';

  @override
  String get hostReconnectFirst => '请先重新连接你的电脑。';

  @override
  String get hostReachFailed => '无法连接电脑上的 DJL。请确认它已打开，然后重试。';

  @override
  String get hostWaking => '你的电脑屏幕正在唤醒。';

  @override
  String get hostPrefReadFailed => '无法读取已保存的偏好。请重试。';

  @override
  String get hostPrefSaveFailed => '无法保存此偏好，之前的选择保持不变。请重试。';

  @override
  String get hostPrefUnconfirmed => '已保存在这台手机上，但你的电脑尚未确认。';

  @override
  String get pushTitle => '推送通知';

  @override
  String get pushUnsupported => '这台手机暂时无法接收 DJL 的推送通知。请打开 DJL 查看智能体是否已完成。';

  @override
  String get pushDenied => 'DJL 的通知已在手机“设置”中关闭。';

  @override
  String get pushReady => '智能体完成任务或需要你回复时通知你。';

  @override
  String get pushSimulator => '此模拟器无法接收推送通知。';

  @override
  String get pushUnavailableVersion => '此版本暂不支持推送通知。';

  @override
  String get pushFailed => '无法开启通知。请在联网后重试。';

  @override
  String get pushUnavailableNow => '推送通知暂时不可用。';

  @override
  String get pushReadFailed => '无法读取通知偏好。请重试。';

  @override
  String get pushUpdateFailed => '无法更新通知偏好。请重试。';

  @override
  String get whatsNewTitle => '新功能';

  @override
  String get whatsNewIntro => '以下是 DJL 的新变化。';

  @override
  String get whatsNewOnce => '每个版本只会显示一次。';

  @override
  String get whatsNewGotIt => '知道了';

  @override
  String get whatsNewDismiss => '关闭更新说明';

  @override
  String get whatsNew100Design => '更沉静的黑白设计。';

  @override
  String get whatsNew100Groups => '群聊：同时与多个智能体对话，实时查看它们的回复。';

  @override
  String get whatsNew100Files => '可以在群聊中发送文件和照片。';

  @override
  String get whatsNew100Mac => '对话会直接发送到电脑上的 DJL。';

  @override
  String get accountSomethingWrong => '出了点问题';

  @override
  String get accountTypeDeleteToConfirm => '请输入 DELETE 以确认。';

  @override
  String get accountOk => '好';

  @override
  String get accountDone => '完成';

  @override
  String get accountEmail => '邮箱';

  @override
  String get accountPlan => '套餐';

  @override
  String get accountCredits => '额度';

  @override
  String get accountUsageFooter =>
      '使用一次储备重置后，两项限额都会重新计算，并重新开始你的一周。储备重置在发放 90 天后过期。';

  @override
  String get accountFiveHourLimit => '5 小时限额';

  @override
  String get accountWeeklyLimit => '每周限额';

  @override
  String get accountBankedResets => '储备重置';

  @override
  String accountNextExpires(String date, String year) {
    return '下次过期：$year 年 $date';
  }

  @override
  String get accountNone => '无';

  @override
  String accountUseOne(int count) {
    return '使用 1 次（共 $count 次）';
  }

  @override
  String get accountDeleteFooter => '删除账号会移除你的对话、文件和额度。30 天内可联系客服撤销。';

  @override
  String get accountSignOut => '退出登录';

  @override
  String get accountDelete => '删除账号';

  @override
  String accountUsedPercent(int percent) {
    return '已用 $percent%';
  }

  @override
  String get accountResetsNow => '现在重置';

  @override
  String get accountResetsTomorrow => '明天重置';

  @override
  String get accountResetsYesterday => '昨天已重置';

  @override
  String get accountResetsNextWeek => '下周重置';

  @override
  String get accountResetsLastWeek => '上周已重置';

  @override
  String accountResetsIn(String quantity) {
    return '$quantity后重置';
  }

  @override
  String accountResetsAgo(String quantity) {
    return '$quantity前已重置';
  }

  @override
  String accountSeconds(int count) {
    return '$count 秒';
  }

  @override
  String accountMinutes(int count) {
    return '$count 分钟';
  }

  @override
  String accountHours(int count) {
    return '$count 小时';
  }

  @override
  String accountDays(int count) {
    return '$count 天';
  }

  @override
  String accountWeeks(int count) {
    return '$count 周';
  }

  @override
  String get accountDeleteTitle => '要删除你的账号吗？';

  @override
  String get accountDeleteBody => '30 天后将无法撤销。请输入 DELETE 以确认。';

  @override
  String get accountTypeDelete => '输入 DELETE';

  @override
  String get accountSignOutTitle => '要退出 DJL Cloud 吗？';

  @override
  String get notificationsTitle => '通知';

  @override
  String get notificationsMarkAllRead => '全部标为已读';

  @override
  String get notificationsCaughtUp => '没有新通知';

  @override
  String get notificationsEmptyHint => '已完成的任务会显示在这里。';

  @override
  String get notificationsTaskComplete => '任务已完成';

  @override
  String get notificationsLoadMore => '加载更多';

  @override
  String notificationsStatus(String status) {
    String _temp0 = intl.Intl.selectLogic(status, {
      'succeeded': '已完成',
      'failed': '失败',
      'other': '$status',
    });
    return '$_temp0';
  }

  @override
  String get notificationsTaskStopped => '任务已停止';

  @override
  String get notificationsTaskFinished => '任务已完成';

  @override
  String get notificationsOpenResult => '打开 DJL 查看结果';

  @override
  String get notificationsDismiss => '关闭通知';

  @override
  String get reportOffensive => '冒犯或仇恨内容';

  @override
  String get reportHarmful => '有害或危险内容';

  @override
  String get reportWrong => '错误或误导性内容';

  @override
  String get reportOther => '其他问题';

  @override
  String get reportThanks => '感谢反馈，我们会审核这条回复。';

  @override
  String get reportTitle => '举报这条回复';

  @override
  String get reportRateLimited => '举报过于频繁，请稍后再试。';

  @override
  String get reportFailed => '无法发送举报。请重试。';

  @override
  String get reportIntro => 'DJL 会审核举报，确保回复安全。这条回复有什么问题？';

  @override
  String get reportDetailsHint => '补充详情（可选）';

  @override
  String get reportSending => '正在发送…';

  @override
  String get reportSend => '发送举报';

  @override
  String get attachmentsNoApp => '没有可以打开此文件的应用。请选择一个应用来发送。';

  @override
  String get attachmentsOpenFailed => '无法打开此文件';

  @override
  String get attachmentsCheckMac => '请确认你的电脑已连接，然后重试。';

  @override
  String get attachmentsImageUnshowable => '此图片无法在这里显示';

  @override
  String get attachmentsOpenElsewhere => '在其他应用中打开';

  @override
  String get attachmentsOpen => '打开';

  @override
  String get attachmentsShare => '分享';

  @override
  String get imagesSquare => '方形';

  @override
  String get imagesLandscape => '横向';

  @override
  String get imagesPortrait => '纵向';

  @override
  String get imagesOnePerRequest => '每次生成一张图片。DJL 处理期间你可以离开对话。';

  @override
  String get imagesCreate => '生成图片';

  @override
  String get imagesMakeYours => '创作属于你的作品。';

  @override
  String get imagesDescribe => '描述你想要的主体、风格和细节。';

  @override
  String get imagesPromptHint => '晨光中安静的工作室…';

  @override
  String get imagesShape => '比例';

  @override
  String get imagesNotConfigured => '此服务器尚未配置图片生成功能。你已保存的图片仍可使用。';

  @override
  String get imagesStarting => '正在开始…';

  @override
  String get imagesOpenImage => '打开图片';

  @override
  String get imagesGenerated => '生成的图片';

  @override
  String get imagesOpenChat => '打开对话';

  @override
  String get imagesActions => '图片操作';

  @override
  String get imagesEditInChat => '在对话中编辑';

  @override
  String get imagesTitle => '图片';

  @override
  String get imagesYourImages => '你的图片';

  @override
  String get imagesEmpty => '生成的图片会显示在这里，可随时保存或分享。';

  @override
  String get imagesEmptyNotConfigured => '尚未配置图片生成功能。已保存的图片会显示在这里。';

  @override
  String get imagesLoadMore => '加载更多';

  @override
  String get imagesYourImage => '你的图片';

  @override
  String get imagesShare => '分享';

  @override
  String get imagesSaveToPhotos => '保存到相册';

  @override
  String get imagesSaved => '已保存到相册。';

  @override
  String get authSocialNotConfigured => '此应用尚未配置该登录方式，请使用邮箱继续。';

  @override
  String get authSocialOpenFailed => '无法打开登录页面，请重试。';

  @override
  String get authSignInOptionsFailed => '无法加载登录方式。';

  @override
  String get authCloudSignInFailed => '无法登录 DJL Cloud，请重试。';

  @override
  String get authSecureStorageFailed => '无法打开安全存储。请解锁设备后重试。';

  @override
  String get authCheckEmailForCode => '请查看邮箱中的验证码。';

  @override
  String get authRequestSent => '请求已发送，请查看邮箱。';

  @override
  String get authCloudDataNotCleared => '部分已保存的 Cloud 数据未能清除。';

  @override
  String get authLinkOpenFailed => '无法打开此链接，请重试。';

  @override
  String get authWelcomeTitle => '欢迎使用 DJL';

  @override
  String get authWelcomeSubtitle => '你的想法、对话和电脑，\n尽在 DJL。';

  @override
  String get authRetrySignInOptions => '重新加载登录方式';

  @override
  String get authLoadingSignInOptions => '正在加载登录方式';

  @override
  String get authContinueWithApple => '通过 Apple 继续';

  @override
  String get authContinueWithGoogle => '通过 Google 继续';

  @override
  String get authContinueWithEmail => '通过邮箱继续';

  @override
  String get authPairWithMac => '与电脑配对';

  @override
  String get authNoMacHint => '没有电脑？登录后即可通过 DJL Cloud 对话。';

  @override
  String get authTerms => '服务条款';

  @override
  String get authPrivacy => '隐私政策';

  @override
  String get authVerifyAndContinue => '验证并继续';

  @override
  String get authSignIn => '登录';

  @override
  String get authEmailMeCode => '发送验证码到邮箱';

  @override
  String get authCreateAccount => '创建账号';

  @override
  String get authSignInIncomplete => '未能完成登录，请重试。';

  @override
  String get authPassword => '密码';

  @override
  String get authEmailCode => '邮箱验证码';

  @override
  String get authName => '姓名';

  @override
  String get authEmail => '邮箱';

  @override
  String get authSixDigitCode => '6 位验证码';

  @override
  String authCodeSent(String email) {
    return '验证码已发送至 $email，10 分钟内有效。';
  }

  @override
  String get authCreateAccountHint => '密码至少 10 个字符。我们会向你的邮箱发送验证码以确认地址。';

  @override
  String get authResendCode => '重新发送验证码';

  @override
  String authResendIn(int seconds) {
    return '$seconds 秒后可重新发送';
  }

  @override
  String get authUseAnotherEmail => '使用其他邮箱';

  @override
  String get authForgotPassword => '忘记密码？';

  @override
  String get authResetPassword => '重置密码';

  @override
  String get authPasswordUpdated => '密码已更新';

  @override
  String get authSignInWithNewPassword => '请使用新密码登录。';

  @override
  String get authBackToSignIn => '返回登录';

  @override
  String get authNewPassword => '新密码';

  @override
  String get authRecoveryHint => '如果该邮箱已注册账号，我们会发送一个恢复验证码。';

  @override
  String get authRecoveryCodeHint => '请输入恢复验证码，并设置 10–256 个字符的新密码。';

  @override
  String get authSendRecoveryCode => '发送恢复验证码';

  @override
  String get chatUiWorktreeHandoffFailed => '转到工作树失败';

  @override
  String get chatUiOk => '好';

  @override
  String get chatUiSelectFolder => '选择文件夹';

  @override
  String get chatUiBrowseFolders => '浏览本地文件夹…';

  @override
  String get chatUiBranchOpenElsewhere => '分支已在别处打开';

  @override
  String chatUiBranchOpenElsewhereChat(String branch) {
    return '“$branch”已在另一个工作树中检出。请打开那个对话继续。';
  }

  @override
  String chatUiBranchOpenElsewhereSidebar(String branch) {
    return '“$branch”已在另一个工作树中检出。请从侧边栏打开那个对话继续。';
  }

  @override
  String get chatUiOpenChat => '打开对话';

  @override
  String get chatUiWorktreeChatGone => '这个工作树对话已不可用，请从侧边栏打开。';

  @override
  String get chatUiPhotoLibrary => '照片图库';

  @override
  String get chatUiTakePhoto => '拍照';

  @override
  String get chatUiPlanMode => '计划模式';

  @override
  String get chatUiFastMode => '快速模式';

  @override
  String get chatUiImage => '图片';

  @override
  String get chatUiOpensThreadLocation => '打开对话位置';

  @override
  String get chatUiDesktopChat => '电脑对话';

  @override
  String get chatUiNewThread => '新对话';

  @override
  String get chatUiNewThreadHint => '在下方选择由谁来做。每个都使用你 Mac 上自己的登录。';

  @override
  String chatUiTryPrompt(String prompt) {
    return '试试：$prompt';
  }

  @override
  String get chatUiAgentDock => '智能体';

  @override
  String chatUiAgentChooseModel(String agent, String model) {
    return '$agent，$model。选择模型';
  }

  @override
  String get chatUiHandOffToDesktop => '转到电脑上继续';

  @override
  String get chatUiHandOffToLocal => '转到本地继续';

  @override
  String get chatUiHandOffToWorktree => '转到工作树继续';

  @override
  String get chatUiGoal => '目标';

  @override
  String get chatUiForkChat => '复刻这个对话';

  @override
  String get chatUiForkIntoFolder => '复刻到另一个文件夹';

  @override
  String get chatUiForkIntoWorktree => '复刻到新的工作树';

  @override
  String get chatUiWorkspaceFiles => '工作区文件';

  @override
  String get chatUiTurnChanges => '每轮改动与恢复';

  @override
  String get chatUiRefreshFromDesktop => '从电脑刷新';

  @override
  String get chatUiDesktopDisconnected => '电脑已断开连接，你的消息尚未重新发送。';

  @override
  String get chatUiLinkedPositionUnavailable => '已加载的历史记录中找不到链接的位置。';

  @override
  String get chatUiReviewResponseChanges => '查看这条回复的具体改动';

  @override
  String get chatUiResponseUndone => '已撤销这条回复';

  @override
  String get chatUiUndoResponse => '撤销这条回复';

  @override
  String get chatUiApprovalRequired => '需要你批准';

  @override
  String get chatUiApprovalSent => '已回复，正在等待电脑。';

  @override
  String get chatUiDecline => '拒绝';

  @override
  String get chatUiApproveOnce => '批准一次';

  @override
  String get chatUiBranch => '分支';

  @override
  String get chatUiPreparingWorktree => '正在准备工作树…';

  @override
  String get chatUiNewWorktree => '新工作树';

  @override
  String chatUiGoalChip(String status, String elapsed) {
    return '目标$status · $elapsed';
  }

  @override
  String get chatUiReturnToParent => '返回上级对话';

  @override
  String chatUiReturnTo(String title) {
    return '返回“$title”';
  }

  @override
  String get chatUiAskDjl => '问问 DJL';

  @override
  String get chatUiFollowUp => '继续追问';

  @override
  String get workspaceRestoreFailed => '电脑端未确认恢复，请先刷新再重试。';

  @override
  String workspaceRestoredFiles(int count) {
    return '已恢复 $count 个文件。';
  }

  @override
  String get workspaceBackupSaved => '备份检查点已保存在你的电脑上。';

  @override
  String get workspaceNoLocalFolders => '这台设备上没有可用的本地文件夹。';

  @override
  String get workspaceUndoReviewChanged => '回复或连接已变化，请重新打开此确认页。';

  @override
  String get workspaceUndoPreviewFailed => '无法预览具体补丁。请先刷新确认页再重试。';

  @override
  String get workspaceUndoRepositoryChanged => '回复或仓库已变化，请重新打开此确认页。';

  @override
  String get workspaceUndoResultUnknownChanged => '连接或回复已变化，撤销结果未知；请刷新后查看。';

  @override
  String get workspaceUndoRefused => '电脑端未撤销此回复。请查看当前的冲突和已暂存文件。';

  @override
  String get workspaceUndoResultUnknown => '撤销结果未知。请先刷新并查看具体补丁，再尝试一次。';

  @override
  String get workspaceUndoSaveAfterSuccessFailed =>
      '撤销已成功，但保存或刷新本地结果失败。请重新连接以核对文件。';

  @override
  String get workspaceUndoSaveFailed => '无法保存撤销结果。请重新连接并查看当前文件。';

  @override
  String get workspaceUndoTitle => '撤销此回复';

  @override
  String workspaceUndoWorkspace(String path) {
    return '工作区：$path';
  }

  @override
  String get workspaceUndoIntro =>
      '请查看此回复做出的具体改动。在反向补丁可以应用的地方，之后的编辑会保留。确认时，电脑端会再次检查冲突。';

  @override
  String get workspaceUndoOverlap => '其他回复也改动了这些文件。请仔细查看：撤销可能会影响此对话或其他对话中的改动。';

  @override
  String get workspaceUndoUncertain => '上一次撤销的结果未知。请先刷新此确认页并检查当前文件，再确认重试。';

  @override
  String get workspaceUndoStale => '此确认页已过期。请关闭后重新打开该回复。';

  @override
  String get workspaceUndoDone => '此回复已撤销。';

  @override
  String workspaceUndoStagedBlock(String files) {
    return '已暂存的文件阻止了撤销：$files';
  }

  @override
  String workspaceUndoConflict(String conflict) {
    return '冲突：$conflict';
  }

  @override
  String get workspaceUndoCannotReverse => '电脑端无法安全地撤销此补丁。';

  @override
  String get workspaceClose => '关闭';

  @override
  String get workspaceRefreshReview => '刷新确认页';

  @override
  String get workspaceUndoResponse => '撤销回复';

  @override
  String get workspaceConflictFallback => '冲突';

  @override
  String get workspaceAlreadyUndone => '此回复已经撤销过了。';

  @override
  String get workspaceStillRunning => '此回复仍在进行中。';

  @override
  String get workspaceNoDesktopWorkspace => '此回复没有对应的电脑工作区。';

  @override
  String get workspaceNoPatchCaptured => '未捕获到可支持的回复补丁。';

  @override
  String get workspaceRestoreTitle => '将工作区恢复到这一轮之前？';

  @override
  String get workspaceRestoreBody =>
      '这会替换当前的工作区文件，并删除未跟踪的文件。恢复前请查看受影响的文件。电脑会先保存一个备份检查点。';

  @override
  String get workspaceNoAffectedFiles => '没有报告受影响的文件。';

  @override
  String get workspaceStagedFiles => '已暂存的文件';

  @override
  String get workspaceUntrackedFiles => '未跟踪的文件';

  @override
  String get workspaceRestoreFiles => '恢复文件';

  @override
  String get workspaceTurnChanges => '本轮改动';

  @override
  String get workspaceReloadTurnChanges => '重新加载本轮改动';

  @override
  String get workspaceConversationTurn => '对话轮次';

  @override
  String workspaceTurnNumber(int number) {
    return '第 $number 轮';
  }

  @override
  String get workspaceNoSavedChanges => '这一轮没有保存的改动。';

  @override
  String get workspaceNoCompletedTurns => '还没有已完成的轮次。';

  @override
  String get workspaceChooseTurn => '选择一个轮次，查看它保存的工作区改动。';

  @override
  String get workspaceStopBeforeRestore => '请先停止正在进行的这一轮，再恢复文件。';

  @override
  String get workspacePreviewRestore => '预览恢复到这一轮之前';

  @override
  String get workspaceFileFallbackTitle => '工作区文件';

  @override
  String get workspaceCopyFileContents => '复制文件内容';

  @override
  String get workspaceFileContentsCopied => '文件内容已复制。';

  @override
  String get workspaceReloadFile => '重新加载文件';

  @override
  String get workspaceFilePathOnMac => '你的电脑上的文件路径';

  @override
  String get workspaceSegmentText => '文本';

  @override
  String get workspaceSegmentImage => '图片';

  @override
  String get workspaceOpen => '打开';

  @override
  String get workspaceSvgRenderFailed => '无法显示这个 SVG。';

  @override
  String get workspaceImageRenderFailed => '这台设备无法显示这种图片格式。';

  @override
  String get workspaceOpenFileToPreview => '打开一个工作区文件即可预览。';

  @override
  String get workspaceSavedToPhotos => '已保存到照片。';

  @override
  String get workspaceImageTitle => '图片';

  @override
  String get workspaceOk => '好';

  @override
  String get workspaceLoadingFile => '正在加载文件';

  @override
  String get workspaceUnableToLoadFile => '无法加载文件。';

  @override
  String get workspaceRetry => '重试';

  @override
  String get workspaceCloseFilePreview => '关闭文件预览';

  @override
  String get workspaceDone => '完成';

  @override
  String get workspaceFindInFile => '在文件中查找';

  @override
  String workspaceLineCount(int count) {
    return '$count 行';
  }

  @override
  String workspaceByteCount(int count) {
    return '$count 字节';
  }

  @override
  String get workspaceCloseSvgPreview => '关闭 SVG 预览';

  @override
  String get workspaceReloadSvgPreview => '重新加载 SVG 预览';

  @override
  String get workspaceShare => '分享';

  @override
  String get workspaceSaveToPhotos => '保存到照片';

  @override
  String get workspaceUnableToDisplayImage => '无法显示图片。';

  @override
  String get workspaceFileContents => '文件内容';

  @override
  String get workspaceSearching => '正在搜索…';

  @override
  String workspaceMatchPosition(int index, int total) {
    return '$index/$total';
  }

  @override
  String get workspacePreviousMatch => '上一个匹配';

  @override
  String get workspaceNextMatch => '下一个匹配';

  @override
  String get workspaceCloseFind => '关闭查找';

  @override
  String get workspaceAddLocalFolder => '添加本地文件夹';

  @override
  String get workspaceCreateFolderOnMac => '在电脑上新建文件夹';

  @override
  String get workspaceUse => '使用';

  @override
  String get workspaceParentFolder => '上级文件夹';

  @override
  String get workspaceSearchingFolders => '正在搜索文件夹…';

  @override
  String get workspaceLoading => '正在加载';

  @override
  String get workspaceNoMatchingFolders => '此文件夹下没有匹配的文件夹。';

  @override
  String get workspaceNoChildFolders => '这里没有子文件夹。';

  @override
  String get workspaceSearchFolders => '搜索文件夹';

  @override
  String get workspaceClearFolderSearch => '清除文件夹搜索';

  @override
  String get workspaceLocations => '位置';

  @override
  String get workspaceCurrentFolder => '当前文件夹';

  @override
  String get workspaceLoadingFolders => '正在加载文件夹…';

  @override
  String get workspaceNoFolderSelected => '未选择文件夹。';

  @override
  String get workspaceMatchingFolders => '匹配的文件夹';

  @override
  String get workspaceFolders => '文件夹';

  @override
  String get workspaceNewFolder => '新建文件夹';

  @override
  String get workspaceNewFolderBody => '在你的设备上创建这个文件夹，并在其中开始对话。';

  @override
  String get workspaceFolderName => '文件夹名称';

  @override
  String get workspaceCreate => '创建';

  @override
  String get workspaceDesktopChangedPicker => '已连接的电脑已变化，请重新打开项目选择器。';

  @override
  String get workspaceDesktopChanged => '已连接的电脑已变化，请重新打开此工作区。';

  @override
  String get workspaceChooseWorkspaceFirst => '请先在电脑上选择一个工作区。';

  @override
  String get workspaceNoTextInPreview => '文件预览中没有文本。请从工作区重新加载。';

  @override
  String get workspaceNoImageInPreview => '图片预览中没有图片数据。请从工作区重新加载。';

  @override
  String get workspaceRestorePreviewOtherWorkspace => '此恢复预览属于另一个工作区，请重新预览。';

  @override
  String get cloudChatNewChat => '新对话';

  @override
  String get cloudChatLostConnection => '连接已断开。轻点“重新连接”以继续接收回复。';

  @override
  String get cloudChatImageToEdit => '待编辑的图片';

  @override
  String get cloudChatNoContent => '没有回复内容。';

  @override
  String get cloudChatThinking => '正在思考…';

  @override
  String get cloudChatResponseStopped => '回复已停止。';

  @override
  String get cloudChatResponseFailed => '回复失败。';

  @override
  String get cloudChatWaitingForUsageReset => '正在等待用量重置。';

  @override
  String get cloudChatModelChoiceLoadFailed => '无法加载你保存的模型选择，请重试。';

  @override
  String get cloudChatModelChoiceSaveFailed => '无法保存你的模型选择，请重试。';

  @override
  String get cloudChatDraftSaveFailed => '无法保存草稿。请保留这里的文字并重试。';

  @override
  String get cloudChatDraftLoadFailed => '无法加载已保存的草稿，请先重试再编辑。';

  @override
  String get cloudChatInterruptedImage => '中断的图片请求已安全保存。重试即可查看结果。';

  @override
  String get cloudChatInterruptedMessage => '中断的消息已安全保存。重试即可查看结果。';

  @override
  String get cloudChatModelCannotViewImages => '发送此附件前，请选择一个能识别图片的模型。';

  @override
  String get cloudChatImageGenerationUnavailable => '此服务未配置图片生成功能。';

  @override
  String get cloudChatUseBankedResetTitle => '要使用一次储备的重置吗？';

  @override
  String get cloudChatUseBankedResetBody =>
      '你的 5 小时额度和每周额度将立即重新计算，本周也将从今天重新开始。';

  @override
  String get cloudChatUseReset => '使用重置';

  @override
  String get cloudChatLimitFreesSoon => '额度很快就会恢复。';

  @override
  String get cloudChatResetsNow => '额度现在已重置。';

  @override
  String get cloudChatResetsTomorrow => '额度将于明天重置。';

  @override
  String cloudChatResetsInDays(int days) {
    return '额度将于 $days 天后重置。';
  }

  @override
  String cloudChatResetsOn(String date) {
    return '额度将于 $date 重置。';
  }

  @override
  String get cloudChatResetsInAMoment => '额度马上就会重置。';

  @override
  String cloudChatResetsInMinutes(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: '额度将于 $minutes 分钟后重置。',
    );
    return '$_temp0';
  }

  @override
  String cloudChatResetsInHours(int hours) {
    String _temp0 = intl.Intl.pluralLogic(
      hours,
      locale: localeName,
      other: '额度将于 $hours 小时后重置。',
    );
    return '$_temp0';
  }

  @override
  String get cloudChatUsageLimitReached => '你已达到用量上限';

  @override
  String get cloudChatRetryUsage => '重新加载用量';

  @override
  String cloudChatUseBankedReset(int count) {
    return '使用储备的重置（剩余 $count 次）';
  }

  @override
  String get cloudChatPickerFailed => '无法打开选择器，请重试。';

  @override
  String get cloudChatModel => '模型';

  @override
  String get cloudChatShareLink => '分享链接';

  @override
  String get cloudChatTaskPrompt => '想让 DJL 做什么？';

  @override
  String get cloudChatHowCanIHelp => '有什么可以帮你？';

  @override
  String get cloudChatTaskHint => '开始一个任务，完成后再回来查看结果。';

  @override
  String cloudChatStepProgress(String step, String total) {
    return '第 $step 步，共 $total 步';
  }

  @override
  String get cloudChatRetry => '重试';

  @override
  String get cloudChatRetryDraft => '重试草稿';

  @override
  String get cloudChatRetryModelChoice => '重新加载模型选择';

  @override
  String get cloudChatMessageHint => '给 DJL 发消息';

  @override
  String get cloudChatAttachTooltip => '添加文件或图片';

  @override
  String get cloudChatCreateImage => '生成图片';

  @override
  String get cloudChatChooseFile => '选择文件';

  @override
  String get cloudChatPhotoLibrary => '照片图库';

  @override
  String get cloudChatCamera => '相机';

  @override
  String get cloudChatTaskMode => '任务模式';

  @override
  String get cloudChatTask => '任务';

  @override
  String get cloudChatStopDictation => '停止听写';

  @override
  String get cloudChatStartDictation => '开始听写';

  @override
  String get cloudChatStopResponse => '停止回复';

  @override
  String get cloudChatSendMessage => '发送消息';

  @override
  String get cloudChatEditMessage => '编辑消息';

  @override
  String get cloudChatSend => '发送';

  @override
  String get cloudChatDisableWordWrap => '关闭自动换行';

  @override
  String get cloudChatEnableWordWrap => '开启自动换行';

  @override
  String get cloudChatCopied => '已复制';

  @override
  String get cloudChatCopyCode => '复制代码';

  @override
  String get cloudChatCodeLabel => '代码';

  @override
  String get cloudChatEdit => '编辑';

  @override
  String get cloudChatPreviousBranch => '上一个版本';

  @override
  String get cloudChatNextBranch => '下一个版本';

  @override
  String get cloudChatCopyMessage => '复制消息';

  @override
  String get cloudChatRegenerateReply => '重新生成回复';

  @override
  String get cloudChatStopReading => '停止朗读';

  @override
  String get cloudChatReadAloud => '朗读';

  @override
  String get cloudChatReportAnswer => '举报此回复';

  @override
  String cloudChatToolResult(String name, String status) {
    return '$name · $status';
  }

  @override
  String get cloudChatToolFailed => '失败';

  @override
  String get cloudChatToolDone => '完成';

  @override
  String get cloudChatNeedsNewerVersion => '此消息包含需要新版本才能显示的内容。';

  @override
  String get cloudChatImageUnavailableRetry => '图片不可用 · 重试';

  @override
  String get cloudChatConversationImage => '对话图片';

  @override
  String get cloudChatImageDisplayFailed => '无法显示这张图片。';

  @override
  String get cloudChatShareFailed => '无法打开分享，请重试。';

  @override
  String get cloudChatShareLinkCreated => '分享链接已创建';

  @override
  String get cloudChatShareLinkBody => '任何拿到链接的人都可以查看此对话的当前内容。之后发送的消息不会被分享。';

  @override
  String get cloudChatCopyLink => '复制链接';

  @override
  String get cloudChatShare => '分享';

  @override
  String get conversationsPinned => '已置顶';

  @override
  String get conversationsPinnedEmpty => '长按对话即可置顶。';

  @override
  String get conversationsRecentEmpty => '你的对话会显示在这里。';

  @override
  String get conversationsCloudConversationHint => 'Cloud 对话';

  @override
  String get conversationsChat => '对话';

  @override
  String get conversationsSearchChats => '搜索对话';

  @override
  String get conversationsRemote => '远程';

  @override
  String get conversationsRecentChats => '最近对话';

  @override
  String get conversationsLoadMore => '加载更多';

  @override
  String get conversationsSettings => '设置';

  @override
  String get conversationsArchivedChats => '已归档的对话';

  @override
  String get conversationsRestore => '恢复';

  @override
  String get conversationsNoArchivedChats => '没有已归档的对话';

  @override
  String get conversationsPin => '置顶';

  @override
  String get conversationsUnpin => '取消置顶';

  @override
  String get conversationsRename => '重命名';

  @override
  String get conversationsArchive => '归档';

  @override
  String get conversationsDelete => '删除';

  @override
  String get conversationsDeleteChatQuestion => '要删除此对话吗？';

  @override
  String get plansCompleted => '已完成';

  @override
  String get plansInProgress => '进行中';

  @override
  String get plansPending => '待处理';

  @override
  String get plansOpenActivePlan => '打开当前计划';

  @override
  String get plansPlan => '计划';

  @override
  String plansStepOf(int current, int total) {
    return '第 $current 步，共 $total 步';
  }

  @override
  String plansStepFraction(int current, int total) {
    return '第 $current/$total 步';
  }

  @override
  String plansStatusValue(String status, String position) {
    return '$status，$position';
  }

  @override
  String get plansImage => '图片';

  @override
  String get plansActivePlan => '当前计划';

  @override
  String get plansDone => '完成';

  @override
  String get plansNoLongerAvailable => '此计划已不可用。';

  @override
  String get plansProposedPlan => '建议的计划';

  @override
  String get plansCollapsePlan => '收起计划';

  @override
  String get plansExpandPlan => '展开计划';

  @override
  String get plansCollapse => '收起';

  @override
  String get plansExpand => '展开';

  @override
  String get plansStarting => '正在开始…';

  @override
  String get plansImplement => '开始实施';

  @override
  String get plansNextStepQuestion => '接下来要让 Codex 做什么？';

  @override
  String get plansNextStepHeader => '下一步';

  @override
  String get voiceAllowMicrophone => '请在设备设置中允许使用麦克风和语音识别，以便听写。';

  @override
  String get voiceDictationUnavailable => '此语言或设备不支持本地听写。你仍然可以手动输入消息。';

  @override
  String get voiceSpeechAccessRequired =>
      '请在设备设置中允许使用麦克风和语音识别，并确保你的语言支持本地语音识别。';

  @override
  String get voiceInputUnavailable => '语音输入不可用。你仍然可以手动输入消息。';

  @override
  String get voiceStopFailed => '无法停止语音输入。';

  @override
  String get voicePlaybackUnavailable => '此设备无法朗读。';

  @override
  String get voiceStopUnclean => '语音未能正常停止。请先关闭此页面再继续。';

  @override
  String get goalsStatusActive => '进行中';

  @override
  String get goalsStatusPaused => '已暂停';

  @override
  String get goalsStatusBlocked => '受阻';

  @override
  String get goalsStatusUsageLimited => '已达用量上限';

  @override
  String get goalsStatusBudgetLimited => '已达预算上限';

  @override
  String get goalsStatusComplete => '已完成';

  @override
  String goalsTokenUsage(String used, String budget) {
    return '$used / $budget Token';
  }

  @override
  String get goalsUnsupported => '当前运行环境不支持目标。请在你的电脑上更新 Codex 并开启目标功能。';

  @override
  String get goalsEphemeral => '目标需要已保存的对话，而这是一个临时对话。';

  @override
  String get goalsDesktopChanged => '已连接的电脑已变化，请重新打开此目标。';

  @override
  String get goalsOtherChatGoal => '运行环境返回了另一个对话的目标。';

  @override
  String get goalsBudgetInvalid => 'Token 预算必须是正整数。';

  @override
  String get goalsUnexpectedResponse => '运行环境返回了意外的目标响应。';

  @override
  String get goalsReconnect => '请重新连接电脑，再管理此目标。';

  @override
  String get goalsDescribeFirst => '请先描述目标。';

  @override
  String get goalsReplaceTitle => '替换当前目标？';

  @override
  String get goalsReplaceBody => '这个目标尚未完成。替换后会开始一个新目标，并重新计算用量。';

  @override
  String get goalsReplaceAction => '替换目标';

  @override
  String get goalsClearTitle => '清除此目标？';

  @override
  String get goalsClearBody => '电脑端将停止推进这个目标，并清除它的进度记录。';

  @override
  String get goalsClearAction => '清除目标';

  @override
  String get goalsTitle => '目标';

  @override
  String get goalsReload => '重新加载目标';

  @override
  String get goalsShowingLastKnown => '正在显示最近一次获取的目标。重新连接后即可管理。';

  @override
  String get goalsNewGoal => '新目标';

  @override
  String get goalsEditGoal => '编辑目标';

  @override
  String get goalsDescribeHint => '描述想要的结果、如何验证，以及哪些地方不能退步。';

  @override
  String get goalsObjective => '目标内容';

  @override
  String get goalsBudgetLabel => 'Token 预算（可选）';

  @override
  String get goalsBudgetHelper => '留空表示不设 Token 预算。';

  @override
  String get goalsStart => '开始目标';

  @override
  String get goalsSave => '保存目标';

  @override
  String get goalsCancelEditing => '取消编辑';

  @override
  String goalsTokensRemaining(String tokens) {
    return '剩余 $tokens Token';
  }

  @override
  String get goalsActiveExplainer => '对话空闲时，电脑端会继续推进这个目标，直到完成、暂停或达到上限。';

  @override
  String get goalsPause => '暂停目标';

  @override
  String get goalsResume => '继续目标';

  @override
  String get goalsEditObjective => '编辑目标内容';

  @override
  String get groupsKindSpreadsheet => '表格';

  @override
  String get groupsKindText => '文本';

  @override
  String get groupsKindArchive => '压缩包';

  @override
  String get groupsKindImage => '图片';

  @override
  String get groupsKindVideo => '视频';

  @override
  String get groupsKindAudio => '音频';

  @override
  String get groupsKindFile => '文件';

  @override
  String get groupsMacUnreachable => '无法连接你的电脑，请重试。';

  @override
  String get groupsCreateFailed => '无法创建群聊，请重试。';

  @override
  String get groupsNewGroup => '新建群聊';

  @override
  String get groupsChooseMembers => '选择要加入群聊的成员。';

  @override
  String get groupsNameOptional => '名称（可选）';

  @override
  String get groupsCreateGroup => '创建群聊';

  @override
  String groupsCreateGroupWith(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '创建群聊（$count 个智能体）',
    );
    return '$_temp0';
  }

  @override
  String get groupsSignInOnMac => '请先在电脑上登录后再使用';

  @override
  String get groupsUpdateMacTitle => '请更新电脑上的 DJL';

  @override
  String get groupsUpdateMacBody => '群聊需要电脑上安装最新版 DJL。请先在电脑上更新，然后再回来。';

  @override
  String get groupsConnectMacTitle => '连接你的电脑';

  @override
  String get groupsConnectMacBody => '群聊保存在你的电脑上，连接后就会显示在这里。';

  @override
  String get groupsLoadFailed => '无法加载你的群聊';

  @override
  String get groupsEmptyTitle => '把你的智能体拉进同一个群聊';

  @override
  String get groupsEmptyBody => '只需提问一次，Claude、Codex 和其他智能体就会一起回复。';

  @override
  String groupsMemberWriting(String name) {
    return '$name 正在输入';
  }

  @override
  String groupsAgentsWriting(int count) {
    return '$count 个智能体正在输入';
  }

  @override
  String get groupsPausedWaiting => '已暂停，等你决定';

  @override
  String groupsAgentCount(int count) {
    return '$count 个智能体';
  }

  @override
  String get groupsMacDidNotKeepFile => '你的电脑没有保存这个文件。';

  @override
  String get groupsFileStillSending => '这个文件仍在发送中。';

  @override
  String get groupsMacTimeout => '你的电脑没有及时响应。请确认电脑上的 DJL 已打开。';

  @override
  String get groupsMacNotConnected => '你的电脑当前未连接。';

  @override
  String groupsRemoveAttachment(String name) {
    return '移除“$name”';
  }

  @override
  String get groupsSendingFiles => '正在发送文件';

  @override
  String groupsImageNamed(String name) {
    return '图片 $name';
  }

  @override
  String get groupsAttach => '添加附件';

  @override
  String get groupsPhotos => '照片';

  @override
  String get groupsFiles => '文件';

  @override
  String groupsFileUnsupported(String name) {
    return '无法发送“$name”。支持照片、PDF、Word、Excel、PowerPoint、文本和代码文件。';
  }

  @override
  String groupsFileTooLarge(String name, String size) {
    return '“$name”超过了 $size。';
  }

  @override
  String groupsTooManyFiles(int count) {
    return '每条消息最多可附带 $count 个文件。';
  }

  @override
  String get groupsOpenFailed => '无法打开，请重试。';

  @override
  String get groupsAskEveryoneTitle => '要问所有人吗？';

  @override
  String groupsAskEveryoneBody(int count) {
    return '全部 $count 个智能体都会回复这条消息。';
  }

  @override
  String get groupsDontAskAgain => '不再询问';

  @override
  String get groupsAskEveryone => '问所有人';

  @override
  String get groupsGroupGone => '这个群聊已不在你的电脑上。';

  @override
  String groupsSayHelloPrompt(String everyone) {
    return '$everyone 用一句话打个招呼。';
  }

  @override
  String get groupsReconnectingToMac => '正在重新连接你的电脑…';

  @override
  String groupsHeaderLabel(String name, int count) {
    return '$name，$count 个智能体';
  }

  @override
  String get groupsMembers => '成员';

  @override
  String get groupsYou => '你';

  @override
  String get groupsCouldNotReply => '未能回复';

  @override
  String get groupsNothingToAdd => '没有要补充的';

  @override
  String get groupsImageOnMac => '图片保存在你的电脑上';

  @override
  String get groupsRemovedAgent => '已移除的智能体';

  @override
  String get groupsWaitingTurn => '正在排队';

  @override
  String get groupsWriting => '正在输入';

  @override
  String get groupsAttachTooltip => '添加文件或照片';

  @override
  String get groupsMentionAgent => '提及智能体';

  @override
  String get groupsMessageHint => '消息';

  @override
  String get groupsStopAgents => '停止智能体';

  @override
  String get groupsEveryone => '所有人';

  @override
  String get groupsPausedTitle => '智能体已暂停';

  @override
  String get groupsPausedBody => '它们已经互相讨论了一段时间，还有话要说。';

  @override
  String get groupsEndItHere => '到此为止';

  @override
  String get groupsLetThemContinue => '让它们继续';

  @override
  String get groupsOfflineHint => '连接电脑后，消息会显示在这里。';

  @override
  String get groupsLoadingMessages => '正在加载消息';

  @override
  String get groupsEveryoneIsHere => '大家都到齐了';

  @override
  String get groupsEmptyChatHint => '输入 @ 选择由谁回复。你的第一条消息会发给所有人。';

  @override
  String get groupsAskEveryoneToSayHello => '请大家打个招呼';

  @override
  String get groupsManageOnMac => '请在电脑上的 DJL 中添加或移除智能体。';

  @override
  String get groupsReady => '就绪';

  @override
  String get groupsStop => '停止';

  @override
  String get guardianLiveReason => '只有在实时会话中才能批准重试。';

  @override
  String get guardianExpiredReason => '此重试已不可用。请等待 Codex 再次请求该操作。';

  @override
  String get guardianDesktopReason => '请在 Codex 桌面端批准此重试。';

  @override
  String get guardianUnsafeReason => '此操作无法在这里安全重试，请在 Codex 中批准。';

  @override
  String get guardianSubmittedReason => '已提交重试批准。再次尝试前请先在 Codex 中确认。';

  @override
  String get guardianUncertainReason => '重试批准可能没有送达 Codex。再次尝试前请先在 Codex 中确认。';

  @override
  String get guardianRequestedAction => '请求的操作';

  @override
  String get guardianRunCommand => '运行命令';

  @override
  String get guardianApplyFileChanges => '应用文件改动';

  @override
  String guardianEditFile(String file) {
    return '编辑 $file';
  }

  @override
  String guardianEditFiles(int count, String files) {
    return '编辑 $count 个文件：$files';
  }

  @override
  String get guardianAccessNetwork => '访问网络';

  @override
  String guardianAccessHost(String host) {
    return '访问 $host';
  }

  @override
  String get guardianRequestPermissions => '请求更多权限';

  @override
  String get guardianRequestNetwork => '请求网络权限';

  @override
  String get guardianRequestFileAccess => '请求文件访问权限';

  @override
  String get guardianRequestNetworkAndFileAccess => '请求网络和文件访问权限';

  @override
  String get guardianReviewing => '正在审查';

  @override
  String get guardianApproved => '已批准';

  @override
  String get guardianDenied => '已拒绝';

  @override
  String get guardianTimedOut => '已超时';

  @override
  String get guardianStopped => '已停止';

  @override
  String guardianUpdatedStatus(String status) {
    return '已更新（$status）';
  }

  @override
  String get guardianDetailsUnavailable => '无法获取审查详情。';

  @override
  String guardianAutoReviewTitle(String status) {
    return '自动审查 · $status';
  }

  @override
  String get guardianRiskLow => '低风险';

  @override
  String get guardianRiskMedium => '中风险';

  @override
  String get guardianRiskHigh => '高风险';

  @override
  String guardianRiskOther(String level) {
    return '$level 风险';
  }

  @override
  String guardianAuthorization(String value) {
    return '授权：$value';
  }

  @override
  String get guardianApprovalRecorded => '已记录批准；重试时仍会再次审查';

  @override
  String get guardianSubmittingApproval => '正在提交重试批准…';

  @override
  String get guardianApproveOneRetry => '批准重试一次';

  @override
  String get subagentsSubagent => '子智能体';

  @override
  String get subagentsSpawnAgent => '创建智能体';

  @override
  String get subagentsWaitForAgents => '等待智能体';

  @override
  String get subagentsUpdateAgent => '更新智能体';

  @override
  String get subagentsResumeAgent => '恢复智能体';

  @override
  String get subagentsCloseAgent => '关闭智能体';

  @override
  String get subagentsActivity => '子智能体活动';

  @override
  String get subagentsMetadataUnavailable => '无法获取子智能体信息';

  @override
  String get activityCommand => '命令';

  @override
  String get activityFileChanges => '文件改动';

  @override
  String activityFilesChanged(int count) {
    return '$count 个文件有改动';
  }

  @override
  String get activityToolActivity => '工具活动';

  @override
  String get activityReadFile => '读取文件';

  @override
  String activityReadValue(String value) {
    return '读取 $value';
  }

  @override
  String get activitySearchFiles => '搜索文件';

  @override
  String activitySearchValue(String value) {
    return '搜索 $value';
  }

  @override
  String get activityListFiles => '列出文件';

  @override
  String activityListFilesValue(String value) {
    return '列出文件 $value';
  }

  @override
  String get statusTaskStatus => '任务状态';

  @override
  String get statusAllowed => '这台设备已允许显示任务状态。';

  @override
  String get statusDenied => '请在设备设置中允许显示本地任务状态。不开启也能正常对话。';

  @override
  String get statusUnsupported => '这台设备不支持任务状态。';

  @override
  String get statusChecking => '正在检查设备权限…';

  @override
  String get statusEnable => '开启';

  @override
  String get statusRefresh => '刷新任务状态';

  @override
  String get statusSystemSettings => '打开设置';

  @override
  String pairingStateLabel(String state) {
    String _temp0 = intl.Intl.selectLogic(state, {
      'disconnected': '未连接',
      'resolving': '正在查找',
      'connecting': '正在连接',
      'connected': '已连接',
      'offline': '电脑离线',
      'suspended': '已暂停',
      'other': '$state',
    });
    return '$_temp0';
  }

  @override
  String get settingsLanguage => '语言';

  @override
  String get settingsLanguageSystem => '跟随系统';

  @override
  String get workspaceUndoNoExactPatch => '没有记录到完整、准确的改动，无法撤销。';

  @override
  String get workspaceUndoRenames => '重命名无法在这里撤销。';

  @override
  String get workspaceUndoBinary => '二进制文件、重命名、权限或符号链接的改动无法在这里撤销。';

  @override
  String get aboutIntro =>
      'DJL 在**你自己的电脑**上运行你的 AI 智能体（Claude、Codex、Cursor、Gemini 等）。这部手机是它的遥控器。';

  @override
  String get aboutIntroNote =>
      '你的项目、文件和智能体会话都保留在你的电脑上。本应用的部分版本还可以使用 DJL Cloud，这是一项拥有独立账号的托管聊天服务。';

  @override
  String get aboutRouteTitle => '工作原理';

  @override
  String get aboutRoutePhone => '这部手机';

  @override
  String get aboutRouteRelay => 'DJL 中继';

  @override
  String get aboutRouteBridge => '电脑上的 DJL 桥接';

  @override
  String get aboutRouteServer => 'DJL 服务';

  @override
  String get aboutRouteAgents => '电脑上的智能体 CLI';

  @override
  String get aboutRouteViaEncrypted => '端到端加密';

  @override
  String get aboutRouteViaLocal => '在你的电脑上';

  @override
  String aboutRouteHopLabel(String from, String to, String via) {
    return '$from 到 $to，$via';
  }

  @override
  String get aboutRouteNote =>
      '消息始终经由中继传送（默认是 `api.slcor.com`，除非你的电脑指定了其他中继），从不经过你的局域网。随后，你的电脑会把提示发送给每个智能体所使用的 AI 服务商，并受该服务商的条款约束。';

  @override
  String get aboutPairingTitle => '配对';

  @override
  String get aboutPairingQr =>
      '电脑上的二维码包含中继地址、随机会话 ID、电脑的公钥和一次性**配对密钥**，五分钟后失效。';

  @override
  String get aboutPairingSecret =>
      '配对密钥从不发送给中继，也从不保存。手机和电脑都会证明自己知道这个密钥，因此中继无法配对它自己的设备，也无法替换成它自己的密钥。';

  @override
  String get aboutPairingCode =>
      '你也可以改为输入十位字符的配对码，它会经过 PBKDF2（100,000 轮）强化。中继只保存由它派生出的查询码。';

  @override
  String get aboutPairingTrust =>
      '配对后，两台设备会记住彼此的公开身份，之后无需再次扫码即可重新连接，直到你重置配对。一台电脑同一时间只信任一部手机。';

  @override
  String get aboutEncryptionTitle => '端到端加密';

  @override
  String get aboutSpecKeyExchange => '密钥交换';

  @override
  String get aboutSpecKeyExchangeValue => 'X25519，每次会话使用新密钥';

  @override
  String get aboutSpecIdentity => '身份';

  @override
  String get aboutSpecIdentityValue => 'Ed25519 签名';

  @override
  String get aboutSpecKeys => '密钥';

  @override
  String get aboutSpecKeysValue => 'HKDF-SHA256，每个方向一把密钥';

  @override
  String get aboutSpecCipher => '加密算法';

  @override
  String get aboutSpecReplay => '防重放';

  @override
  String get aboutSpecReplayValue => '计数器；重放或乱序的消息会被拒绝';

  @override
  String get aboutRelayTitle => '中继能看到什么';

  @override
  String get aboutRelayIntro =>
      '中继只负责转发加密消息。它无法读取提示、回答、文件、图片、语音、终端输出、Git 数据或审批，也不会保存你的对话。它能看到：';

  @override
  String get aboutRelaySeesDevices => '设备 ID 和公开身份密钥';

  @override
  String get aboutRelaySeesName => '你电脑的显示名称';

  @override
  String get aboutRelaySeesIp => 'IP 地址';

  @override
  String get aboutRelaySeesTraffic => '消息大小和时间';

  @override
  String get aboutRelaySeesPresence => '每台设备何时在线或离线，以及配对何时过期';

  @override
  String get aboutRelaySeesPushTokens => '推送令牌（Apple 或 Google）';

  @override
  String get aboutRelaySeesPushRouting => '用于通知的对话和轮次 ID，以及任务是否完成、失败或需要你回答';

  @override
  String get aboutRelaySeesRateLimits => '限流事件';

  @override
  String aboutRelayHosting(String hosting) {
    return '中继运行位置：$hosting';
  }

  @override
  String get aboutNotificationsTitle => '通知';

  @override
  String get aboutNotificationsBody =>
      '当任务完成或智能体需要你回答时，你会收到一条通用通知，例如“DJL 任务已完成”，其中不含提示或回答。对于已配对的电脑，这部手机会通过加密通道把推送令牌交给电脑，再由中继通过 Apple 或 Google 发送通知。对于 DJL Cloud，则由 DJL Cloud 发送。';

  @override
  String get aboutCloudTitle => 'DJL Cloud';

  @override
  String get aboutCloudBody =>
      'DJL Cloud 是一项独立的托管服务，拥有自己的账号（可使用 Apple、Google 或邮箱登录）。Cloud 对话、文件和用量存储在 DJL 服务器上，传输过程中加密，但不是端到端加密，并会转发给回答问题的模型服务商。已删除的对话和账号会在 30 天后清除。如果没有设备开启通知，DJL Cloud 可能会在任务完成时给你发邮件。';

  @override
  String get aboutReportsTitle => '举报回答';

  @override
  String get aboutReportsBody =>
      '当你举报一条回答时，回答文本（最多 20,000 个字符）、智能体名称、你的理由和备注会发送到 DJL Cloud 进行审核。这也包括来自你自己电脑的回答，而且无需账号。没有账号时，系统会使用你 IP 地址的哈希值来限制可发送的举报数量。';

  @override
  String get aboutPhoneTitle => '在这部手机上';

  @override
  String get aboutPhoneKeys => '密钥和已配对电脑的信息保存在系统的安全存储中。';

  @override
  String get aboutPhoneCache => '聊天记录缓存使用 AES-256-GCM 加密，其密钥保存在该安全存储中。';

  @override
  String get aboutPhoneVoice => '语音输入使用手机自带的语音识别。';

  @override
  String get aboutPhoneNoAnalytics => '本应用没有分析统计、广告或崩溃报告。';

  @override
  String get aboutGroupsTitle => '群聊和访客';

  @override
  String get aboutGroupsBody =>
      '群聊和其他对话一样在你的电脑上运行。你邀请的访客用五分钟有效的邀请码，从他们自己的 DJL 手机应用加入一个群聊，并通过他们自己到你电脑的加密会话连接。访客只能看到这个群聊，看不到你的其他对话、文件或设置，智能体也会把他们的消息当作访客消息处理。';

  @override
  String legalEffective(String date) {
    return '生效日期：$date';
  }

  @override
  String legalOperator(String name, String address) {
    return 'DJL 由 $name（$address）提供。';
  }

  @override
  String get legalPrivacyScopeTitle => '本政策适用范围';

  @override
  String get legalPrivacyScopeBody =>
      '本政策适用于 DJL 桌面应用、这款手机应用、DJL 中继和 DJL Cloud。';

  @override
  String get legalPrivacyComputerTitle => '在你的电脑上';

  @override
  String get legalPrivacyComputerBody =>
      '项目、文件、任务记录、终端输出、设置和服务商凭据都保留在你的电脑上。DJL 没有分析统计、使用跟踪或崩溃报告。\n\n桌面应用会自行建立以下连接：\n\n- 安装计数，每次安装一次：随机安装 ID、应用版本、操作系统、CPU 架构和更新渠道（Cloudflare 会记录国家/地区，并短暂使用 IP 地址）；\n- 更新检查，先访问阿里云 OSS，再访问 GitHub；\n- 开启远程访问时连接 DJL 中继；\n- DJL Cloud 可用性检查，以及登录后的账号状态；\n- 向 npm 和 Homebrew 检查服务商更新；\n- 从 Google 和 DuckDuckGo 获取链接图标。\n\n以下连接只在你使用相应功能时发生：AI 服务商、DJL Cloud 模型、语音听写（使用你自己的 Codex 登录，通过 ChatGPT 转写）、用量环、MultiPost（发往你已登录的平台）、插件、从 Hugging Face 和工具厂商下载，以及应用内浏览器。\n\n0.5.13 及更早版本曾向 PostHog 发送使用遥测，此功能现已移除。';

  @override
  String get legalPrivacyRelayTitle => '中继';

  @override
  String legalPrivacyRelayBody(String hosting) {
    return '你的手机与电脑之间的消息采用端到端加密。中继只负责转发，无法读取内容。\n\n中继能看到：设备 ID 和公开身份密钥、你电脑的显示名称、IP 地址、消息大小和时间、每台设备何时在线或离线以及配对何时过期、推送令牌、用于通知的对话和轮次 ID 及任务状态，以及限流事件。\n\n配对受一个中继永远拿不到的密钥保护，因此中继无法配对它自己的设备。\n\n中继运行位置：$hosting';
  }

  @override
  String get legalPrivacyNotificationsTitle => '通知';

  @override
  String get legalPrivacyNotificationsBody =>
      '当任务完成或智能体需要你回答时，你会收到一条通用通知，例如“DJL 任务已完成”，其中不含提示或回答。对于已配对的电脑，这部手机会通过加密通道把推送令牌交给电脑，再由中继通过 Apple（APNs）或 Google（FCM）发送通知。对于 DJL Cloud，则由 DJL Cloud 发送。';

  @override
  String get legalPrivacyCloudTitle => 'DJL Cloud';

  @override
  String get legalPrivacyCloudBody =>
      'DJL Cloud 会处理：\n\n- 账号信息：姓名、邮箱、账号 ID 和登录方式（密码只以哈希形式保存）；\n- 会话和设备信息：设备或浏览器标识、用户代理、登录 IP 地址和时间；\n- 内容：提示、上传的文件、回答和保存的对话；\n- 用量和账单：额度、订阅状态和交易参考号，付款由 Stripe 处理。\n\n提示和文件会发送给回答问题的模型服务商。';

  @override
  String get legalPrivacyReviewTitle => '人工审核与模型训练';

  @override
  String legalPrivacyReviewBody(String practice) {
    return '$practice';
  }

  @override
  String get legalPrivacySharingTitle => '信息共享';

  @override
  String legalPrivacySharingBody(String processors, String countries) {
    return '信息会共享给提供你所用功能所需的服务商：$processors。你通过链接分享的内容，任何拥有该链接的人都能看到。法律要求时，DJL 可能会披露信息。DJL 不对数据存储位置作任何承诺。处理所在国家/地区：$countries';
  }

  @override
  String get legalPrivacyReportsTitle => '举报回答';

  @override
  String get legalPrivacyReportsBody =>
      '当你举报一条回答时，回答文本（最多 20,000 个字符）、智能体名称、你的理由和备注会发送到 DJL Cloud 进行审核。这也包括来自你自己电脑的回答，而且无需账号。没有账号时，系统会使用你 IP 地址的哈希值来限制可发送的举报数量。';

  @override
  String get legalPrivacyRetentionTitle => '保留与删除';

  @override
  String legalPrivacyRetentionBody(String retention) {
    return '已删除的 DJL Cloud 账号会立即停用并退出登录，30 天后清除；账务记录会匿名化而不是清除。已删除的对话会在 30 天后清除。其他信息：$retention';
  }

  @override
  String get legalPrivacyChoicesTitle => '你的选择';

  @override
  String legalPrivacyChoicesBody(String process) {
    return '- 在桌面应用的“设置 → 远程”中关闭远程访问。\n- 在桌面应用上重置受信任的手机。\n- 在“设置 → 账号”中删除 DJL Cloud 账号。\n- 隐私请求：$process\n- 联系 `support@slcor.com`。';
  }

  @override
  String get legalPrivacyChildrenTitle => '儿童';

  @override
  String get legalPrivacyChildrenBody => 'DJL Cloud 面向年满 18 岁的成年人。';

  @override
  String get legalPrivacyChangesTitle => '变更与联系';

  @override
  String get legalPrivacyChangesBody =>
      '如有重大变更，会在需要时通知。如有疑问：`support@slcor.com`。';

  @override
  String get legalTermsScopeTitle => '本条款适用范围';

  @override
  String get legalTermsScopeBody =>
      '本条款适用于 DJL 桌面应用、这款手机应用、DJL 中继和 DJL Cloud。应用的源代码以 MIT 许可证发布。该许可证约束代码，本条款约束 DJL 运营的服务。';

  @override
  String get legalTermsAgentsTitle => '你的智能体';

  @override
  String get legalTermsAgentsBody =>
      '智能体使用你自己的服务商账号在你的电脑上运行，并受这些服务商的条款约束。它们可以在你打开的项目中读取和修改文件、运行命令。批准之前请先检查它们的提议。你要对你让它们做的事负责。';

  @override
  String get legalTermsRelayTitle => '中继';

  @override
  String get legalTermsRelayBody =>
      '中继用于连接你的设备，按现状提供。消息大小和频率有限制，为制止滥用，会话可能被撤销。';

  @override
  String get legalTermsAccountTitle => '你的 DJL Cloud 账号';

  @override
  String get legalTermsAccountBody =>
      '使用 DJL Cloud 须年满 18 岁并具备接受本条款的法律能力。请保持账号信息准确，并妥善保管登录凭据。如果你认为账号已被盗用，请联系 `support@slcor.com`。';

  @override
  String get legalTermsContentTitle => '你的内容与 AI 回答';

  @override
  String get legalTermsContentBody =>
      '你保留对所提交内容的权利，并授权 DJL 及提供你所用功能所需的服务商为此目的处理这些内容。AI 回答可能不准确或不完整，依赖之前请先核实。DJL 不提供专业的法律、医疗或财务建议。请勿提交密码、银行卡号或政府证件号码。\n\n请勿利用 DJL 违法或侵犯他人权利、传播恶意软件、未经授权访问、剥削儿童、威胁他人、干扰服务安全，或规避账号限制、用量限制或付款。';

  @override
  String get legalTermsBillingTitle => '套餐、额度与付款';

  @override
  String legalTermsBillingBody(String billing) {
    return '月度套餐会自动续订，直到你在账单门户中取消。价格、包含的额度和税费会在结账前显示。额度用于计量 DJL Cloud 用量，不是货币。删除账号不会取消订阅。$billing';
  }

  @override
  String get legalTermsClosureTitle => '关闭账号';

  @override
  String get legalTermsClosureBody =>
      '你可以在“设置 → 账号”中删除 DJL Cloud 账号。账号会立即停用，并在 30 天后清除。为处理滥用、欺诈、安全威胁或欠费，访问可能被暂停。';

  @override
  String get legalTermsDisputesTitle => '可用性与争议';

  @override
  String legalTermsDisputesBody(String law) {
    return '服务按现状提供。法律上不可排除的权利仍然有效。适用法律：$law。如有争议，请先联系 `support@slcor.com` 解决。';
  }

  @override
  String get legalTermsChangesTitle => '变更与联系';

  @override
  String get legalTermsChangesBody =>
      '本条款如有变更，会按要求通知。如有疑问：`support@slcor.com`。';

  @override
  String get supportIntro =>
      '如需 DJL 帮助，请给我们发邮件，或在 GitHub 上提交问题。安全问题请私下报告，切勿发在公开问题中。';

  @override
  String get supportEmailTitle => '发邮件给支持团队';

  @override
  String get supportEmailCopied => '没有打开邮件应用。已复制地址 support@slcor.com。';

  @override
  String get supportIssuesTitle => '在 GitHub 上报告问题';

  @override
  String get supportIssuesSubtitle => '问题是公开的，请勿包含隐私信息。';

  @override
  String get supportSecurityTitle => '私下报告安全问题';

  @override
  String get supportSecuritySubtitle => 'GitHub 私密漏洞报告';

  @override
  String get usageWindowFiveHours => '5 小时';

  @override
  String get usageWindowCurrent => '当前';

  @override
  String usageResetsInDaysHours(int days, int hours) {
    return '$days 天 $hours 小时后重置';
  }

  @override
  String usageResetsInHoursMinutes(int hours, int minutes) {
    return '$hours 小时 $minutes 分钟后重置';
  }

  @override
  String usageResetsInMinutes(int minutes) {
    return '$minutes 分钟后重置';
  }

  @override
  String get usageResetsSoon => '即将重置';

  @override
  String get usageMainAccount => '主账户';

  @override
  String get usageInUse => '使用中';

  @override
  String get usageStatusSignedIn => '已登录';

  @override
  String get usageStatusNotSignedIn => '未登录';

  @override
  String get usageStatusUnsupported => '不支持';

  @override
  String get usageStatusUnavailable => '不可用';

  @override
  String get usageNoLimitData => '未提供限额数据';

  @override
  String usageSource(String source) {
    return '用量来源：$source';
  }

  @override
  String usageCredits(String credits) {
    return '可用积分 $credits';
  }

  @override
  String get usageAccountsFooter => '你电脑上登录的所有 AI 订阅。';

  @override
  String get usageMakeActive => '设为使用中';

  @override
  String get usageSignInOnComputer => '在电脑上登录';

  @override
  String get usageFinishSignIn => '请在电脑上完成登录。';

  @override
  String get usageOpenOnComputerFailed => '无法在电脑上打开 DJL。请在电脑上打开 DJL 后登录。';

  @override
  String get usageMakeActiveFailed => '无法切换账户，请重试。';

  @override
  String get usageLineCredits => '额度';

  @override
  String get usageLineOnDemand => '按需用量';

  @override
  String get usageLineExtraUsage => '额外用量';

  @override
  String usageLineHours(String count) {
    return '$count 小时';
  }

  @override
  String usageLineDays(String count) {
    return '$count 天';
  }

  @override
  String usageLineRemaining(String amount) {
    return '剩余 $amount';
  }

  @override
  String usageLineOfRemaining(String amount, String total) {
    return '剩余 $amount（共 $total）';
  }

  @override
  String usageLineTokens(String count) {
    return '$count 个 token';
  }

  @override
  String usageLineSessions(String count) {
    return '最近 $count 个会话';
  }

  @override
  String get usageLineOneSession => '最近 1 个会话';

  @override
  String get desktopFeatureNeedsUpdate => '请更新电脑上的 DJL 后使用此功能';

  @override
  String composerPopupGroupSuggested(String provider) {
    return '适用于 $provider';
  }

  @override
  String get composerPopupGroupBuiltIn => '内置';

  @override
  String get composerPopupGroupClaude => 'Claude';

  @override
  String get composerPopupGroupCodex => 'Codex';

  @override
  String get composerPopupGroupShared => '共享';

  @override
  String get composerPopupGroupOtherSkills => '其他技能';

  @override
  String get composerPopupGroupAgents => '智能体';

  @override
  String get composerPopupGroupPlugins => '插件';

  @override
  String get composerPopupGroupMcp => 'MCP';

  @override
  String get composerPopupGroupServers => '服务器';

  @override
  String get composerPopupGroupSubagents => '子代理';

  @override
  String get composerPopupGroupFiles => '文件';

  @override
  String get composerPopupGroupCommands => '命令';

  @override
  String get composerPopupGroupModels => '模型';

  @override
  String get composerPopupSourcePlugin => '插件';

  @override
  String get composerPopupSourceProject => '项目';

  @override
  String get composerPopupSourcePersonal => '个人';

  @override
  String get composerPopupSourceSubagent => '委派给子代理';

  @override
  String get composerPopupTierApproveEach => '逐条批准';

  @override
  String get composerPopupTierFull => '完全';

  @override
  String get composerPopupTierReadOnly => '只读';

  @override
  String composerPopupMcpServerOf(String plugin) {
    return '$plugin MCP 服务器';
  }

  @override
  String get composerPopupCommandClear => '开始新对话';

  @override
  String get composerPopupCommandModel => '切换此对话的模型';

  @override
  String get composerPopupCommandPlan => '将此对话切换到计划模式';

  @override
  String get composerPopupCommandDefault => '切换回普通对话模式';

  @override
  String get composerPopupCommandFast => '开启或关闭快速模式';

  @override
  String get composerPopupCommandFork => '在新对话中继续';

  @override
  String get composerPopupLoading => '正在加载…';

  @override
  String get composerPopupEmpty => '没有匹配项';

  @override
  String get composerPopupError => '无法从电脑加载，轻点重试。';

  @override
  String get composerPopupSearchFiles => '输入以搜索文件';

  @override
  String get multipostMenuItem => '发布到社交平台';

  @override
  String get multipostTextHint => '想发布什么？';

  @override
  String get multipostAddVideo => '选择视频';

  @override
  String get multipostAccountsFrom => '账号来自';

  @override
  String multipostScheduledFor(String time) {
    return '将在 $time 发布。届时请保持电脑上的 DJL 打开。';
  }

  @override
  String get multipostScheduleInPast => '请选择将来的时间。';

  @override
  String multipostUploading(int percent) {
    return '正在上传 $percent%';
  }

  @override
  String get multipostCancelUpload => '取消上传';

  @override
  String get multipostConnectOnComputer => '请在电脑上连接账号';

  @override
  String get multipostConnectOnComputerBody => '在电脑上的 DJL 里登录你的社交账号，它们会显示在这里。';

  @override
  String get multipostOpenAccounts => '在电脑上打开';

  @override
  String get multipostFinishOnComputer => '请在电脑上完成';

  @override
  String get multipostOffline => '电脑离线了。发布需要电脑在线。';

  @override
  String get multipostDesktopClosed => '请在电脑上打开 DJL 后再发布。';

  @override
  String get multipostTooLarge => '这个文件超过 100 MB，请选一个小一点的。';

  @override
  String get multipostUnsupportedFile => '请选择图片或视频。';

  @override
  String get multipostHeicUnsupported => '这部手机无法发布这种图片格式，请选择 JPEG 或 PNG。';

  @override
  String multipostQueued(String name) {
    return '等待发布到 $name…';
  }

  @override
  String get multipostCheckAgain => '再检查一次';

  @override
  String get multipostWhyPermission => '这条帖子已不再有你的确认。请点重试。';

  @override
  String get multipostAutopilot => '自动发布';

  @override
  String multipostAutopilotTitle(String name) {
    return '为 $name 开启自动发布？';
  }

  @override
  String get multipostAutopilotBody => '你的智能体可以直接发布到这个账号，不用每次问你。';

  @override
  String multipostAutopilotDaily(int count) {
    return '每天最多 $count 条';
  }

  @override
  String get multipostAutopilotExpiry => '30 天后自动关闭';

  @override
  String get multipostAutopilotOnBadge => '自动发布已开启';

  @override
  String get multipostCardTitle => '准备发布';

  @override
  String get multipostCardPost => '发布';

  @override
  String get multipostCardWaiting => '在你点“发布”之前，不会发出任何内容。';

  @override
  String get multipostCardReviewOnComputer => '这条帖子有手机无法显示的内容。请在电脑上查看并发布。';

  @override
  String get multipostDraftChanged => '这条帖子在电脑上改过了，这是最新版本。';

  @override
  String get multipostDontPost => '不发布';

  @override
  String get multipostTryAgain => '重试';

  @override
  String get multipostNow => '现在';

  @override
  String get multipostTitle => '发布到社交平台';

  @override
  String get multipostAddMedia => '添加图片或视频';

  @override
  String get multipostPostTo => '发到';

  @override
  String get multipostResults => '发布结果';

  @override
  String get multipostPostNow => '立即发布';

  @override
  String get multipostSchedule => '定时发布';

  @override
  String multipostWarnTooLong(String name, int count) {
    return '对 $name 来说多了 $count 个字。请缩短一些，否则 $name 可能会截断。';
  }

  @override
  String multipostWarnTooManyTags(String name, int count) {
    return '$name 最多允许 $count 个话题标签。删掉几个，以免帖子被拒。';
  }

  @override
  String multipostSkippedNeedsVideo(String name) {
    return '已跳过 $name：它需要视频。';
  }

  @override
  String multipostSkippedNeedsMedia(String name) {
    return '已跳过 $name：它需要图片或视频。';
  }

  @override
  String multipostSkippedUnsupported(String name) {
    return '已跳过 $name：它只支持文章或播客，请使用高级编辑。';
  }

  @override
  String multipostPosting(String name) {
    return '正在发布到 $name…';
  }

  @override
  String multipostPosted(String name) {
    return '你的帖子已发布到 $name。';
  }

  @override
  String multipostScheduledLine(String name, String time) {
    return '已安排发布到 $name：$time。届时请保持 DJL 打开。';
  }

  @override
  String multipostNeedsYou(String name) {
    return '你的 $name 帖子需要你处理一下。';
  }

  @override
  String multipostFailed(String name) {
    return '没能发布到 $name。';
  }

  @override
  String multipostUndo(String name, int count) {
    return '$count 秒后发布到 $name…';
  }

  @override
  String multipostRetrying(String name, int count) {
    return '网络断开了。$count 秒后重新发布到 $name…';
  }

  @override
  String get multipostViewIt => '去看看';

  @override
  String get multipostWhyLimit => '这个账号今天的自动驾驶发布次数已用完。可以在“账号”里调高上限，或者明天再试。';

  @override
  String get multipostWhyAccount => '这个账号需要你重新登录。';

  @override
  String get multipostWhyConnection => '发布时 DJL 的网络断开了。检查一下网络，然后再试一次。';

  @override
  String get multipostWhyClosed => '帖子还没发完，发布窗口就关闭了。再试一次，并保持窗口打开。';

  @override
  String get multipostWhyMedia => '照片或视频没能添加上。再试一次，或者换一个文件。';

  @override
  String get multipostWhyUnknown => '发布时出了点问题。再试一次。';

  @override
  String get multipostAutopilotTurnOn => '开启自动发布';

  @override
  String get botsTab => '伙伴';

  @override
  String get botsPinned => '已置顶';

  @override
  String get botsYourTeam => '你的团队';

  @override
  String get botsHidden => '已隐藏的伙伴';

  @override
  String get botsWorking => '正在处理…';

  @override
  String get botsNeedsAnswer => '需要你的回答';

  @override
  String get botsFailed => '出了点问题';

  @override
  String get botsDone => '已完成';

  @override
  String get botsEmptyTitle => '还没有伙伴';

  @override
  String get botsEmptyBody => '在电脑上创建伙伴。';

  @override
  String get botsConnectBody => '伙伴保存在你的电脑上，连接后就会显示在这里。';

  @override
  String get botsLoadFailed => '无法加载你的伙伴';

  @override
  String get botsChat => '聊天';

  @override
  String botsHiddenCount(int count) {
    return '隐藏的伙伴 · $count';
  }

  @override
  String botsOpenSettings(String name) {
    return '$name 的设置';
  }

  @override
  String get botsPin => '置顶';

  @override
  String get botsUnpin => '取消置顶';

  @override
  String get botsHide => '隐藏';

  @override
  String get botsShow => '在列表中显示';

  @override
  String get botsProfile => '资料';

  @override
  String get botsName => '名字';

  @override
  String get botsNamePlaceholder => '给它起个名字';

  @override
  String get botsWhatItDoes => '它做什么';

  @override
  String get botsWhatItDoesPlaceholder => '一句话，例如“帮你查找并核实事实”';

  @override
  String get botsLook => '外观';

  @override
  String get botsEmoji => '表情';

  @override
  String get botsColor => '颜色';

  @override
  String botsMascot(String name) {
    return '$name吉祥物';
  }

  @override
  String get botsPersonality => '性格';

  @override
  String botsPersonalityHint(String name) {
    return '$name 是谁、怎么说话，以及绝不能做什么。';
  }

  @override
  String get botsPersonalityEmpty => '还没有性格。打开来写一个。';

  @override
  String get botsMemory => '记忆';

  @override
  String botsMemoryHint(String name) {
    return '$name 了解到的关于你的事。它会自己补充。';
  }

  @override
  String get botsMemoryEmpty => '还没有记住任何内容。';

  @override
  String get botsTidy => '每晚整理记忆';

  @override
  String botsTidyHint(String name) {
    return '$name 会在 3:00 合并重复内容、删除过时的行，从不添加新事实。';
  }

  @override
  String get botsAi => 'AI 模型';

  @override
  String get botsNoModel => '未设置';

  @override
  String get botsBehavior => '行为';

  @override
  String get botsAskBeforeActing => '执行前先询问';

  @override
  String botsAskBeforeActingHint(String name) {
    return '$name 在修改文件或运行命令前会先问你。对新聊天和它的例行任务生效。';
  }

  @override
  String get botsComputerUse => '电脑操作';

  @override
  String botsComputerUseHint(String name) {
    return '允许 $name 查看你的屏幕，并使用这台电脑上的应用和网站。';
  }

  @override
  String get botsVoice => '语音';

  @override
  String get botsReadAloud => '朗读回复';

  @override
  String botsReadAloudHint(String name) {
    return '你的电脑会朗读 $name 的回复。';
  }

  @override
  String get botsSpeed => '语速';

  @override
  String get botsRoutines => '例行任务';

  @override
  String botsRoutinesEmpty(String name) {
    return '$name 还没有例行任务。添加一个，让它按时工作。';
  }

  @override
  String get botsRoutineNew => '新建例行任务';

  @override
  String get botsRoutineScheduled => '已安排';

  @override
  String get botsRoutinePaused => '已暂停';

  @override
  String get botsRoutineRunNow => '立即运行';

  @override
  String get botsRoutineStarted => '已开始';

  @override
  String get botsRoutineDelete => '删除';

  @override
  String get botsRoutineDeleteTitle => '删除这个例行任务？';

  @override
  String botsRoutineDeleteBody(String name) {
    return '它将停止运行。$name 已发布的内容会保留在聊天中。';
  }

  @override
  String botsRoutineToggle(String name) {
    return '$name 按时运行';
  }

  @override
  String botsRoutineMore(String name) {
    return '$name 的更多操作';
  }

  @override
  String botsScheduleDaily(String time) {
    return '每天 $time';
  }

  @override
  String botsScheduleWeekdays(String time) {
    return '工作日 $time';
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
      other: '每 $count 小时',
      one: '每小时',
    );
    return '$_temp0';
  }

  @override
  String botsScheduleOnce(String date, String time) {
    return '$date $time';
  }

  @override
  String botsRoutineWhat(String name) {
    return '要让 $name 做什么？';
  }

  @override
  String get botsRoutinePlaceholder => '查看竞争对手的新闻，总结有哪些变化';

  @override
  String botsRoutineHint(String name) {
    return '$name 会按时自己完成，并把结果发到它的聊天里。';
  }

  @override
  String get botsRoutineSchedule => '时间安排';

  @override
  String get botsRoutineFrequency => '频率';

  @override
  String get botsRoutineOnce => '仅一次';

  @override
  String get botsRoutineDaily => '每天';

  @override
  String get botsRoutineWeekdays => '工作日';

  @override
  String get botsRoutineWeekly => '每周';

  @override
  String get botsRoutineEveryFew => '每隔几小时';

  @override
  String get botsRoutineTime => '时刻';

  @override
  String get botsRoutineDate => '日期';

  @override
  String get botsRoutineDay => '星期';

  @override
  String get botsRoutineHours => '两次运行间隔的小时数';

  @override
  String get botsRoutineFewerHours => '减少小时数';

  @override
  String get botsRoutineMoreHours => '增加小时数';

  @override
  String get botsRoutineClock => '时间以你电脑上的时钟为准。';

  @override
  String get botsRoutineCreate => '创建';

  @override
  String get botsRoutineCreateAnyway => '仍然创建';

  @override
  String get botsFullAccessTitle => '完全访问';

  @override
  String botsFullAccessBody(String name) {
    return '$name 不经询问就会执行，因此定时运行可以在无需逐步批准的情况下更改内容。';
  }

  @override
  String get botsSaved => '已保存';

  @override
  String get botsSave => '保存';

  @override
  String get botsMenuNewChatWith => '新聊天对象…';

  @override
  String get botsMenuShowHidden => '显示隐藏的伙伴';

  @override
  String get botsMenuHideHidden => '收起隐藏的伙伴';

  @override
  String get botsPickTitle => '开始聊天';

  @override
  String get botsClose => '关闭';

  @override
  String get botsTurnOn => '开启';

  @override
  String get botsMemoryChangedTitle => '打开后记忆已有变化。';

  @override
  String botsMemoryChangedBody(String name) {
    return '你编辑时 $name 写入了它的记忆。保存你的版本会替换它写的内容。';
  }

  @override
  String get botsMemoryOverwrite => '覆盖';

  @override
  String get botsMemoryKeepTheirs => '保留它的版本';

  @override
  String get botsMemorySaveFailed => '无法保存记忆，请重试。';

  @override
  String get botsRoutineIdeas => '灵感';

  @override
  String get botsRoutineIdeaSeoCheck => '每周 SEO 检查';

  @override
  String get botsRoutineIdeaSeoCheckPrompt =>
      '检查我网站的 SEO（网址在你的记忆里；没有的话先问我一次并记住）：页面标题、描述、各级标题、失效链接和加载慢的页面。最后按顺序给出最有帮助的三个修复。如果连接了 Semrush，再列出主要关键词的排名。';

  @override
  String get botsRoutineIdeaSalesDigest => '每日销售简报';

  @override
  String get botsRoutineIdeaSalesDigestPrompt =>
      '根据已连接的支付工具（Stripe、Square 或 PayPal）总结昨天的销售和收款。标出退款、失败的付款和任何异常，并与上周同一天对比。如果还没有连接，告诉我该连接哪一个。列出失败的付款，但绝不重试。';

  @override
  String get botsRoutineIdeaFollowUps => '跟进提醒';

  @override
  String get botsRoutineIdeaFollowUpsPrompt =>
      '列出我今天该回复的潜在客户和客户，并为每人起草一条简短消息。不要发送任何内容。';

  @override
  String get botsRoutineIdeaWeeklyPosts => '本周帖子灵感';

  @override
  String get botsRoutineIdeaWeeklyPostsPrompt =>
      '规划本周的社交媒体帖子：三个想法，每个都包含开头钩子、正文和最佳发布日。';

  @override
  String get botsRoutineIdeaCompetitors => '竞品观察';

  @override
  String get botsRoutineIdeaCompetitorsPrompt =>
      '查看竞争对手本周的网站、价格和公告有什么变化，告诉我哪些值得应对。竞争对手记在你的记忆里；没有的话先问我一次并记住。';

  @override
  String get botsRoutineIdeaReplaceTitle => '要替换你写的内容吗？';

  @override
  String get botsRoutineIdeaReplaceBody => '灵感的内容会取代你写的内容。';

  @override
  String get botsRoutineIdeaReplace => '替换';

  @override
  String get botsRoutineResultTitle => '最新结果';

  @override
  String get botsRoutineResultAttention => '需要查看';

  @override
  String get botsRoutineResultAlert => '警报';

  @override
  String botsRoutineResultUp(String label, String value, String percent) {
    return '$label $value，比上次增加 $percent';
  }

  @override
  String botsRoutineResultDown(String label, String value, String percent) {
    return '$label $value，比上次减少 $percent';
  }

  @override
  String botsRoutineResultSame(String label, String value) {
    return '$label $value，与上次相同';
  }

  @override
  String botsRoutineResultUpNoPercent(String label, String value) {
    return '$label $value，比上次增加';
  }

  @override
  String botsRoutineResultDownNoPercent(String label, String value) {
    return '$label $value，比上次减少';
  }

  @override
  String get botDraftsTitle => '伙伴草稿';

  @override
  String get botDraftApprove => '批准';

  @override
  String get botDraftEdit => '编辑';

  @override
  String get botDraftSkip => '跳过';

  @override
  String botDraftTo(String recipient) {
    return '收件人：$recipient';
  }

  @override
  String get botDraftKindEmail => '邮件';

  @override
  String get botDraftKindPost => '帖子';

  @override
  String get botDraftKindMessage => '消息';

  @override
  String get botDraftKindInvoice => '发票';

  @override
  String get botDraftKindOther => '其他';

  @override
  String get botDraftUnknownBot => '伙伴';

  @override
  String get botDraftEditTitle => '批准前编辑';

  @override
  String get botDraftEditHint => '伙伴会原样发送这段文字。';

  @override
  String get botDraftApproved => '已批准，伙伴现在会发送。';

  @override
  String get botDraftSkipped => '已跳过，伙伴不会发送。';

  @override
  String get botsBusinessProfile => '业务资料';

  @override
  String get botsBusinessIntro => '每个伙伴工作前都会先读这份资料，不用再问你网站和客户。';

  @override
  String get botsBusinessSite => '网站';

  @override
  String get botsBusinessWhat => '业务内容';

  @override
  String get botsBusinessProducts => '产品和价格';

  @override
  String get botsBusinessCustomers => '客户';

  @override
  String get botsBusinessCompetitors => '竞争对手';

  @override
  String get botsBusinessTone => '语气';

  @override
  String get botsBusinessNotes => '其他';

  @override
  String get botsBusinessSaved => '已保存。每个伙伴从下一条消息开始使用。';

  @override
  String get botsBusinessSaveFailed => '无法保存业务资料';

  @override
  String get botsBusinessLoadFailed => '无法读取业务资料';

  @override
  String desktopBotHandoffFrom(String name) {
    return '来自 $name';
  }

  @override
  String get botsNewBot => '新建伙伴';

  @override
  String get botsNewBotPick => '选一个起点';

  @override
  String get botsNewBotReview => '调整成你想要的样子';

  @override
  String get botsNewBotCreate => '创建伙伴';

  @override
  String get botsNewBotPlugins => '搭配使用效果最好';

  @override
  String get botsNewBotConnected => '已连接';

  @override
  String get botsNewBotRoutines => '设置这些例行任务';

  @override
  String get botsNewBotRoutinesHint => '它们按计划运行，并在伙伴的对话里发布结果。之后可以修改或暂停。';

  @override
  String get botsNewBotBack => '返回';

  @override
  String get botsNewBotConnect => '在电脑上连接';

  @override
  String get botsNewBotConnectOpened => '已在电脑上打开，请在那里连接。';

  @override
  String get botsNewBotConnectNoDesktop => '请在电脑上打开 DJL 来连接。';

  @override
  String botsNewBotCreated(String name) {
    return '$name 已准备好。';
  }

  @override
  String get botsEmptyBodyNew => '选一个模板，做出你的第一个。';

  @override
  String botsNewBotRoutinesFailed(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '有 $count 个例行任务没有设置成功，请在伙伴的例行任务里添加。',
      one: '有 $count 个例行任务没有设置成功，请在伙伴的例行任务里添加。',
    );
    return '$_temp0';
  }

  @override
  String get botsTemplateAssistantName => '助理';

  @override
  String get botsTemplateAssistantDescription => '日常帮忙：安排计划、写邮件、回答问题。';

  @override
  String get botsTemplateAssistantStarter1 => '帮我安排这一周';

  @override
  String get botsTemplateAssistantStarter2 => '给这封邮件写一个礼貌的回复';

  @override
  String get botsTemplateAssistantStarter3 => '用简单的话解释一下';

  @override
  String get botsTemplateResearcherName => '研究员';

  @override
  String get botsTemplateResearcherDescription => '查找并核实事实，并给出来源。';

  @override
  String get botsTemplateResearcherStarter1 => '这周 AI 有什么新变化？';

  @override
  String get botsTemplateResearcherStarter2 => '比较这三款产品';

  @override
  String get botsTemplateResearcherStarter3 => '为这个说法找来源';

  @override
  String get botsTemplateWriterName => '写手';

  @override
  String get botsTemplateWriterDescription => '起草并润色帖子、文章和文档。';

  @override
  String get botsTemplateWriterStarter1 => '为我的产品写一篇博客';

  @override
  String get botsTemplateWriterStarter2 => '把这段改得更短更清楚';

  @override
  String get botsTemplateWriterStarter3 => '把我的笔记整理成 Word 文档';

  @override
  String get botsTemplateDeveloperName => '开发者';

  @override
  String get botsTemplateDeveloperDescription => '写代码、修代码，并讲清楚改了什么。';

  @override
  String get botsTemplateDeveloperStarter1 => '修复这个错误';

  @override
  String get botsTemplateDeveloperStarter2 => '审查我最近的改动';

  @override
  String get botsTemplateDeveloperStarter3 => '做一个简单的落地页';

  @override
  String get botsTemplateAnalystName => '数据分析师';

  @override
  String get botsTemplateAnalystDescription => '把表格变成答案和看板。';

  @override
  String get botsTemplateAnalystStarter1 => '总结这个表格';

  @override
  String get botsTemplateAnalystStarter2 => '按月画出销售图表';

  @override
  String get botsTemplateAnalystStarter3 => '用这个 CSV 做一个看板';

  @override
  String get botsTemplateAnalystRoutineWeeklyMetrics => '每周数据回顾，周一 9:00';

  @override
  String get botsTemplateAnalystRoutineNameWeeklyMetrics => '每周数据回顾';

  @override
  String get botsTemplatePresenterName => '演示文稿助手';

  @override
  String get botsTemplatePresenterDescription => '根据你的笔记制作幻灯片。';

  @override
  String get botsTemplatePresenterStarter1 => '根据这些笔记做 8 页幻灯片';

  @override
  String get botsTemplatePresenterStarter2 => '把这份报告变成路演稿';

  @override
  String get botsTemplatePresenterStarter3 => '给我的幻灯片加演讲备注';

  @override
  String get botsTemplateSocialName => '社交媒体';

  @override
  String get botsTemplateSocialDescription => '为你的账号规划和起草帖子。';

  @override
  String get botsTemplateSocialStarter1 => '规划一周的帖子';

  @override
  String get botsTemplateSocialStarter2 => '写一条发布帖';

  @override
  String get botsTemplateSocialStarter3 => '把这段改写成小红书风格';

  @override
  String get botsTemplateComputerName => '电脑助手';

  @override
  String get botsTemplateComputerDescription => '在这台电脑的应用和网站上帮你办事。';

  @override
  String get botsTemplateComputerStarter1 => '帮我填好这个表单';

  @override
  String get botsTemplateComputerStarter2 => '找下个月去东京最便宜的机票';

  @override
  String get botsTemplateComputerStarter3 => '整理我的下载文件夹';

  @override
  String get botsTemplateTranslatorName => '翻译';

  @override
  String get botsTemplateTranslatorDescription => '在中文、英文等语言之间自然地翻译。';

  @override
  String get botsTemplateTranslatorStarter1 => '把这段翻译成英文';

  @override
  String get botsTemplateTranslatorStarter2 => '让这段中文读起来更自然';

  @override
  String get botsTemplateTranslatorStarter3 => '翻译并保留格式';

  @override
  String get botsTemplateSeoName => 'SEO 教练';

  @override
  String get botsTemplateSeoDescription => '通过网站检查、关键词和内容简报提升搜索流量。';

  @override
  String get botsTemplateSeoStarter1 => '检查我首页的 SEO';

  @override
  String get botsTemplateSeoStarter2 => '找 5 个我能排上去的关键词';

  @override
  String get botsTemplateSeoStarter3 => '为我的下一篇博客写简报';

  @override
  String get botsTemplateSeoRoutineWeeklyAudit => '每周 SEO 检查，周一 9:00';

  @override
  String get botsTemplateSeoRoutineNameWeeklyAudit => '每周 SEO 检查';

  @override
  String get botsTemplateSeoRoutineWeeklyBriefs => '两份内容简报，周五 10:00';

  @override
  String get botsTemplateSeoRoutineNameWeeklyBriefs => '内容简报';

  @override
  String get botsTemplateGrowthName => '增长营销';

  @override
  String get botsTemplateGrowthDescription => '规划能带来客户的帖子、邮件和实验。';

  @override
  String get botsTemplateGrowthStarter1 => '规划本周的帖子';

  @override
  String get botsTemplateGrowthStarter2 => '写一封新品发布邮件';

  @override
  String get botsTemplateGrowthStarter3 => '给我三个低成本的增长实验';

  @override
  String get botsTemplateGrowthRoutineWeeklyPlan => '每周营销计划，周一 10:00';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyPlan => '每周营销计划';

  @override
  String get botsTemplateGrowthRoutineWeeklyResults => '每周效果回顾，周五 16:00';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyResults => '每周效果回顾';

  @override
  String get botsTemplateSalesName => '销售助理';

  @override
  String get botsTemplateSalesDescription => '研究潜在客户、起草开发信，并按时跟进。';

  @override
  String get botsTemplateSalesStarter1 => '通话前帮我研究这家公司';

  @override
  String get botsTemplateSalesStarter2 => '为我的产品写一封开发信';

  @override
  String get botsTemplateSalesStarter3 => '今天该跟进谁？';

  @override
  String get botsTemplateSalesRoutineDailyFollowUps => '跟进邮件草稿，工作日 8:30';

  @override
  String get botsTemplateSalesRoutineNameDailyFollowUps => '跟进邮件草稿';

  @override
  String get botsTemplateMoneyName => '收支管家';

  @override
  String get botsTemplateMoneyDescription => '盯着销售、付款和发票，提醒你需要处理的事。';

  @override
  String get botsTemplateMoneyStarter1 => '上周销售怎么样？';

  @override
  String get botsTemplateMoneyStarter2 => '列出未付的发票';

  @override
  String get botsTemplateMoneyStarter3 => '哪些客户不再购买了？';

  @override
  String get botsTemplateMoneyRoutineDailyDigest => '收入简报，每天 8:00';

  @override
  String get botsTemplateMoneyRoutineNameDailyDigest => '收入简报';

  @override
  String get botsTemplateMoneyRoutineWeeklyUnpaid => '未付发票，周五 16:00';

  @override
  String get botsTemplateMoneyRoutineNameWeeklyUnpaid => '未付发票';

  @override
  String get chatsFilterAll => '全部';

  @override
  String get chatsEmptyRunning => '现在没有正在运行的任务。';

  @override
  String get chatsEmptyNeedsYou => '没有需要你处理的事。';

  @override
  String get chatsFilterYourTurn => '轮到你';

  @override
  String get chatsFilterWorking => '进行中';

  @override
  String get chatsFilterToCheck => '待查看';

  @override
  String get chatsViewSimple => '简洁';

  @override
  String get chatsViewDetailed => '详细';

  @override
  String get chatsSectionNow => '正在进行';

  @override
  String get chatsSectionRecent => '最近';

  @override
  String chatsFinished(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '已完成 $count 个',
    );
    return '$_temp0';
  }

  @override
  String get chatsApprove => '批准';

  @override
  String get chatsAskWhy => '问为什么';

  @override
  String get chatsOpenChat => '打开对话';

  @override
  String get chatsReady => '已完成';

  @override
  String chatsAgentWorking(String agent) {
    return '$agent 正在工作';
  }

  @override
  String chatsAskAgent(String agent) {
    return '让 $agent 去…';
  }

  @override
  String get chatsEmptyToCheck => '还没有要查看的。';

  @override
  String get chatsStartersTitle => '试试这些';

  @override
  String get chatsStarterTests => '运行测试并修复失败的部分';

  @override
  String get chatsStarterChanges => '检查我还没提交的改动';

  @override
  String get chatsStarterExplain => '讲讲这个项目是怎么组织的';

  @override
  String get chatsStarterReleaseNotes => '根据最近的提交写发布说明';
}

/// The translations for Chinese, using the Han script (`zh_Hant`).
class AppLocalizationsZhHant extends AppLocalizationsZh {
  AppLocalizationsZhHant() : super('zh_Hant');

  @override
  String get appName => 'DJL';

  @override
  String get commonCancel => '取消';

  @override
  String get commonTryAgain => '再試一次';

  @override
  String get chatUiAccessAskTitle => '需要核准';

  @override
  String get chatUiAccessAskDetail => '編輯外部檔案和連上網路前一律先詢問';

  @override
  String get chatUiAccessAutoTitle => '替我核准';

  @override
  String get chatUiAccessAutoDetail => '只在操作可能不安全時詢問';

  @override
  String get chatUiAccessFullTitle => '完整存取';

  @override
  String get chatUiAccessFullDetail => '完整存取電腦（風險較高）';

  @override
  String get chatUiAccessHint => '變更 Codex 要求權限的方式';

  @override
  String get chatUiAccessFullConfirmTitle => '允許完整存取電腦？';

  @override
  String get chatUiAccessFullConfirmBody => '智慧體可以在工作區以外修改檔案、執行指令，而且不需要你核准。';

  @override
  String get chatUiAccessFullConfirm => '允許完整存取';

  @override
  String get chatUiAttentionNoMatches => '沒有符合的待處理事項';

  @override
  String get chatUiAttentionAllCaughtUp => '都處理完了';

  @override
  String get chatUiAttentionNoMatchesHint => '換個專案、對話或狀態試試看。';

  @override
  String get chatUiAttentionEmptyHint => '待核准的操作、智慧體的提問、失敗的執行和已完成的工作都會顯示在這裡。';

  @override
  String get chatUiAttentionNeedsYou => '需要你處理';

  @override
  String get chatUiAttentionReadyToReview => '可以查看';

  @override
  String get chatUiAgoNow => '剛剛';

  @override
  String chatUiAgoMinutes(int minutes) {
    return '$minutes 分鐘前';
  }

  @override
  String chatUiAgoHours(int hours) {
    return '$hours 小時前';
  }

  @override
  String chatUiAgoDays(int days) {
    return '$days 天前';
  }

  @override
  String get chatUiAttentionTitle => '待處理';

  @override
  String get chatUiAttentionConnectionChanged => '連線已變更。請返回後重新開啟「待處理」。';

  @override
  String get chatUiAttentionSearch => '搜尋待處理事項';

  @override
  String get appSavedConnectionsUnreadable => '無法讀取已儲存的電腦連線資訊。你已儲存的連線仍會保留。';

  @override
  String get appRestoreMacsFailed => '無法還原已儲存的電腦。請將裝置解鎖後重試。';

  @override
  String get appLinkedConversationFailed => '無法開啟連結中的對話。請檢查網路連線後重試。';

  @override
  String get appLinkedAccountUnavailable => '仍無法取得帳號資訊。載入完成後，請重新開啟連結中的對話。';

  @override
  String get appAccountStillLoading => '帳號資訊仍在載入，請稍後再試。';

  @override
  String get appRenameChat => '重新命名對話';

  @override
  String get appRenameChatPlaceholder => '標題';

  @override
  String get appSave => '儲存';

  @override
  String get appOpenNavigation => '開啟導覽';

  @override
  String get appAccountUnavailable => '無法取得帳號資訊。';

  @override
  String get appRetryAccount => '重新載入帳號';

  @override
  String get appImages => '圖片';

  @override
  String get appNotifications => '通知';

  @override
  String get appRetryLinkedConversation => '重新開啟連結中的對話';

  @override
  String get coreBack => '返回';

  @override
  String get coreMenu => '選單';

  @override
  String get coreChatActions => '對話操作';

  @override
  String get coreSessionEnded => '登入已失效，請重新登入。';

  @override
  String coreCloudRequestFailed(int status) {
    return 'DJL Cloud 要求失敗（$status）。';
  }

  @override
  String get coreAccountChanged => '帳號已切換。';

  @override
  String get corePleaseSignIn => '請登入。';

  @override
  String get coreNoAccessToken => 'DJL Cloud 沒有傳回存取權杖。';

  @override
  String get coreCloudTimeout => 'DJL Cloud 回應逾時。';

  @override
  String get coreCloudUnreachable => '無法連線到 DJL Cloud，請檢查網路連線。';

  @override
  String get corePleaseSignInAgain => '請重新登入。';

  @override
  String get coreInvalidPushRegistration => '通知註冊資訊無效。';

  @override
  String get corePushNotAcknowledged => '通知註冊未獲確認。';

  @override
  String get coreCloudResponseUnreadable => '目前版本無法讀取 DJL Cloud 的回應。';

  @override
  String get coreInvalidDesktopEnvelope => '來自電腦的訊息無效或已重複傳送。';

  @override
  String get coreDesktopMessageUnauthenticated => '無法驗證來自電腦的訊息。';

  @override
  String get gitThreadChangedReopenAction => '對話狀態已變更，請重新開啟這個分支或工作樹操作。';

  @override
  String get gitWaitForThread => '請等這個對話完成後，再切換分支或工作樹。';

  @override
  String get gitWaitForOperation => '請等目前的 Git 操作完成後，再切換分支或工作樹。';

  @override
  String get gitNotRepositorySentence => '這個資料夾不是 Git 儲存庫。';

  @override
  String get gitNotRepository => '這個資料夾不是 Git 儲存庫';

  @override
  String get gitNoLongerRepository => '這個資料夾已不再是 Git 儲存庫。請先重新整理，再建立分支或工作樹。';

  @override
  String get gitContinue => '繼續';

  @override
  String get gitOk => '好';

  @override
  String get gitCreate => '建立';

  @override
  String get gitClose => '關閉';

  @override
  String get gitDone => '完成';

  @override
  String get gitGenerating => '正在產生…';

  @override
  String get gitGenerateMessage => '產生提交訊息';

  @override
  String get gitCommitAllTitle => '提交目前所有變更';

  @override
  String get gitCommitPublishTitle => '提交並發布變更';

  @override
  String get gitCommitMessageLabel => '提交訊息';

  @override
  String get gitPublishBranchTitle => '要發布這個分支嗎？';

  @override
  String get gitPublishCommitPushBody => '提交目前所有變更，並將這個分支推送到遠端。';

  @override
  String get gitPublishFeatureBranchPrBody =>
      '準備一個功能分支、提交所有變更、推送分支，並在 GitHub 上建立提取要求。';

  @override
  String get gitPublishCommitPrBody => '提交所有變更、推送分支，並在 GitHub 上建立提取要求。';

  @override
  String get gitCommitCreateSwitch => '提交、建立並切換';

  @override
  String get gitCreateManagedWorktree => '建立受管理的工作樹';

  @override
  String get gitCreateWorktree => '建立工作樹';

  @override
  String get gitBranchName => '分支名稱';

  @override
  String get gitBaseBranch => '基礎分支';

  @override
  String get gitMoveCurrentChanges => '移動目前的變更';

  @override
  String get gitCopyCurrentChanges => '複製目前的變更';

  @override
  String get gitLeaveChangesHere => '變更留在這裡';

  @override
  String get gitInitializeTitle => '要初始化 Git 嗎？';

  @override
  String get gitInitializeBody => '在這個工作區中建立 Git 儲存庫。';

  @override
  String get gitPushTitle => '要推送分支嗎？';

  @override
  String get gitPushBody => '將已提交的變更推送到設定好的遠端。';

  @override
  String get gitLocalChangesNeedAttention => '本機變更需要處理';

  @override
  String get gitUpdateRepositoryTitle => '要更新儲存庫嗎？';

  @override
  String get gitDirtyAndBehindBody =>
      '你有本機變更，而遠端分支也有新的提交。只有在準備好處理這些變更時，才使用重訂基底提取。';

  @override
  String get gitPullBody => '將遠端的提交提取到這個分支。';

  @override
  String get gitPullAndRebase => '提取並重訂基底';

  @override
  String get gitUpdate => '更新';

  @override
  String get gitTransferChangesTitle => '轉移變更';

  @override
  String get gitTargetWorkspacePath => '目標工作區路徑';

  @override
  String get gitRemoveWorktreeTitle => '要移除這個工作樹嗎？';

  @override
  String get gitRemoveWorktreeBody => '移除這個分支的受管理工作樹。電腦端不會移除主要簽出目錄。';

  @override
  String get gitDiscardTitle => '要捨棄本機變更嗎？';

  @override
  String get gitDiscardBody => '捨棄本機的檔案變更，並將這個分支重設為遠端版本。';

  @override
  String get gitPrDraftTitle => '提取要求草稿';

  @override
  String get gitCopyDraft => '複製草稿';

  @override
  String get gitCreatePrTitle => '要建立提取要求嗎？';

  @override
  String get gitCreatePrBody =>
      '電腦端會在需要時推送這個分支，根據已提交的變更產生標題和說明，並在 GitHub 上建立提取要求。';

  @override
  String get gitNoChangesToShow => '儲存庫沒有可顯示的變更。';

  @override
  String get gitBranchSwitchFailed => '無法切換分支';

  @override
  String get gitBranchOpenElsewhere => '無法切換分支：這個分支已在另一個工作樹中開啟。';

  @override
  String get gitErrorTitle => 'Git 發生錯誤';

  @override
  String get gitOpenPr => '開啟 PR';

  @override
  String get gitLoadingChanges => '正在載入變更';

  @override
  String get gitLoadingChangesEllipsis => '正在載入變更…';

  @override
  String get gitChangesUnavailable => '無法取得變更';

  @override
  String get gitNoChanges => '沒有變更';

  @override
  String get gitDesktopChanged => '已連線的電腦已變更，請從對應的工作區重新開啟 Git。';

  @override
  String get gitChooseWorkspace => '請先選擇電腦上的工作區，再使用 Git。';

  @override
  String get gitWorking => '正在處理…';

  @override
  String get gitRetryStatus => '重新取得 Git 狀態';

  @override
  String get gitWorktreeUnavailable => '無法使用工作樹';

  @override
  String get gitActionsLabel => 'Git 操作';

  @override
  String get gitRefreshStatus => '重新整理 Git 狀態';

  @override
  String get gitShowMenu => '顯示選單';

  @override
  String get gitInitializeRepository => '初始化儲存庫';

  @override
  String get gitCreateBranch => '建立分支';

  @override
  String get gitTransferToWorkspace => '將變更轉移到工作區';

  @override
  String get gitRemoveManagedWorktree => '移除受管理的工作樹';

  @override
  String get gitGeneratePrDraft => '產生 PR 草稿';

  @override
  String get gitCreatePullRequest => '建立提取要求';

  @override
  String get gitCommitAndPushMenu => '提交並推送';

  @override
  String get gitCommitPushCreatePrMenu => '提交、推送並建立 PR';

  @override
  String get gitDiscardAndReset => '捨棄變更並重設為遠端版本';

  @override
  String get gitWorktreeReady => '工作樹已就緒';

  @override
  String get gitOpenChat => '開啟對話';

  @override
  String get gitOpenPullRequest => '開啟提取要求';

  @override
  String get gitDetachedHead => '分離的 HEAD';

  @override
  String get gitNoUpstream => '沒有上游分支';

  @override
  String gitAheadBehind(int ahead, int behind) {
    return '領先 $ahead · 落後 $behind';
  }

  @override
  String get gitCommitChanges => '提交變更';

  @override
  String get gitPush => '推送';

  @override
  String get gitPullTitle => '要提取變更嗎？';

  @override
  String get gitPull => '提取';

  @override
  String get gitViewDiff => '查看變更';

  @override
  String get gitCurrentBranch => '目前分支';

  @override
  String get gitBranchFallback => '分支';

  @override
  String get gitWriterModel => 'Git 撰寫模型';

  @override
  String get gitConnectCodexModel => '在你的電腦上連接 Codex 模型，就能產生提交訊息和 PR 草稿。';

  @override
  String gitChangedFilesCount(int count) {
    return '共 $count 個檔案有變更';
  }

  @override
  String get gitActionInitialize => '初始化 Git';

  @override
  String get gitActionChanges => '變更';

  @override
  String get gitActionCommit => '提交';

  @override
  String get gitActionCommitAndPush => '提交並推送';

  @override
  String get gitActionCommitPushPr => '提交、推送並建立 PR';

  @override
  String get gitActionCreatePr => '建立 PR';

  @override
  String get gitSectionSetup => '準備';

  @override
  String get gitSectionWrite => '寫入';

  @override
  String get gitStatusNotInitialized => 'Git 尚未初始化';

  @override
  String get gitStatusUpToDate => '儲存庫已是最新狀態';

  @override
  String get gitStatusAheadOnly => '本機分支領先遠端';

  @override
  String get gitStatusBehindOnly => '遠端分支領先本機分支';

  @override
  String get gitStatusDiverged => '本機與遠端分支已分歧';

  @override
  String get gitStatusDirty => '本機儲存庫有未提交的變更';

  @override
  String get gitStatusDirtyAndBehind => '有本機變更，且遠端分支已有新的提交';

  @override
  String get gitStatusNoUpstream => '分支尚未發布';

  @override
  String get gitStatusDetachedHead => '無法取得目前分支';

  @override
  String get gitStatusUnavailable => '無法取得儲存庫狀態';

  @override
  String gitReviewLocalCommits(int count) {
    return '$count 個本機提交';
  }

  @override
  String get gitReviewTheCurrentBranch => '目前分支';

  @override
  String gitReviewCreatingFrom(String name, String source) {
    return '你正在從 $source 建立「$name」。可以把本機變更帶到新分支，也可以先提交，再建立並切換。';
  }

  @override
  String gitReviewCommitsStayPrefix(
    String base,
    String commits,
    String message,
  ) {
    return '$base 上有 $commits尚未推送到遠端，這些提交會保留在 $base 的歷史記錄中。$message';
  }

  @override
  String get gitReviewFilesWithChanges => '有本機變更的檔案：';

  @override
  String gitReviewMoreFiles(int count) {
    return '另有 $count 個檔案';
  }

  @override
  String gitReviewBringChangesTitle(String name) {
    return '要把本機變更帶到「$name」嗎？';
  }

  @override
  String get gitReviewCarryToNewBranch => '帶到新分支';

  @override
  String gitReviewCommitsStayTitle(String base) {
    return '本機提交會保留在 $base';
  }

  @override
  String gitReviewBranchCommitsStay(String base, String commits, String name) {
    return '$base 上有 $commits尚未推送到遠端。現在建立「$name」會從目前的 HEAD 開始新分支，但這些提交仍會保留在 $base 的歷史記錄中。';
  }

  @override
  String get gitReviewCreateAnyway => '仍要建立';

  @override
  String get gitReviewManagedWorktreeNoun => '受管理的工作樹';

  @override
  String gitReviewQuotedName(String name) {
    return '「$name」';
  }

  @override
  String get gitReviewCopyTitle => '從目前分支複製本機變更';

  @override
  String get gitReviewMoveTitle => '從目前分支移動本機變更';

  @override
  String get gitReviewVerbCopy => '複製';

  @override
  String get gitReviewVerbMove => '移動';

  @override
  String gitReviewOnlyCurrentBranch(
    String target,
    String verb,
    String current,
  ) {
    return '建立$target時，只能$verb目前分支的本機變更。請把基礎分支切換為「$current」，或先清理本機變更再建立工作樹。';
  }

  @override
  String gitReviewCopiedInto(String worktree) {
    return '本機變更也會複製到$worktree；被忽略的檔案會留在這裡。';
  }

  @override
  String gitReviewMovedInto(String worktree) {
    return '本機變更會移到$worktree；被忽略的檔案會留在這裡。';
  }

  @override
  String get gitReviewTheManagedWorktree => '受管理的工作樹';

  @override
  String get gitReviewTheNewWorktree => '新的工作樹';

  @override
  String gitReviewWorktreeCommitsStay(
    String base,
    String commits,
    String target,
    String from,
    String suffix,
  ) {
    return '$base 上有 $commits尚未推送到遠端。從 $from 建立$target會從目前的 HEAD 開始，但這些提交也仍會保留在 $base 的歷史記錄中。$suffix';
  }

  @override
  String get gitBadgeOpenWorktree => '已在工作樹中開啟';

  @override
  String get gitBadgeOpenElsewhere => '已在別處開啟';

  @override
  String get gitActionCompleted => 'Git 操作已完成。';

  @override
  String gitActionFailed(String error) {
    return '$error 操作結果不明，請先重新整理再重試。';
  }

  @override
  String get gitDismissMenu => '關閉選單';

  @override
  String get gitDiffPatch => '修補檔';

  @override
  String gitDiffLine(int line) {
    return '第 $line 行';
  }

  @override
  String gitDiffLines(int first, int last) {
    return '第 $first-$last 行';
  }

  @override
  String get gitDismissBranchPicker => '關閉分支選擇器';

  @override
  String get gitBadgeCurrent => '目前';

  @override
  String get gitBadgeDefault => '預設';

  @override
  String get gitCloseBranchPicker => '關閉分支選擇器';

  @override
  String get gitBranchPickerStale => '對話或電腦已變更，請關閉後重新開啟分支選擇器。';

  @override
  String get gitSearchBranches => '搜尋分支';

  @override
  String get gitClearBranchSearch => '清除分支搜尋';

  @override
  String get gitBranches => '分支';

  @override
  String get gitNoBranchesFound => '找不到分支';

  @override
  String get gitNoBranchesHint => '換個關鍵字搜尋，或重新整理分支列表。';

  @override
  String gitCreateAndCheckout(String name) {
    return '建立並切換到「$name」';
  }

  @override
  String get gitNewBranchEllipsis => '新增分支…';

  @override
  String get gitSwitching => '正在切換…';

  @override
  String get gitRefreshing => '正在重新整理…';

  @override
  String get gitReloadBranchList => '重新載入分支列表';

  @override
  String get gitCloseWorktreeReview => '關閉工作樹確認';

  @override
  String get gitHandoffTitle => '將對話移交到工作樹';

  @override
  String get gitForkTitle => '將對話分岔到新的工作樹';

  @override
  String get gitHandoff => '移交';

  @override
  String get gitFork => '分岔';

  @override
  String get gitHandoffMessage =>
      '在新的工作樹中建立並簽出一個分支，以便同時繼續進行。分支名稱會自動加上 djl/ 前綴。';

  @override
  String get gitForkMessage => '在新的工作樹中建立並簽出一個分支，然後把這個對話分岔到該簽出目錄，作為新的對話。';

  @override
  String get gitStartsFromBase => '從這個基礎分支開始。';

  @override
  String get gitLoadingWorktreeBranches => '正在載入工作樹分支';

  @override
  String get gitPreparingWorktree => '正在準備工作樹';

  @override
  String get gitNewBranch => '新增分支';

  @override
  String get gitNewBranchBody => '將在本機建立並簽出分支。未提交的變更會保留在目前的工作副本中。';

  @override
  String get gitThreadChangedReopenGit => '對話狀態已變更，請關閉後重新開啟這個 Git 操作。';

  @override
  String get gitRepositoryChanges => '儲存庫變更';

  @override
  String gitFilesChanged(int count) {
    return '$count 個檔案有變更';
  }

  @override
  String get gitExpandAll => '全部展開';

  @override
  String get gitCollapseAll => '全部收合';

  @override
  String gitPatchIndex(int index, int total) {
    return '修補檔 $index/$total';
  }

  @override
  String get chatUiComposerOptions => '輸入選項';

  @override
  String get chatUiStopDictation => '停止聽寫';

  @override
  String get chatUiStartDictation => '開始聽寫';

  @override
  String get chatUiResumeQueued => '繼續傳送排隊中的訊息';

  @override
  String get chatUiStopTurn => '停止本輪';

  @override
  String get chatUiSendToDesktop => '傳送到電腦';

  @override
  String get chatUiStartingRun => '正在開始執行';

  @override
  String get chatUiRemoveImage => '移除圖片';

  @override
  String get chatUiAttachedImage => '已附加的圖片';

  @override
  String chatUiDesktopImage(String source) {
    return '電腦上的圖片：$source';
  }

  @override
  String get chatUiImagePreviewUnavailable => '無法預覽圖片';

  @override
  String get chatUiAddDesktopContext => '加入電腦上的上下文';

  @override
  String get chatUiEmptyGeneralTitle => '今天想做點什麼？';

  @override
  String get chatUiEmptyFolderPrefix => '想在 ';

  @override
  String get chatUiEmptyFolderSuffix => ' 裡做什麼？';

  @override
  String get chatUiEmptyGreeting => '嗨！有什麼可以幫你？';

  @override
  String get chatUiEncryptedCaption => '與電腦之間的對話已端對端加密';

  @override
  String get chatUiUserMessage => '你的訊息';

  @override
  String get chatUiAssistantMessage => '助理的回覆';

  @override
  String get chatUiThreadActions => '對話操作';

  @override
  String get chatUiBranchesAndWorktrees => '分支和工作樹';

  @override
  String get chatUiGitActions => 'Git 操作';

  @override
  String get chatUiWorking => '正在處理…';

  @override
  String get chatUiThinking => '正在思考…';

  @override
  String get chatUiScrollToLatest => '捲動到最新訊息';

  @override
  String get chatUiSavedToPhotos => '已存到「照片」。';

  @override
  String get chatUiShareImageFailed => '無法分享這張圖片，請再試一次。';

  @override
  String get chatUiSaveImageFailed => '無法儲存這張圖片，請再試一次。';

  @override
  String get chatUiLoadImageFailed => '無法載入這張圖片。';

  @override
  String get chatUiRetry => '重試';

  @override
  String get chatUiImageReopenWorkspace => '請重新連線，或從所在的工作區重新開啟這張圖片。';

  @override
  String get chatUiImageReopenChat => '請從所在的配對對話重新開啟這張圖片。';

  @override
  String chatUiOpenImage(String name) {
    return '開啟圖片 $name';
  }

  @override
  String get chatUiClose => '關閉';

  @override
  String get chatUiShare => '分享';

  @override
  String get chatUiSaveToPhotos => '存到「照片」';

  @override
  String get chatUiModelsGroup => '模型';

  @override
  String get chatUiRefreshModels => '重新整理模型';

  @override
  String get chatUiDone => '完成';

  @override
  String get chatUiLoadingModels => '正在載入模型';

  @override
  String get chatUiNoModels => '沒有可用的模型';

  @override
  String get chatUiNoModelsHint => '請先在電腦上的 DJL 中連接一個供應商，再重新整理模型列表。';

  @override
  String get chatUiNoMatchingModels => '沒有符合的模型';

  @override
  String get chatUiSearchModels => '搜尋供應商或模型';

  @override
  String get chatUiClearModelSearch => '清除模型搜尋';

  @override
  String get chatUiNavCloudChat => '雲端對話';

  @override
  String get chatUiNavRemote => '遠端';

  @override
  String get chatUiNavSearchFailed => '無法搜尋對話。';

  @override
  String get chatUiNavRetrySearch => '重新搜尋';

  @override
  String get chatUiNavSearching => '正在搜尋對話…';

  @override
  String get chatUiNavPinned => '已置頂';

  @override
  String get chatUiNavPinnedEmpty => '把常用的對話放在手邊。\n長按對話即可置頂。';

  @override
  String get chatUiNavRecent => '最近的對話';

  @override
  String get chatUiNavRecentEmpty => '你的對話會顯示在這裡。';

  @override
  String get chatUiNoMatchingChats => '沒有符合的對話';

  @override
  String get chatUiCloseSearch => '關閉搜尋';

  @override
  String get chatUiSearchChats => '搜尋對話';

  @override
  String get chatUiChatButton => '對話';

  @override
  String get chatUiNewChat => '新對話';

  @override
  String get chatUiSettings => '設定';

  @override
  String get chatUiMoreActions => '更多操作';

  @override
  String get chatUiMenuNewChat => '新對話';

  @override
  String get chatUiMenuQuickChat => '快速對話';

  @override
  String get chatUiMenuNewProject => '新專案';

  @override
  String get chatUiMenuConnections => '連線';

  @override
  String get chatUiMenuSecurePairing => '安全配對詳細資料';

  @override
  String get chatUiMenuYourMac => '你的電腦';

  @override
  String get chatUiMenuActiveChats => '進行中的對話';

  @override
  String get chatUiArchivedChats => '已封存的對話';

  @override
  String get chatUiMenuRefresh => '重新整理';

  @override
  String get chatUiMenuDisconnect => '中斷連線';

  @override
  String get chatUiOpenNavigation => '開啟導覽';

  @override
  String get chatUiSearchConversations => '搜尋對話';

  @override
  String get chatUiDismissSearch => '關閉搜尋';

  @override
  String get chatUiStatusConnecting => '正在連線';

  @override
  String get chatUiStatusDeviceOffline => '裝置離線';

  @override
  String chatUiStatusDeviceOfflineSince(String time) {
    return '自 $time 起睡眠或離線';
  }

  @override
  String get chatUiStatusOffline => '離線';

  @override
  String chatUiConnectionStatus(String status) {
    return '連線狀態：$status';
  }

  @override
  String get chatUiGroups => '群組';

  @override
  String get homeTabChats => '聊天';

  @override
  String get homeGreetingMorning => '早安';

  @override
  String get homeGreetingAfternoon => '午安';

  @override
  String get homeGreetingEvening => '晚安';

  @override
  String get chatUiExpandAll => '全部展開';

  @override
  String get chatUiCollapseAll => '全部收合';

  @override
  String chatUiCollapseChildChats(String title) {
    return '收合「$title」的子對話';
  }

  @override
  String chatUiExpandChildChats(String title) {
    return '展開「$title」的子對話';
  }

  @override
  String get chatUiDesktopChatActions => '對話操作';

  @override
  String get chatUiArchiveProject => '封存專案';

  @override
  String get chatUiRemoveFromPhone => '從手機移除';

  @override
  String chatUiArchiveProjectTitle(String name) {
    return '要封存「$name」嗎？';
  }

  @override
  String get chatUiArchiveProjectBody => '這個專案中所有進行中的對話都會被封存。';

  @override
  String chatUiRemoveProjectTitle(String name) {
    return '要從這支手機移除「$name」嗎？';
  }

  @override
  String get chatUiRemoveProjectBody =>
      '這個專案的對話只會從這支手機上的 DJL 刪除，你的電腦和 Codex observer 中的內容不受影響。';

  @override
  String chatUiExpandProject(String name) {
    return '展開專案 $name';
  }

  @override
  String chatUiCollapseProject(String name) {
    return '收合專案 $name';
  }

  @override
  String chatUiNewChatIn(String name) {
    return '在 $name 中新增對話';
  }

  @override
  String get chatUiNewGroup => '新群組';

  @override
  String get chatUiGroupButton => '群組';

  @override
  String get chatUiOfflineSavedChats => '離線 · 顯示已儲存的對話';

  @override
  String get chatUiReconnect => '重新連線';

  @override
  String get chatUiNoMatchingChatsPeriod => '沒有符合的對話。';

  @override
  String get chatUiNoStudioThreads => '還沒有工作對話';

  @override
  String get chatUiNoProjectChats => '還沒有程式對話';

  @override
  String get desktopAttentionApproval => '需要核准';

  @override
  String get desktopAttentionQuestion => '智慧體有問題要問你';

  @override
  String get desktopAttentionFailedRun => '執行失敗';

  @override
  String get desktopAttentionBlockedGoal => '目標需要處理';

  @override
  String get desktopAttentionCompletedRun => '待查看';

  @override
  String get desktopFailurePermission => '請查看要求的權限，或變更這個對話的存取模式，然後重新執行。';

  @override
  String get desktopFailureSignIn => '請在你的電腦上重新登入，然後重新執行。';

  @override
  String get desktopFailureTimeout => '請檢查電腦的連線，然後重新執行。';

  @override
  String get desktopFailureNetwork => '請確認電腦和中繼服務都在線上，然後重新執行。';

  @override
  String get desktopFailureCheck => '開啟對話查看未通過的檢查，修正後再重試。';

  @override
  String get desktopFailureGeneric => '開啟對話查看最後一步，解決問題後再重試。';

  @override
  String desktopAttentionAllowCommand(String command) {
    return '要允許 Codex 執行「$command」嗎？';
  }

  @override
  String get desktopAttentionAwaitingPermission => 'Codex 正在等你允許才能繼續。';

  @override
  String get desktopAttentionAnswerAgent => '開啟對話回覆智慧體。';

  @override
  String get desktopGoalBlocked => '目標受阻。開啟對話看看智慧體需要什麼。';

  @override
  String get desktopGoalUsageLimited => '已達用量上限，這個目標已暫停。請先查看對話再繼續。';

  @override
  String get desktopGoalBudgetLimited => '這個目標已用完預算。請先查看結果，再決定下一步。';

  @override
  String get desktopRunFinishedReview => '執行已完成。繼續之前，請先查看結果和檔案變更。';

  @override
  String get desktopScopeStudio => '工作';

  @override
  String get desktopScopeProjects => '程式';

  @override
  String get desktopNoProject => '無專案';

  @override
  String get desktopGroupPinned => '已置頂';

  @override
  String get desktopUntitledChat => '未命名對話';

  @override
  String get desktopComposerTooManyImages => '最多只能選擇 4 張圖片。';

  @override
  String get desktopContextIncomplete => '所選的上下文不完整。請移除後重新選擇。';

  @override
  String get desktopApproveForMeUnsupported =>
      '這個執行環境不支援「替我核准」。請在你的電腦上更新 Codex 後重試。';

  @override
  String get desktopEnterChatName => '請輸入對話名稱。';

  @override
  String get desktopContextPickerStale => '已連線的電腦已變更。請重新開啟上下文選擇器。';

  @override
  String get desktopNoSkillList => '電腦沒有傳回技能列表。';

  @override
  String get desktopNoPluginList => '電腦沒有傳回外掛程式列表。';

  @override
  String get desktopNoFileMatches => '電腦沒有傳回符合的檔案。';

  @override
  String get desktopPairedDisconnectedOrChanged => '已配對的電腦已中斷連線或已變更。';

  @override
  String get desktopPairedChangedRefreshOverview => '已配對的電腦已變更。請重新整理總覽。';

  @override
  String get desktopPairedChangedRefreshChats => '已配對的電腦已變更。請重新整理對話列表。';

  @override
  String get desktopIdentityMismatch => '電腦的身分或安全通訊協定與配對資訊不符。';

  @override
  String get desktopHandshakeUnverified => '無法驗證電腦的交握簽章。';

  @override
  String get desktopHandshakeTimedOut => '與電腦的安全交握逾時。';

  @override
  String get desktopSecureConnectionRefused => '電腦拒絕了安全連線。';

  @override
  String get desktopHandshakeInterrupted => '安全交握期間，與電腦的連線中斷。';

  @override
  String get desktopSecureConnectionRejected => '與電腦的安全連線遭到拒絕。';

  @override
  String get desktopInvalidFrame => '電腦傳來的資料無效。';

  @override
  String get desktopSecureTransportFailed => '與電腦的安全傳輸失敗。';

  @override
  String get desktopUnencryptedRejected => '已拒絕來自電腦的未加密資料。';

  @override
  String get desktopPayloadDecodeFailed => '部分來自電腦的資料無法解析。';

  @override
  String get desktopRequestFailed => '電腦要求失敗。';

  @override
  String get desktopIsDisconnected => '電腦已中斷連線。';

  @override
  String get desktopConnectionChanged => '與電腦的連線已變更。';

  @override
  String get desktopRequestTimedOut => '電腦要求逾時，結果不明。請先重新整理再重試。';

  @override
  String get desktopDisconnectedRefresh => '電腦已中斷連線。請先重新整理再重試操作。';

  @override
  String get desktopVerifiedHostRequired => '需要一台已儲存且已驗證的電腦。';

  @override
  String get desktopResponseFailed => '電腦未能完成這次回覆。請檢查供應商設定後重試。';

  @override
  String get desktopWaitBeforeMovingProject => '請等目前對話的操作完成後，再移動它的專案。';

  @override
  String get desktopProviderUnavailable => '這個對話的供應商無法使用。請在電腦上連接該供應商，或選擇其他供應商。';

  @override
  String get desktopReopenBeforeRestore => '請重新開啟這個對話，確認這一輪後再還原變更。';

  @override
  String get desktopSwitchCancelled => '已取消切換。請選擇要重新連線的裝置。';

  @override
  String get desktopSelectionClearUnconfirmed =>
      '無法確認已清除儲存的選擇。請解鎖裝置，然後選擇一台已儲存的電腦來復原。';

  @override
  String get desktopLinkIdentityUnavailable => '找不到這個連結對應的電腦身分。請從已驗證的電腦開啟對話。';

  @override
  String get desktopChooseMatchingMac => '請選擇與這個連結相符的已儲存電腦，其驗證身分必須一致。';

  @override
  String get desktopWaitingForMac => '正在等待所選的電腦。等它可以使用時再重試。';

  @override
  String get desktopLinkedConversationUnavailable => '連結指向的電腦對話無法使用。';

  @override
  String get desktopLinkedConversationLoadFailed => '無法載入連結指向的對話。請在所選的電腦上重試。';

  @override
  String get desktopDevicePreferencesLoadFailed => '無法載入本機的裝置偏好設定。請解鎖裝置後重試。';

  @override
  String get desktopSavedDesktopsOpenFailed => '無法開啟已儲存的電腦。請解鎖裝置後再試一次。';

  @override
  String get desktopModelUnavailable => '所選模型在電腦上無法使用。請選擇可用的模型。';

  @override
  String get desktopStopRunsUnconfirmed => '無法確認執行已停止，它們可能仍在另一台電腦上執行。';

  @override
  String get desktopPairingIdentityReadFailed =>
      '無法讀取你的安全配對身分。請解鎖裝置，然後選擇「重新連線」。';

  @override
  String get desktopRuntimeOtherHistory => '執行環境傳回了另一個對話的歷史記錄。';

  @override
  String get desktopLinkedHistoryUnverified => '無法驗證連結對話的歷史記錄。';

  @override
  String get desktopIdleChatAndProjectRequired => '目前的對話必須處於閒置狀態，並且要有一個有效的專案。';

  @override
  String get desktopProjectChangeUnverified => '執行環境未確認這個對話的專案變更。';

  @override
  String get desktopForkUnidentified => '執行環境未識別出新建立的分岔。請先重新整理再重試。';

  @override
  String get desktopForkNotSeparate => '執行環境未建立獨立的對話。';

  @override
  String get desktopForkUnsupported => '這個執行環境不支援分岔對話。請在電腦上更新 DJL 後重試。';

  @override
  String get desktopReadSettingsFirst => '請先讀取已儲存的設定，再新增對話。';

  @override
  String get desktopConnectMacWithModels => '請先連接一台有可用模型的電腦，再新增對話。';

  @override
  String get desktopChatCreatedElsewhere => '電腦在另一個專案資料夾中建立了對話。你的本機草稿已保留。';

  @override
  String get desktopDraftContextOtherFolder => '草稿中的上下文屬於另一個專案資料夾。請移除後重新選擇。';

  @override
  String get desktopQueuedPlanModelRequired => '傳送這則排隊中的草稿前，請選擇一個支援計畫模式的可用模型。';

  @override
  String get desktopChooseModelFirst => '請先選擇一個可用的模型。';

  @override
  String get desktopRunChangedBeforeQueue => '排隊訊息傳送前，目前的執行已變更。請先重新整理再繼續。';

  @override
  String get desktopRunChangedBeforeSteer => '目前的執行已變更。請先重新整理再引導。';

  @override
  String get desktopModelBeforeLeavingPlan => '離開計畫模式前，請選擇一個可用的模型。';

  @override
  String get desktopPlanModeUnsupported => '這個執行環境不支援計畫模式，已改為一般訊息傳送。';

  @override
  String get desktopRunIdPending => '目前的執行尚未發布 ID，請稍後再試。';

  @override
  String get desktopRuntimeOtherTurnPage => '執行環境傳回了另一個對話的輪次。';

  @override
  String get desktopRuntimeNoTurnState => '執行環境沒有傳回這個對話的輪次狀態。';

  @override
  String get desktopRuntimeInvalidTurnState => '執行環境傳回的輪次狀態無效。';

  @override
  String get desktopRetryApprovalUnacknowledged => '電腦未確認重試核准。';

  @override
  String get desktopDeviceFallbackName => '裝置';

  @override
  String get desktopServerThisComputer => '這台電腦';

  @override
  String get desktopServerReadOnly => '唯讀';

  @override
  String get desktopServerApproveOnComputer => '在電腦上核准';

  @override
  String get desktopWorkOnMenu => '工作位置';

  @override
  String desktopMachineAdd(String name) {
    return '新增 $name';
  }

  @override
  String get desktopMachineAddDetail => '不需輸入代碼';

  @override
  String get desktopDeviceChangeUnconfirmed =>
      '無法確認變更。請檢查儲存的名稱後重試。如果這個裝置已被移除或更換，請關閉後重新開啟編輯器。';

  @override
  String get desktopPreferencesReloadFailed =>
      '無法確認或重新載入本機偏好設定。請解鎖裝置並重試，然後再儲存。';

  @override
  String get desktopRunChangedBeforePlan => '目前的執行已變更。請先重新整理再執行這個計畫。';

  @override
  String get desktopQueueMessageArrived => '訊息已送達。請先查看結果，再繼續傳送排隊中的訊息。';

  @override
  String get desktopQueueDeliveryUnconfirmed => '無法確認排隊訊息已送達。請重新開啟這個對話後再重試。';

  @override
  String get desktopRequestFromEarlierSession => '這個要求來自先前的電腦工作階段。請重新整理對話。';

  @override
  String get desktopUndoReconnect => '請先重新連線到電腦，再查看復原。';

  @override
  String get desktopUndoReopen => '請重新開啟這個對話，確認回覆後再復原變更。';

  @override
  String get desktopUndoRepoBusy => '這個儲存庫中有對話正在執行。請稍候再復原回覆。';

  @override
  String get desktopUndoWaitResponse => '請等目前的回覆完成後再復原變更。';

  @override
  String get desktopUndoPersistFailed => '無法儲存復原結果。';

  @override
  String get desktopUndoRepoUnverified => '無法驗證這個回覆所在的儲存庫。請重新連線後再查看。';

  @override
  String get desktopReconnectToRefreshModels => '請重新連線到電腦以重新整理模型。';

  @override
  String get desktopAccessModeNotApplied => '電腦未套用所要求的存取模式。';

  @override
  String get desktopSubagentOfflineCached => '離線 · 快取的詳細資料';

  @override
  String get desktopSubagentLoading => '正在載入智慧體詳細資料';

  @override
  String get desktopSubagentLoaded => '詳細資料已載入';

  @override
  String get desktopSubagentIdentityUnknown => '智慧體身分不明';

  @override
  String get desktopSubagentLoadFailed => '無法載入智慧體詳細資料';

  @override
  String get desktopSavedDeviceChanged => '這個已儲存的裝置有變更。請重新選擇。';

  @override
  String get desktopMacIdentityMismatch => '所選電腦的身分不符。';

  @override
  String get desktopOfflineChatsOpenFailed => '無法開啟離線對話。請解鎖裝置或重新連線以載入。';

  @override
  String get desktopOfflineChatsSaveFailed => '無法儲存離線對話。請解鎖裝置後再試一次。';

  @override
  String get desktopChoosePairedDesktop => '請選擇一台已配對的電腦。';

  @override
  String get desktopSavedLocallyUnconfirmed =>
      '已儲存在這台裝置上。無法確認電腦上的變更，請先重新整理再重試。';

  @override
  String get desktopImageEmptyOrTooLarge => '所選圖片是空的或太大。請選擇較小的圖片。';

  @override
  String get desktopImageUnsupported => '所選檔案不是支援的圖片格式。';

  @override
  String get desktopImageResizeFailed => '這台裝置無法調整圖片大小。請選擇不超過 1600 像素的圖片。';

  @override
  String get desktopImageTooLarge => '所選圖片太大。請選擇較小的圖片。';

  @override
  String get desktopContextFolderChanged => '專案資料夾已變更。請移除現有的上下文，或返回原本的資料夾。';

  @override
  String get desktopPickerOpenFailed => '無法開啟選擇器。請再試一次。';

  @override
  String get desktopWorktreeStale => '已連線的電腦或對話有變更。請重新開啟這個工作樹操作。';

  @override
  String get desktopNotGitRepository => '這個資料夾已不再是 Git 儲存庫。';

  @override
  String get desktopBranchAlreadyExists => '分支已存在';

  @override
  String get desktopWorktreeUnidentified => '電腦未識別出新的工作樹。請先重新整理再重試。';

  @override
  String get desktopForkUnverified => '無法驗證分岔結果。';

  @override
  String get desktopHandoffUnverified => '電腦未確認移交目標。請檢查兩個資料夾後再重試。';

  @override
  String get desktopWorktreePathUnavailable => '無法取得工作樹路徑。';

  @override
  String get desktopLocalCheckoutUnresolved => '找不到這個工作樹對應的本機簽出。';

  @override
  String get desktopWorktreeHandoffFailed => '工作樹移交失敗';

  @override
  String get desktopWorktreeForkFailed => '工作樹分岔失敗';

  @override
  String desktopAccessModeNotAppliedBy(String method) {
    return '$method 未套用所選的存取模式。';
  }

  @override
  String desktopApprovalReviewerNotApplied(String method) {
    return '$method 未套用所選的核准審查者。';
  }

  @override
  String desktopApprovalPolicyNotApplied(String method) {
    return '$method 未套用所選的核准原則。';
  }

  @override
  String desktopSandboxNotApplied(String method) {
    return '$method 未套用所選的沙箱權限。';
  }

  @override
  String desktopForkResultUnknown(String error) {
    return '$error 無法確定分岔是否成功，請先重新整理再重試。';
  }

  @override
  String desktopSendResultUnknown(String error) {
    return '$error 無法確定是否已傳送，請先重新整理對話再重試。';
  }

  @override
  String desktopQueuePaused(String reason) {
    return '排隊已暫停：$reason';
  }

  @override
  String desktopWorktreeExists(String branch) {
    return '「$branch」的工作樹已存在。請換一個名稱。';
  }

  @override
  String desktopRollbackFailed(String reason) {
    return '無法自動移回已追蹤的變更：$reason。請檢查兩個資料夾後再重試。';
  }

  @override
  String desktopWorktreeKeptAt(String path) {
    return '新的工作樹已保留在 $path。請檢查後再重試。';
  }

  @override
  String get desktopWorktreeMayExist => '可能已建立一個工作樹，並已保留。請重新整理並檢查後再重試。';

  @override
  String get pairingEnterTenCharCode => '請輸入電腦端「遠端」設定中顯示的 10 碼配對碼。';

  @override
  String get pairingSecureRelayRequired => '配對需要使用安全的中繼網址。';

  @override
  String get pairingPairedMac => '已配對的電腦';

  @override
  String pairingDeviceLimit(int count, String connections) {
    return '最多可以配對 $count 台電腦。請先在「$connections」中移除一台，再新增。';
  }

  @override
  String get pairingNotAPairingCode => '這不是 DJL 的配對 QR 碼或配對碼。';

  @override
  String get pairingUpdateDesktop => '請更新電腦上的 DJL：這次配對使用了不同的通訊協定。';

  @override
  String get pairingProofMismatch => '配對碼或 QR 碼不相符，請重新產生後再試一次。';

  @override
  String get pairingInvalidIdentifier => '裝置或工作階段識別碼無效。';

  @override
  String get pairingInvalidIdentityKey => '電腦身分金鑰無效。';

  @override
  String get pairingCodeExpired => '這組配對碼已過期，請在電腦上產生新的配對碼。';

  @override
  String get pairingPrefsUnavailable => '無法取得已儲存的裝置偏好設定。';

  @override
  String get pairingDeviceChangedReopen => '這個裝置的儲存資訊已變更，請關閉後重新開啟編輯頁面。';

  @override
  String get pairingRecoverSelectionFailed => '無法復原已儲存的選擇。請先解鎖裝置並重試，再選擇電腦。';

  @override
  String get pairingDeviceChangedChooseAgain => '已儲存的裝置有變更，請重新選擇。';

  @override
  String get pairingConfirmSavedFailed => '無法確認所選的電腦已儲存。請解鎖裝置，再選擇一台已儲存的電腦來復原。';

  @override
  String get pairingRelayDifferentIdentity => '受信任的中繼傳回了不同的電腦身分，請重新配對。';

  @override
  String get pairingRelayTemporarilyUnavailable => '電腦中繼暫時無法使用。';

  @override
  String get pairingRelayInvalidResponse => '電腦中繼傳回了無效的回應。';

  @override
  String get pairingTrustedComputerOffline => '受信任的電腦已離線。';

  @override
  String get pairingServiceUnavailable => '電腦配對服務無法使用。';

  @override
  String get pairingRelayUnreachable => '無法連線到電腦中繼。';

  @override
  String get pairingRelayUnsupportedMethod => '這個中繼不支援這種配對方式。';

  @override
  String get pairingRelayRequired => '請填寫中繼網址。';

  @override
  String get pairingEnterOneTimeCode => '輸入一次性配對碼';

  @override
  String get pairingFindCodeHint => '在電腦版 DJL 的「設定 → 遠端」中可以找到配對碼。';

  @override
  String get pairingCodeLabel => '配對碼';

  @override
  String get pairingRelayConfigured => '已設定中繼';

  @override
  String get pairingRelaySettings => '中繼設定';

  @override
  String get pairingInProgress => '正在配對…';

  @override
  String get pairingPair => '配對';

  @override
  String get pairingSecureDetailsTitle => '安全配對詳細資料';

  @override
  String get pairingSecureDetailsBody => '在電腦上開啟 DJL →「設定」→「遠端」，複製配對碼，然後貼到這裡。';

  @override
  String get pairingPasteCode => '貼上配對碼';

  @override
  String get pairingPayloadHint => 'RMX1:… 或 QR 碼 JSON';

  @override
  String get pairingPairSecurely => '安全配對';

  @override
  String get pairingRelayUrlLabel => '電腦中繼網址';

  @override
  String get pairingSwitchDeviceTitle => '要切換裝置嗎？';

  @override
  String get pairingSwitchDeviceBody => 'DJL 會嘗試停止這台電腦上正在執行的任務，並重新載入另一台裝置的對話。';

  @override
  String get pairingSwitch => '切換';

  @override
  String get pairingCancellingSwitch => '正在取消切換…';

  @override
  String get pairingSwitchingDevice => '正在切換裝置…';

  @override
  String get pairingCancelSwitch => '取消切換';

  @override
  String get pairingChooseMatchingMac => '請選擇與這個連結已驗證身分相符的電腦。';

  @override
  String get pairingChooseMacForLink => '請選擇一台已儲存的電腦來開啟連結中的對話。';

  @override
  String get pairingOpeningLinkedConversation => '正在開啟連結中的電腦對話…';

  @override
  String get pairingRetryDesktopLink => '重新開啟連結';

  @override
  String get pairingCancelDesktopLink => '取消開啟連結';

  @override
  String get pairingMatchesLinkIdentity => '與這個連結的已驗證身分相符';

  @override
  String get pairingDifferentIdentity => '電腦身分不同';

  @override
  String get pairingSavedVerifiedIdentity => '已儲存並驗證的電腦身分';

  @override
  String get pairingReconnect => '重新連線';

  @override
  String get pairingConnections => '連線';

  @override
  String get pairingScanQrCode => '掃描 QR 碼';

  @override
  String get pairingPairWithCode => '用配對碼配對';

  @override
  String get pairingConnectToDesktop => '連線到電腦版 DJL';

  @override
  String get pairingChooseSavedMac => '選擇已儲存的電腦';

  @override
  String get pairingFirstPairingHint =>
      '在你的 Mac、Windows 或 Linux 電腦上開啟 DJL，然後前往「設定 → 遠端」。';

  @override
  String get pairingGetDesktop => '下載電腦版 DJL';

  @override
  String get pairingScanTitle => '掃描電腦版 DJL 的 QR 碼';

  @override
  String get pairingCameraDenied => '相機權限已被拒絕。你可以改為貼上配對碼。';

  @override
  String get pairingScanUnsupported => '這台裝置無法掃描 QR 碼。你可以改為貼上配對碼。';

  @override
  String get pairingCameraUnavailable => '無法使用相機。你可以改為貼上配對碼。';

  @override
  String get pairingSwitchDevice => '切換裝置';

  @override
  String get pairingSwitchTo => '切換到';

  @override
  String get pairingStatusSwitching => '正在切換…';

  @override
  String get pairingStatusConnected => '已連線';

  @override
  String get pairingStatusSelected => '已選取';

  @override
  String get pairingStatusPrevious => '上次使用';

  @override
  String get pairingStatusSaved => '已儲存';

  @override
  String get pairingForget => '移除';

  @override
  String get pairingForgetDeviceTitle => '要移除這台裝置嗎？';

  @override
  String pairingForgetDeviceBody(String name) {
    return '「$name」將從這支手機移除。如需重新連線，請再次掃描它的 QR 碼。';
  }

  @override
  String get pairingActiveBadge => '目前';

  @override
  String pairingShowInMenu(String name) {
    return '在裝置選單中顯示「$name」';
  }

  @override
  String get pairingMenuVisibilityUnavailable => '無法設定選單顯示';

  @override
  String get pairingClose => '關閉';

  @override
  String get pairingActiveDevice => '目前裝置';

  @override
  String pairingActiveDeviceNamed(String name) {
    return '目前裝置：$name';
  }

  @override
  String pairingDevicesInMenu(int count) {
    return '選單中有 $count 台裝置';
  }

  @override
  String get pairingDevices => '裝置';

  @override
  String get pairingNoDevices => '還沒有配對的裝置。';

  @override
  String get pairingScanQr => '掃描 QR 碼';

  @override
  String get pairingForgetDesktop => '移除電腦';

  @override
  String get pairingRecencyNow => '剛剛';

  @override
  String pairingRecencyMinutes(int count) {
    return '$count 分鐘';
  }

  @override
  String pairingRecencyHours(int count) {
    return '$count 小時';
  }

  @override
  String pairingRecencyDays(int count) {
    return '$count 天';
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
  String get chatUiCloseNavigation => '關閉導覽';

  @override
  String get chatUiRuntime => '執行位置';

  @override
  String get chatUiContinueIn => '繼續於';

  @override
  String get chatUiLocal => '本機';

  @override
  String get chatUiWorktree => '工作樹';

  @override
  String get chatUiCurrentBranch => '目前分支';

  @override
  String get chatUiCollapseProjectControls => '收合專案控制項';

  @override
  String get chatUiExpandProjectControls => '展開專案控制項';

  @override
  String get chatUiQueuedMessages => '排隊中的訊息';

  @override
  String get chatUiQueuedHint => '查看排隊中的後續訊息';

  @override
  String get chatUiQueued => '排隊中';

  @override
  String get chatUiQueuedNeedsPlanModel => '請先選擇支援計畫模式的模型，再把這則草稿移到輸入框。';

  @override
  String chatUiImageCount(int count) {
    return '$count 張圖片';
  }

  @override
  String get chatUiAttachedContext => '已附加的上下文';

  @override
  String get chatUiMoveDraftToInput => '移到輸入框';

  @override
  String get chatUiSteerQueued => '立即插入這則排隊訊息';

  @override
  String get chatUiSteer => '插入';

  @override
  String get chatUiDeleteQueued => '刪除排隊中的訊息';

  @override
  String get chatUiCopyResponse => '複製回覆';

  @override
  String get chatUiCopied => '已複製';

  @override
  String get chatUiLoading => '正在載入…';

  @override
  String get chatUiSelectModel => '選擇模型';

  @override
  String get chatUiSpeed => '速度';

  @override
  String get chatUiSpeedFast => '快速';

  @override
  String get chatUiChatControls => '對話設定';

  @override
  String get chatUiControlsConnectionChanged => '連線已變更，請重新開啟對話設定。';

  @override
  String get chatUiEffort => '努力';

  @override
  String get chatUiEffortFaster => '更快';

  @override
  String get chatUiEffortSmarter => '更聰明';

  @override
  String get chatUiEffortRecommended => '推薦';

  @override
  String get chatUiAboutEffort => '關於思考強度';

  @override
  String get chatUiEffortNote =>
      '強度越高，回答前思考得越久。Ultracode 還會讓 Claude 自行規劃多步驟的工作流程。';

  @override
  String get chatUiEffortNoteBasic => '強度越高，回答前思考得越久。';

  @override
  String get chatUiCopySessionId => '複製工作階段 ID';

  @override
  String get chatUiRenameChat => '重新命名對話';

  @override
  String get chatUiUnpinChat => '取消置頂';

  @override
  String get chatUiPinChat => '置頂對話';

  @override
  String get chatUiUnarchiveChat => '取消封存';

  @override
  String get chatUiArchiveChat => '封存對話';

  @override
  String get chatUiRemoveFromDevice => '從這台裝置移除';

  @override
  String get chatUiSessionIdCopied => '已複製工作階段 ID。';

  @override
  String get chatUiRemoveChatTitle => '要從這台裝置移除這個對話嗎？';

  @override
  String get chatUiRemoveChatBodyArchived => '對話仍會保留在你的電腦上。子智慧體的對話會在本機封存。';

  @override
  String get chatUiRemoveChatBody => '對話仍會保留在你的電腦上，並在電腦上封存。子智慧體的對話會在本機封存。';

  @override
  String get chatUiRemoveChat => '移除對話';

  @override
  String get chatUiChatName => '對話名稱';

  @override
  String get chatUiSaveName => '儲存名稱';

  @override
  String get chatUiCopyPathFailed => '無法複製路徑，請再試一次。';

  @override
  String get chatUiConversationChanged => '對話已變更';

  @override
  String get chatUiCloseLocation => '關閉位置資訊';

  @override
  String get chatUiThreadLabel => '對話';

  @override
  String get chatUiRenameConversation => '重新命名對話';

  @override
  String get chatUiPathLabel => '路徑';

  @override
  String get chatUiPathCopied => '已複製路徑';

  @override
  String get chatUiCopyPath => '複製路徑';

  @override
  String get chatUiLocationStale => '請關閉這個頁面，再重新開啟對話位置。';

  @override
  String get chatUiMoreThreadActions => '更多對話操作';

  @override
  String chatUiPreviousMessages(int count) {
    return '較早的 $count 則訊息';
  }

  @override
  String chatUiMoreToolCalls(int count) {
    return '另有 $count 次工具呼叫';
  }

  @override
  String chatUiRanCommands(int count) {
    return '執行了 $count 個指令';
  }

  @override
  String chatUiCommandsFailed(int count) {
    return '$count 個失敗';
  }

  @override
  String chatUiCommandsStopped(int count) {
    return '$count 個已停止';
  }

  @override
  String get chatUiCollapsePreviousMessages => '收合較早的訊息';

  @override
  String get chatUiExpandPreviousMessages => '展開較早的訊息';

  @override
  String get chatUiCollapseCommands => '收合指令';

  @override
  String get chatUiExpandCommands => '展開指令';

  @override
  String get chatUiCollapseToolCalls => '收合工具呼叫';

  @override
  String get chatUiExpandToolCalls => '展開工具呼叫';

  @override
  String get chatUiQuestions => '問題';

  @override
  String chatUiQuestionPage(int page, int total) {
    return '第 $page 題，共 $total 題';
  }

  @override
  String get chatUiQuestionResponseUnknown => '先前的回覆可能已經送出。請先在電腦上確認，再重新回覆。';

  @override
  String get chatUiBack => '上一步';

  @override
  String get chatUiQuestionClosing => '正在關閉…';

  @override
  String get chatUiQuestionEsc => '關閉';

  @override
  String get chatUiNext => '下一步';

  @override
  String get chatUiResponseSent => '回覆已送出';

  @override
  String get chatUiSendingDots => '正在傳送…';

  @override
  String get chatUiSend => '傳送';

  @override
  String chatUiSelectUpTo(int limit) {
    return '最多選擇 $limit 項';
  }

  @override
  String get chatUiOtherAnswer => '其他回答';

  @override
  String get chatUiYourAnswer => '你的回答';

  @override
  String get settingsFontSystem => '系統預設';

  @override
  String get settingsUnlockReason => '解鎖 DJL 和你的遠端程式設計工作階段。';

  @override
  String get settingsUsageWeekly => '每週';

  @override
  String settingsUsageWeeks(int count) {
    return '$count 週';
  }

  @override
  String settingsUsageDays(int count) {
    return '$count 天';
  }

  @override
  String settingsUsageHours(int count) {
    return '$count 小時';
  }

  @override
  String settingsUsageMinutes(int count) {
    return '$count 分鐘';
  }

  @override
  String get settingsThemeSystem => '跟隨系統';

  @override
  String get settingsThemeLight => '淺色';

  @override
  String get settingsThemeDark => '深色';

  @override
  String get settingsAppearance => '外觀';

  @override
  String get settingsFont => '字體';

  @override
  String get settingsLiquidGlass => '液態玻璃';

  @override
  String get settingsHaptics => '觸覺回饋';

  @override
  String get settingsNewChats => '新對話';

  @override
  String get settingsNewChatMode => '預設模式';

  @override
  String get settingsHapticsDetail => '按下、選擇和傳送時的輕微震動。';

  @override
  String get settingsTheme => '主題';

  @override
  String get settingsNotifications => '通知';

  @override
  String get settingsInAppAlertsFooter => '其他對話的任務完成時顯示橫幅提醒。';

  @override
  String get settingsInAppAlerts => 'App 內提醒';

  @override
  String get settingsVoice => '語音';

  @override
  String get settingsVoiceFooter => '傳送前可以檢查聽寫內容。回覆會使用裝置的語音朗讀。';

  @override
  String get settingsSpeakReplies => '朗讀新回覆';

  @override
  String get settingsRetryReading => '重新讀取設定';

  @override
  String get settingsErrorPartialSave => '部分預設設定可能未完整儲存。請檢查重新載入的選項後重試。';

  @override
  String get settingsErrorPartialReload => '預設設定可能未完整儲存，且無法重新載入偏好設定。請先重新讀取設定。';

  @override
  String get settingsErrorRead => '無法讀取已儲存的設定。請重試以保留你的偏好。';

  @override
  String get settingsErrorSave => '無法儲存這項設定，先前的選擇維持不變。請再試一次。';

  @override
  String settingsUsageResets(String when) {
    return '$when重設';
  }

  @override
  String get settingsUsage => '用量';

  @override
  String get settingsUsageFooter => '來自已配對裝置的帳號整體速率限制。';

  @override
  String get settingsUsageLoading => '正在載入目前的限額…';

  @override
  String get settingsUsageConnect => '連線到已配對的裝置以載入目前的限額。';

  @override
  String get settingsUsageUnavailable => '這個帳號目前沒有速率限制資訊。';

  @override
  String settingsUsageLeft(int percent) {
    return '剩餘 $percent%';
  }

  @override
  String get settingsUsageStale => '這是上次取得的限額。重新連線或重新整理即可更新。';

  @override
  String get settingsUsageRefreshTooltip => '重新整理用量';

  @override
  String get settingsUsageRefreshing => '正在重新整理…';

  @override
  String get settingsUsageRefresh => '重新整理';

  @override
  String get settingsUsageRuntimeUnavailable => '這個執行環境目前沒有速率限制資訊。';

  @override
  String get settingsUsageLoadFailed => '無法載入目前的限額。請再試一次。';

  @override
  String get settingsTitle => '設定';

  @override
  String get settingsOpenCloudChat => '開啟 DJL Cloud 對話';

  @override
  String get settingsSignInCloud => '登入 DJL Cloud';

  @override
  String get settingsCloudSubtitle => '不需要電腦，也能對話、產生圖片和執行背景任務';

  @override
  String get settingsDevicePermissions => '裝置權限';

  @override
  String get settingsDevice => '裝置';

  @override
  String get settingsMyMacs => '我的電腦';

  @override
  String get settingsLocked => 'DJL 已鎖定';

  @override
  String get settingsPreparing => '正在準備 DJL';

  @override
  String get settingsStartFailed => '無法啟動 DJL';

  @override
  String get settingsPrivateNote => '你離開時，遠端工作階段會保持私密。';

  @override
  String get settingsRetryStartup => '重新啟動';

  @override
  String get settingsUnlockHint => '使用 Face ID、Touch ID 或裝置密碼驗證';

  @override
  String get settingsUnlocking => '正在解鎖…';

  @override
  String get settingsUnlock => '解鎖 DJL';

  @override
  String get settingsLockSetup => '請設定 Face ID、Touch ID 或裝置密碼來解鎖 DJL。';

  @override
  String get settingsLockStillLocked => 'DJL 仍處於鎖定狀態。請解鎖 DJL 以繼續。';

  @override
  String get settingsLockCancelled => '驗證已取消或無法使用。請解鎖 DJL 以繼續。';

  @override
  String get settingsBridgeUnknown => '不明';

  @override
  String get settingsBridgeInstalled => '已安裝';

  @override
  String get settingsBridgeUpToDate => '已是最新版本';

  @override
  String get settingsBridgeUpdateAvailable => '有可用的更新';

  @override
  String get settingsBridgeDifferentBuild => '版本不同';

  @override
  String get settingsBridgeConnectHint => '連線到你的電腦以查看它的 DJL 版本。';

  @override
  String get settingsBridgeStaleHint => '這是上次取得的版本。重新連線即可再次檢查。';

  @override
  String get settingsBridgeMatches => '電腦上的 DJL 已是最新版本。';

  @override
  String get settingsBridgeNewer => 'DJL 有新版本可用。請更新電腦上的 DJL。';

  @override
  String get settingsBridgeDifferent => '你的電腦執行的版本與最新發布的版本不同。';

  @override
  String get settingsBridgeStatus => '狀態';

  @override
  String settingsBridgeLastKnown(String status) {
    return '上次取得 · $status';
  }

  @override
  String get settingsVersion => '版本';

  @override
  String get settingsBridgeLatest => '最新版本';

  @override
  String get settingsBridgeUpdate => '更新電腦上的 DJL';

  @override
  String get settingsBridgeCheck => '檢查 DJL 更新';

  @override
  String settingsElapsedDays(int days) {
    return '$days 天';
  }

  @override
  String settingsElapsedHours(int hours, int minutes) {
    return '$hours 小時 $minutes 分鐘';
  }

  @override
  String settingsElapsedMinutes(int minutes, int seconds) {
    return '$minutes 分鐘 $seconds 秒';
  }

  @override
  String settingsElapsedSeconds(int seconds) {
    return '$seconds 秒';
  }

  @override
  String get settingsArchived => '已封存';

  @override
  String get settingsArchivedChats => '已封存的對話';

  @override
  String settingsArchivedSaved(int count) {
    return '本機已儲存 $count 個';
  }

  @override
  String get settingsArchivedActions => '已封存對話的操作';

  @override
  String get settingsUnarchive => '取消封存';

  @override
  String get settingsRemoveFromPhone => '從手機移除';

  @override
  String get settingsRemove => '移除';

  @override
  String get settingsNoArchived => '沒有已封存的對話';

  @override
  String settingsRemoveTitle(String title) {
    return '要從這支手機移除「$title」嗎？';
  }

  @override
  String get settingsRemoveBody => '這只會從這支手機上的 DJL 移除這個對話，已配對電腦上的內容不受影響。';

  @override
  String get settingsCloudRefreshFailed => '無法重新整理帳號和 Cloud 設定。';

  @override
  String get settingsLinkFailed => '無法開啟這個連結。請再試一次。';

  @override
  String get settingsOpenNotificationsFailed => '無法開啟通知設定。請再試一次。';

  @override
  String get settingsAlertsUnavailable => '無法使用';

  @override
  String get settingsAlertsOff => '已關閉';

  @override
  String get settingsAlertsEnabled => '已開啟';

  @override
  String get settingsAlertsNotEnabled => '未開啟';

  @override
  String get settingsBack => '返回';

  @override
  String get settingsOpenNavigation => '開啟導覽';

  @override
  String get settingsRetry => '重試';

  @override
  String get settingsAccount => '帳號';

  @override
  String get settingsDjlAccount => 'DJL 帳號';

  @override
  String get settingsAvailableCredits => '可用點數';

  @override
  String get settingsConversations => '對話';

  @override
  String get settingsArchivedChatsRow => '已封存的對話';

  @override
  String get settingsRemoteAccess => '遠端存取';

  @override
  String get settingsBackgroundAlerts => '背景提醒';

  @override
  String get settingsEnableBackgroundAlerts => '開啟背景提醒';

  @override
  String get settingsOpenNotificationSettings => '開啟通知設定';

  @override
  String get settingsVoiceIos =>
      '聽寫內容只會保留在你的 iPhone 上。傳送前可以檢查文字。回覆會使用 iPhone 的語音朗讀。';

  @override
  String get settingsVoiceDevice => '聽寫內容只會保留在你的裝置上。傳送前可以檢查文字。回覆會使用裝置的語音朗讀。';

  @override
  String get settingsAbout => '關於';

  @override
  String get settingsTerms => '條款';

  @override
  String get settingsPrivacy => '隱私權';

  @override
  String get settingsRetryLocalPrefs => '重新讀取本機偏好設定';

  @override
  String get settingsDeviceNameOnPhone => '這支手機上顯示的裝置名稱';

  @override
  String get settingsEditDeviceNameTooltip => '編輯裝置名稱';

  @override
  String get settingsClose => '關閉';

  @override
  String get settingsEditDeviceNameTitle => '編輯裝置名稱';

  @override
  String get settingsDeviceName => '裝置名稱';

  @override
  String get settingsNicknameNote => '這個暱稱只會儲存在這支手機上，並顯示在所有出現這台裝置的地方。';

  @override
  String get settingsDeviceChanged => '這個已儲存的裝置有變更。請關閉後重新開啟編輯器。';

  @override
  String get settingsUseDefault => '使用預設名稱';

  @override
  String get settingsSave => '儲存';

  @override
  String get settingsAboutFooter =>
      '與已配對電腦之間的對話採用端對端加密。DJL Cloud 對話在傳輸中加密，並儲存在 DJL 伺服器上。';

  @override
  String get settingsHowDjlWorks => 'DJL 的運作方式';

  @override
  String get settingsChatSupport => '交流與支援';

  @override
  String get settingsPrivacyPolicy => '隱私權政策';

  @override
  String get settingsTermsOfUse => '使用條款';

  @override
  String get settingsAboutDjl => '關於 DJL';

  @override
  String get settingsOpenSource => '開放原始碼';

  @override
  String get settingsMitLicense => 'MIT 授權條款';

  @override
  String get hostYourMac => '你的電腦';

  @override
  String get hostUpdating => '電腦上的 DJL 正在更新。完成後這支手機會自動重新連線。';

  @override
  String get hostCheckingVersion => '正在檢查電腦上的 DJL 版本…';

  @override
  String hostNowVersion(String version) {
    return '電腦上的 DJL 現在是 $version。';
  }

  @override
  String hostStillVersion(String version) {
    return '電腦上的 DJL 仍是 $version，可能已經是最新版本。';
  }

  @override
  String get hostConnectedFooter => '你的對話經由 DJL 中繼傳送到電腦上的 DJL，全程端對端加密，中繼無法讀取。';

  @override
  String get hostReconnectFooter => '在你的電腦上開啟 DJL 即可重新連線。';

  @override
  String get hostDjlVersion => 'DJL 版本';

  @override
  String get hostCheckFailedNow => '剛才無法檢查你的電腦。';

  @override
  String get hostReconnecting => '正在重新連線…';

  @override
  String get hostWakeScreen => '喚醒螢幕';

  @override
  String get hostWakeScreenDetail => 'DJL 執行時點亮你的電腦螢幕。';

  @override
  String get hostKeepAwake => '讓電腦保持喚醒';

  @override
  String get hostKeepAwakeDetail => 'DJL 開啟期間防止你的電腦進入睡眠。建議在充電時使用。';

  @override
  String get hostUpdates => '更新';

  @override
  String get hostUpdateDjl => '更新 DJL';

  @override
  String get hostUpdateDjlDetail => '在你的電腦上安裝最新版 DJL，然後重新連線。';

  @override
  String get hostNotConnected => '未連線';

  @override
  String get hostConnectedChecking => '已連線 · 正在檢查';

  @override
  String get hostConnected => '已連線';

  @override
  String hostStatusLabel(String status) {
    return '電腦上的 DJL，$status';
  }

  @override
  String get hostDjlOnYourMac => '電腦上的 DJL';

  @override
  String get hostUpdateTitle => '要更新電腦上的 DJL 嗎？';

  @override
  String hostUpdateCurrent(String version) {
    return '你的電腦上的 DJL 版本為 $version。';
  }

  @override
  String get hostUpdateBody => 'DJL 會在你的電腦上重新啟動以安裝最新版本。這支手機會短暫中斷連線，然後自動重新連線。';

  @override
  String get hostUpdate => '更新';

  @override
  String get hostContinueOnDesktop => '在電腦上繼續';

  @override
  String get hostContinueTitle => '要在電腦上繼續嗎？';

  @override
  String get hostContinueBody => '在電腦上的 DJL 中開啟這個對話。';

  @override
  String get hostContinue => '繼續';

  @override
  String get hostActionFinished => '操作已完成。';

  @override
  String get hostErrorUnsupported => '電腦上的 DJL 還不支援這項操作。請更新電腦上的 DJL。';

  @override
  String get hostErrorRefused => '你的電腦拒絕了這項操作。請檢查電腦上的 DJL 後再試一次。';

  @override
  String get hostErrorUncertain => '無法確定操作是否成功。請先檢查你的電腦再重試。';

  @override
  String get hostCheckFailed => '無法檢查你的電腦。請再試一次。';

  @override
  String get hostCheckingFirst => '正在檢查你的電腦，請稍後再試。';

  @override
  String get hostConnectFirst => '請先連線到你的電腦。';

  @override
  String get hostNotConfirmed => '你的電腦沒有確認這項操作。請先檢查再重試。';

  @override
  String get hostOpenedOnMac => '已在電腦上的 DJL 中開啟。';

  @override
  String get hostReconnectFirst => '請先重新連線到你的電腦。';

  @override
  String get hostReachFailed => '無法連線到電腦上的 DJL。請確認它已開啟，然後再試一次。';

  @override
  String get hostWaking => '正在喚醒你的電腦螢幕。';

  @override
  String get hostPrefReadFailed => '無法讀取已儲存的偏好設定。請重試。';

  @override
  String get hostPrefSaveFailed => '無法儲存這項偏好設定，先前的選擇維持不變。請再試一次。';

  @override
  String get hostPrefUnconfirmed => '已儲存在這支手機上，但你的電腦尚未確認。';

  @override
  String get pushTitle => '推播通知';

  @override
  String get pushUnsupported => '這支手機目前還無法接收 DJL 的推播通知。請開啟 DJL 查看智慧體是否已完成。';

  @override
  String get pushDenied => 'DJL 的通知已在手機的「設定」中關閉。';

  @override
  String get pushReady => '智慧體完成任務或需要你回覆時通知你。';

  @override
  String get pushSimulator => '這個模擬器無法接收推播通知。';

  @override
  String get pushUnavailableVersion => '這個版本還不支援推播通知。';

  @override
  String get pushFailed => '無法開啟通知。請在連上網路後再試一次。';

  @override
  String get pushUnavailableNow => '推播通知暫時無法使用。';

  @override
  String get pushReadFailed => '無法讀取通知偏好設定。請重試。';

  @override
  String get pushUpdateFailed => '無法更新通知偏好設定。請重試。';

  @override
  String get whatsNewTitle => '新功能';

  @override
  String get whatsNewIntro => '以下是 DJL 的新變化。';

  @override
  String get whatsNewOnce => '每個版本只會顯示一次。';

  @override
  String get whatsNewGotIt => '知道了';

  @override
  String get whatsNewDismiss => '關閉更新說明';

  @override
  String get whatsNew100Design => '更沉穩的黑白設計。';

  @override
  String get whatsNew100Groups => '群組對話：同時和多個智慧體對話，即時查看它們的回覆。';

  @override
  String get whatsNew100Files => '可以在群組對話中傳送檔案和相片。';

  @override
  String get whatsNew100Mac => '對話會直接傳送到電腦上的 DJL。';

  @override
  String get accountSomethingWrong => '發生了一點問題';

  @override
  String get accountTypeDeleteToConfirm => '請輸入 DELETE 以確認。';

  @override
  String get accountOk => '好';

  @override
  String get accountDone => '完成';

  @override
  String get accountEmail => '電子郵件';

  @override
  String get accountPlan => '方案';

  @override
  String get accountCredits => '點數';

  @override
  String get accountUsageFooter =>
      '使用一次儲備重設後，兩項限額都會重新計算，並重新開始你的一週。儲備重設會在發放 90 天後到期。';

  @override
  String get accountFiveHourLimit => '5 小時限額';

  @override
  String get accountWeeklyLimit => '每週限額';

  @override
  String get accountBankedResets => '儲備重設';

  @override
  String accountNextExpires(String date, String year) {
    return '下次到期：$year 年 $date';
  }

  @override
  String get accountNone => '無';

  @override
  String accountUseOne(int count) {
    return '使用 1 次（共 $count 次）';
  }

  @override
  String get accountDeleteFooter => '刪除帳號會移除你的對話、檔案和點數。30 天內可聯絡客服取消刪除。';

  @override
  String get accountSignOut => '登出';

  @override
  String get accountDelete => '刪除帳號';

  @override
  String accountUsedPercent(int percent) {
    return '已使用 $percent%';
  }

  @override
  String get accountResetsNow => '現在重設';

  @override
  String get accountResetsTomorrow => '明天重設';

  @override
  String get accountResetsYesterday => '昨天已重設';

  @override
  String get accountResetsNextWeek => '下週重設';

  @override
  String get accountResetsLastWeek => '上週已重設';

  @override
  String accountResetsIn(String quantity) {
    return '$quantity後重設';
  }

  @override
  String accountResetsAgo(String quantity) {
    return '$quantity前已重設';
  }

  @override
  String accountSeconds(int count) {
    return '$count 秒';
  }

  @override
  String accountMinutes(int count) {
    return '$count 分鐘';
  }

  @override
  String accountHours(int count) {
    return '$count 小時';
  }

  @override
  String accountDays(int count) {
    return '$count 天';
  }

  @override
  String accountWeeks(int count) {
    return '$count 週';
  }

  @override
  String get accountDeleteTitle => '要刪除你的帳號嗎？';

  @override
  String get accountDeleteBody => '30 天後將無法復原。請輸入 DELETE 以確認。';

  @override
  String get accountTypeDelete => '輸入 DELETE';

  @override
  String get accountSignOutTitle => '要登出 DJL Cloud 嗎？';

  @override
  String get notificationsTitle => '通知';

  @override
  String get notificationsMarkAllRead => '全部標為已讀';

  @override
  String get notificationsCaughtUp => '沒有新通知';

  @override
  String get notificationsEmptyHint => '已完成的任務會顯示在這裡。';

  @override
  String get notificationsTaskComplete => '任務已完成';

  @override
  String get notificationsLoadMore => '載入更多';

  @override
  String notificationsStatus(String status) {
    String _temp0 = intl.Intl.selectLogic(status, {
      'succeeded': '已完成',
      'failed': '失敗',
      'other': '$status',
    });
    return '$_temp0';
  }

  @override
  String get notificationsTaskStopped => '任務已停止';

  @override
  String get notificationsTaskFinished => '任務已完成';

  @override
  String get notificationsOpenResult => '開啟 DJL 查看結果';

  @override
  String get notificationsDismiss => '關閉通知';

  @override
  String get reportOffensive => '冒犯或仇恨內容';

  @override
  String get reportHarmful => '有害或危險內容';

  @override
  String get reportWrong => '錯誤或誤導內容';

  @override
  String get reportOther => '其他問題';

  @override
  String get reportThanks => '謝謝你的回報，我們會審查這則回答。';

  @override
  String get reportTitle => '檢舉這則回答';

  @override
  String get reportRateLimited => '檢舉次數過多，請稍後再試。';

  @override
  String get reportFailed => '無法送出檢舉。請再試一次。';

  @override
  String get reportIntro => 'DJL 會審查檢舉內容，確保回答安全。這則回答有什麼問題？';

  @override
  String get reportDetailsHint => '補充詳細資訊（選填）';

  @override
  String get reportSending => '正在傳送…';

  @override
  String get reportSend => '送出檢舉';

  @override
  String get attachmentsNoApp => '沒有可以開啟這個檔案的 App。請選擇要傳送到哪個 App。';

  @override
  String get attachmentsOpenFailed => '無法開啟這個檔案';

  @override
  String get attachmentsCheckMac => '請確認你的電腦已連線，然後再試一次。';

  @override
  String get attachmentsImageUnshowable => '這張圖片無法在這裡顯示';

  @override
  String get attachmentsOpenElsewhere => '在其他 App 中開啟';

  @override
  String get attachmentsOpen => '開啟';

  @override
  String get attachmentsShare => '分享';

  @override
  String get imagesSquare => '方形';

  @override
  String get imagesLandscape => '橫向';

  @override
  String get imagesPortrait => '直向';

  @override
  String get imagesOnePerRequest => '每次產生一張圖片。DJL 處理期間你可以離開對話。';

  @override
  String get imagesCreate => '產生圖片';

  @override
  String get imagesMakeYours => '創作屬於你的作品。';

  @override
  String get imagesDescribe => '描述你想要的主體、風格和細節。';

  @override
  String get imagesPromptHint => '晨光中安靜的工作室…';

  @override
  String get imagesShape => '比例';

  @override
  String get imagesNotConfigured => '這個伺服器尚未設定圖片產生功能。你已儲存的圖片仍可使用。';

  @override
  String get imagesStarting => '正在開始…';

  @override
  String get imagesOpenImage => '開啟圖片';

  @override
  String get imagesGenerated => '產生的圖片';

  @override
  String get imagesOpenChat => '開啟對話';

  @override
  String get imagesActions => '圖片操作';

  @override
  String get imagesEditInChat => '在對話中編輯';

  @override
  String get imagesTitle => '圖片';

  @override
  String get imagesYourImages => '你的圖片';

  @override
  String get imagesEmpty => '產生的圖片會顯示在這裡，隨時可以儲存或分享。';

  @override
  String get imagesEmptyNotConfigured => '尚未設定圖片產生功能。已儲存的圖片會顯示在這裡。';

  @override
  String get imagesLoadMore => '載入更多';

  @override
  String get imagesYourImage => '你的圖片';

  @override
  String get imagesShare => '分享';

  @override
  String get imagesSaveToPhotos => '存到「照片」';

  @override
  String get imagesSaved => '已存到「照片」。';

  @override
  String get authSocialNotConfigured => '這個 App 尚未設定這種登入方式，請使用電子郵件繼續。';

  @override
  String get authSocialOpenFailed => '無法開啟登入頁面，請再試一次。';

  @override
  String get authSignInOptionsFailed => '無法載入登入方式。';

  @override
  String get authCloudSignInFailed => '無法登入 DJL Cloud，請再試一次。';

  @override
  String get authSecureStorageFailed => '無法開啟安全儲存空間。請解鎖裝置後再試一次。';

  @override
  String get authCheckEmailForCode => '請到電子郵件信箱查看驗證碼。';

  @override
  String get authRequestSent => '要求已送出，請查看電子郵件信箱。';

  @override
  String get authCloudDataNotCleared => '部分已儲存的 Cloud 資料無法清除。';

  @override
  String get authLinkOpenFailed => '無法開啟這個連結，請再試一次。';

  @override
  String get authWelcomeTitle => '歡迎使用 DJL';

  @override
  String get authWelcomeSubtitle => '你的想法、對話和電腦，\n盡在 DJL。';

  @override
  String get authRetrySignInOptions => '重新載入登入方式';

  @override
  String get authLoadingSignInOptions => '正在載入登入方式';

  @override
  String get authContinueWithApple => '透過 Apple 繼續';

  @override
  String get authContinueWithGoogle => '透過 Google 繼續';

  @override
  String get authContinueWithEmail => '透過電子郵件繼續';

  @override
  String get authPairWithMac => '與電腦配對';

  @override
  String get authNoMacHint => '沒有電腦？登入後就能透過 DJL Cloud 對話。';

  @override
  String get authTerms => '服務條款';

  @override
  String get authPrivacy => '隱私權政策';

  @override
  String get authVerifyAndContinue => '驗證並繼續';

  @override
  String get authSignIn => '登入';

  @override
  String get authEmailMeCode => '寄驗證碼到我的信箱';

  @override
  String get authCreateAccount => '建立帳號';

  @override
  String get authSignInIncomplete => '無法完成登入，請再試一次。';

  @override
  String get authPassword => '密碼';

  @override
  String get authEmailCode => '電子郵件驗證碼';

  @override
  String get authName => '名稱';

  @override
  String get authEmail => '電子郵件';

  @override
  String get authSixDigitCode => '6 位數驗證碼';

  @override
  String authCodeSent(String email) {
    return '驗證碼已寄到 $email，10 分鐘內有效。';
  }

  @override
  String get authCreateAccountHint => '密碼至少需要 10 個字元。我們會寄驗證碼到你的信箱，以確認電子郵件地址。';

  @override
  String get authResendCode => '重新寄送驗證碼';

  @override
  String authResendIn(int seconds) {
    return '$seconds 秒後可重新寄送';
  }

  @override
  String get authUseAnotherEmail => '使用其他電子郵件';

  @override
  String get authForgotPassword => '忘記密碼？';

  @override
  String get authResetPassword => '重設密碼';

  @override
  String get authPasswordUpdated => '密碼已更新';

  @override
  String get authSignInWithNewPassword => '請使用新密碼登入。';

  @override
  String get authBackToSignIn => '返回登入';

  @override
  String get authNewPassword => '新密碼';

  @override
  String get authRecoveryHint => '如果這個電子郵件已註冊帳號，我們會寄送一組復原碼。';

  @override
  String get authRecoveryCodeHint => '請輸入復原碼，並設定 10–256 個字元的新密碼。';

  @override
  String get authSendRecoveryCode => '寄送復原碼';

  @override
  String get chatUiWorktreeHandoffFailed => '無法移交到工作樹';

  @override
  String get chatUiOk => '好';

  @override
  String get chatUiSelectFolder => '選擇資料夾';

  @override
  String get chatUiBrowseFolders => '瀏覽本機資料夾…';

  @override
  String get chatUiBranchOpenElsewhere => '分支已在別處開啟';

  @override
  String chatUiBranchOpenElsewhereChat(String branch) {
    return '「$branch」已在另一個工作樹中簽出。請開啟那個對話繼續。';
  }

  @override
  String chatUiBranchOpenElsewhereSidebar(String branch) {
    return '「$branch」已在另一個工作樹中簽出。請從側邊欄開啟那個對話繼續。';
  }

  @override
  String get chatUiOpenChat => '開啟對話';

  @override
  String get chatUiWorktreeChatGone => '這個工作樹對話已無法使用，請從側邊欄開啟。';

  @override
  String get chatUiPhotoLibrary => '照片圖庫';

  @override
  String get chatUiTakePhoto => '拍照';

  @override
  String get chatUiPlanMode => '計畫模式';

  @override
  String get chatUiFastMode => '快速模式';

  @override
  String get chatUiImage => '圖片';

  @override
  String get chatUiOpensThreadLocation => '開啟對話位置';

  @override
  String get chatUiDesktopChat => '電腦對話';

  @override
  String get chatUiNewThread => '新對話';

  @override
  String get chatUiNewThreadHint => '在下方選擇由誰來做。每個都使用你 Mac 上自己的登入。';

  @override
  String chatUiTryPrompt(String prompt) {
    return '試試：$prompt';
  }

  @override
  String get chatUiAgentDock => '代理';

  @override
  String chatUiAgentChooseModel(String agent, String model) {
    return '$agent，$model。選擇模型';
  }

  @override
  String get chatUiHandOffToDesktop => '移交到電腦繼續';

  @override
  String get chatUiHandOffToLocal => '移交到本機繼續';

  @override
  String get chatUiHandOffToWorktree => '移交到工作樹繼續';

  @override
  String get chatUiGoal => '目標';

  @override
  String get chatUiForkChat => '分岔這個對話';

  @override
  String get chatUiForkIntoFolder => '分岔到另一個資料夾';

  @override
  String get chatUiForkIntoWorktree => '分岔到新的工作樹';

  @override
  String get chatUiWorkspaceFiles => '工作區檔案';

  @override
  String get chatUiTurnChanges => '每輪變更與還原';

  @override
  String get chatUiRefreshFromDesktop => '從電腦重新整理';

  @override
  String get chatUiDesktopDisconnected => '電腦已中斷連線，你的訊息尚未重新傳送。';

  @override
  String get chatUiLinkedPositionUnavailable => '已載入的歷史記錄中找不到連結的位置。';

  @override
  String get chatUiReviewResponseChanges => '查看這則回覆的具體變更';

  @override
  String get chatUiResponseUndone => '已復原這則回覆';

  @override
  String get chatUiUndoResponse => '復原這則回覆';

  @override
  String get chatUiApprovalRequired => '需要你核准';

  @override
  String get chatUiApprovalSent => '已回覆，正在等待電腦。';

  @override
  String get chatUiDecline => '拒絕';

  @override
  String get chatUiApproveOnce => '核准一次';

  @override
  String get chatUiBranch => '分支';

  @override
  String get chatUiPreparingWorktree => '正在準備工作樹…';

  @override
  String get chatUiNewWorktree => '新的工作樹';

  @override
  String chatUiGoalChip(String status, String elapsed) {
    return '目標$status · $elapsed';
  }

  @override
  String get chatUiReturnToParent => '返回上層對話';

  @override
  String chatUiReturnTo(String title) {
    return '返回「$title」';
  }

  @override
  String get chatUiAskDjl => '問問 DJL';

  @override
  String get chatUiFollowUp => '繼續追問';

  @override
  String get workspaceRestoreFailed => '電腦端未確認還原，請先重新整理再重試。';

  @override
  String workspaceRestoredFiles(int count) {
    return '已還原 $count 個檔案。';
  }

  @override
  String get workspaceBackupSaved => '備份檢查點已儲存在你的電腦上。';

  @override
  String get workspaceNoLocalFolders => '這台裝置上沒有可用的本機資料夾。';

  @override
  String get workspaceUndoReviewChanged => '回覆或連線已變更，請重新開啟這個確認頁面。';

  @override
  String get workspaceUndoPreviewFailed => '無法預覽具體的修補檔。請先重新整理確認頁面再重試。';

  @override
  String get workspaceUndoRepositoryChanged => '回覆或儲存庫已變更，請重新開啟這個確認頁面。';

  @override
  String get workspaceUndoResultUnknownChanged => '連線或回覆已變更，復原結果不明；請重新整理後查看。';

  @override
  String get workspaceUndoRefused => '電腦端未復原這則回覆。請查看目前的衝突和已暫存的檔案。';

  @override
  String get workspaceUndoResultUnknown => '復原結果不明。請先重新整理並查看具體的修補檔，再試一次。';

  @override
  String get workspaceUndoSaveAfterSuccessFailed =>
      '復原已成功，但儲存或重新整理本機結果失敗。請重新連線以核對檔案。';

  @override
  String get workspaceUndoSaveFailed => '無法儲存復原結果。請重新連線並查看目前的檔案。';

  @override
  String get workspaceUndoTitle => '復原這則回覆';

  @override
  String workspaceUndoWorkspace(String path) {
    return '工作區：$path';
  }

  @override
  String get workspaceUndoIntro =>
      '請查看這則回覆做出的具體變更。在反向修補檔可以套用的地方，之後的編輯會保留。確認時，電腦端會再次檢查衝突。';

  @override
  String get workspaceUndoOverlap => '其他回覆也變更了這些檔案。請仔細查看：復原可能會影響這個對話或其他對話中的變更。';

  @override
  String get workspaceUndoUncertain => '上一次復原的結果不明。請先重新整理這個確認頁面並檢查目前的檔案，再確認重試。';

  @override
  String get workspaceUndoStale => '這個確認頁面已過期。請關閉後重新開啟該回覆。';

  @override
  String get workspaceUndoDone => '這則回覆已復原。';

  @override
  String workspaceUndoStagedBlock(String files) {
    return '已暫存的檔案導致無法復原：$files';
  }

  @override
  String workspaceUndoConflict(String conflict) {
    return '衝突：$conflict';
  }

  @override
  String get workspaceUndoCannotReverse => '電腦端無法安全地反轉這個修補檔。';

  @override
  String get workspaceClose => '關閉';

  @override
  String get workspaceRefreshReview => '重新整理確認頁面';

  @override
  String get workspaceUndoResponse => '復原回覆';

  @override
  String get workspaceConflictFallback => '衝突';

  @override
  String get workspaceAlreadyUndone => '這則回覆已經復原過了。';

  @override
  String get workspaceStillRunning => '這則回覆仍在進行中。';

  @override
  String get workspaceNoDesktopWorkspace => '這則回覆沒有對應的電腦工作區。';

  @override
  String get workspaceNoPatchCaptured => '沒有擷取到支援的回覆修補檔。';

  @override
  String get workspaceRestoreTitle => '要將工作區還原到這一輪之前嗎？';

  @override
  String get workspaceRestoreBody =>
      '這會取代目前的工作區檔案，並刪除未追蹤的檔案。還原前請查看受影響的檔案。電腦會先儲存一個備份檢查點。';

  @override
  String get workspaceNoAffectedFiles => '沒有回報受影響的檔案。';

  @override
  String get workspaceStagedFiles => '已暫存的檔案';

  @override
  String get workspaceUntrackedFiles => '未追蹤的檔案';

  @override
  String get workspaceRestoreFiles => '還原檔案';

  @override
  String get workspaceTurnChanges => '本輪變更';

  @override
  String get workspaceReloadTurnChanges => '重新載入本輪變更';

  @override
  String get workspaceConversationTurn => '對話輪次';

  @override
  String workspaceTurnNumber(int number) {
    return '第 $number 輪';
  }

  @override
  String get workspaceNoSavedChanges => '這一輪沒有儲存的變更。';

  @override
  String get workspaceNoCompletedTurns => '還沒有已完成的輪次。';

  @override
  String get workspaceChooseTurn => '選擇一個輪次，查看它儲存的工作區變更。';

  @override
  String get workspaceStopBeforeRestore => '請先停止正在進行的這一輪，再還原檔案。';

  @override
  String get workspacePreviewRestore => '預覽還原到這一輪之前';

  @override
  String get workspaceFileFallbackTitle => '工作區檔案';

  @override
  String get workspaceCopyFileContents => '複製檔案內容';

  @override
  String get workspaceFileContentsCopied => '已複製檔案內容。';

  @override
  String get workspaceReloadFile => '重新載入檔案';

  @override
  String get workspaceFilePathOnMac => '你的電腦上的檔案路徑';

  @override
  String get workspaceSegmentText => '文字';

  @override
  String get workspaceSegmentImage => '圖片';

  @override
  String get workspaceOpen => '開啟';

  @override
  String get workspaceSvgRenderFailed => '無法顯示這個 SVG。';

  @override
  String get workspaceImageRenderFailed => '這台裝置無法顯示這種圖片格式。';

  @override
  String get workspaceOpenFileToPreview => '開啟一個工作區檔案即可預覽。';

  @override
  String get workspaceSavedToPhotos => '已存到「照片」。';

  @override
  String get workspaceImageTitle => '圖片';

  @override
  String get workspaceOk => '好';

  @override
  String get workspaceLoadingFile => '正在載入檔案';

  @override
  String get workspaceUnableToLoadFile => '無法載入檔案。';

  @override
  String get workspaceRetry => '重試';

  @override
  String get workspaceCloseFilePreview => '關閉檔案預覽';

  @override
  String get workspaceDone => '完成';

  @override
  String get workspaceFindInFile => '在檔案中尋找';

  @override
  String workspaceLineCount(int count) {
    return '$count 行';
  }

  @override
  String workspaceByteCount(int count) {
    return '$count 位元組';
  }

  @override
  String get workspaceCloseSvgPreview => '關閉 SVG 預覽';

  @override
  String get workspaceReloadSvgPreview => '重新載入 SVG 預覽';

  @override
  String get workspaceShare => '分享';

  @override
  String get workspaceSaveToPhotos => '存到「照片」';

  @override
  String get workspaceUnableToDisplayImage => '無法顯示圖片。';

  @override
  String get workspaceFileContents => '檔案內容';

  @override
  String get workspaceSearching => '正在搜尋…';

  @override
  String workspaceMatchPosition(int index, int total) {
    return '$index/$total';
  }

  @override
  String get workspacePreviousMatch => '上一個符合項目';

  @override
  String get workspaceNextMatch => '下一個符合項目';

  @override
  String get workspaceCloseFind => '關閉尋找';

  @override
  String get workspaceAddLocalFolder => '新增本機資料夾';

  @override
  String get workspaceCreateFolderOnMac => '在電腦上新增資料夾';

  @override
  String get workspaceUse => '使用';

  @override
  String get workspaceParentFolder => '上層資料夾';

  @override
  String get workspaceSearchingFolders => '正在搜尋資料夾…';

  @override
  String get workspaceLoading => '正在載入';

  @override
  String get workspaceNoMatchingFolders => '這個資料夾下沒有符合的資料夾。';

  @override
  String get workspaceNoChildFolders => '這裡沒有子資料夾。';

  @override
  String get workspaceSearchFolders => '搜尋資料夾';

  @override
  String get workspaceClearFolderSearch => '清除資料夾搜尋';

  @override
  String get workspaceLocations => '位置';

  @override
  String get workspaceCurrentFolder => '目前資料夾';

  @override
  String get workspaceLoadingFolders => '正在載入資料夾…';

  @override
  String get workspaceNoFolderSelected => '未選擇資料夾。';

  @override
  String get workspaceMatchingFolders => '符合的資料夾';

  @override
  String get workspaceFolders => '資料夾';

  @override
  String get workspaceNewFolder => '新增資料夾';

  @override
  String get workspaceNewFolderBody => '在你的裝置上建立這個資料夾，並在其中開始對話。';

  @override
  String get workspaceFolderName => '資料夾名稱';

  @override
  String get workspaceCreate => '建立';

  @override
  String get workspaceDesktopChangedPicker => '已連線的電腦已變更，請重新開啟專案選擇器。';

  @override
  String get workspaceDesktopChanged => '已連線的電腦已變更，請重新開啟這個工作區。';

  @override
  String get workspaceChooseWorkspaceFirst => '請先在電腦上選擇一個工作區。';

  @override
  String get workspaceNoTextInPreview => '檔案預覽中沒有文字。請從工作區重新載入。';

  @override
  String get workspaceNoImageInPreview => '圖片預覽中沒有圖片資料。請從工作區重新載入。';

  @override
  String get workspaceRestorePreviewOtherWorkspace => '這個還原預覽屬於另一個工作區，請重新預覽。';

  @override
  String get cloudChatNewChat => '新對話';

  @override
  String get cloudChatLostConnection => '連線已中斷。點一下「重新連線」以繼續接收回覆。';

  @override
  String get cloudChatImageToEdit => '要編輯的圖片';

  @override
  String get cloudChatNoContent => '沒有回覆內容。';

  @override
  String get cloudChatThinking => '正在思考…';

  @override
  String get cloudChatResponseStopped => '回覆已停止。';

  @override
  String get cloudChatResponseFailed => '回覆失敗。';

  @override
  String get cloudChatWaitingForUsageReset => '正在等待用量重設。';

  @override
  String get cloudChatModelChoiceLoadFailed => '無法載入你儲存的模型選擇，請重試。';

  @override
  String get cloudChatModelChoiceSaveFailed => '無法儲存你的模型選擇，請重試。';

  @override
  String get cloudChatDraftSaveFailed => '無法儲存草稿。請保留這裡的文字並重試。';

  @override
  String get cloudChatDraftLoadFailed => '無法載入已儲存的草稿，請先重試再編輯。';

  @override
  String get cloudChatInterruptedImage => '中斷的圖片要求已安全保存。重試即可查看結果。';

  @override
  String get cloudChatInterruptedMessage => '中斷的訊息已安全保存。重試即可查看結果。';

  @override
  String get cloudChatModelCannotViewImages => '傳送這個附件前，請選擇一個能辨識圖片的模型。';

  @override
  String get cloudChatImageGenerationUnavailable => '這項服務未設定圖片產生功能。';

  @override
  String get cloudChatUseBankedResetTitle => '要使用一次儲備重設嗎？';

  @override
  String get cloudChatUseBankedResetBody =>
      '你的 5 小時限額和每週限額會立即重新計算，本週也會從今天重新開始。';

  @override
  String get cloudChatUseReset => '使用重設';

  @override
  String get cloudChatLimitFreesSoon => '限額很快就會恢復。';

  @override
  String get cloudChatResetsNow => '限額現在已重設。';

  @override
  String get cloudChatResetsTomorrow => '限額將在明天重設。';

  @override
  String cloudChatResetsInDays(int days) {
    return '限額將在 $days 天後重設。';
  }

  @override
  String cloudChatResetsOn(String date) {
    return '限額將在 $date 重設。';
  }

  @override
  String get cloudChatResetsInAMoment => '限額馬上就會重設。';

  @override
  String cloudChatResetsInMinutes(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: '限額將在 $minutes 分鐘後重設。',
    );
    return '$_temp0';
  }

  @override
  String cloudChatResetsInHours(int hours) {
    String _temp0 = intl.Intl.pluralLogic(
      hours,
      locale: localeName,
      other: '限額將在 $hours 小時後重設。',
    );
    return '$_temp0';
  }

  @override
  String get cloudChatUsageLimitReached => '你已達到用量上限';

  @override
  String get cloudChatRetryUsage => '重新載入用量';

  @override
  String cloudChatUseBankedReset(int count) {
    return '使用儲備重設（剩餘 $count 次）';
  }

  @override
  String get cloudChatPickerFailed => '無法開啟選擇器，請再試一次。';

  @override
  String get cloudChatModel => '模型';

  @override
  String get cloudChatShareLink => '分享連結';

  @override
  String get cloudChatTaskPrompt => '想讓 DJL 做什麼？';

  @override
  String get cloudChatHowCanIHelp => '有什麼可以幫你？';

  @override
  String get cloudChatTaskHint => '開始一項任務，完成後再回來查看結果。';

  @override
  String cloudChatStepProgress(String step, String total) {
    return '第 $step 步，共 $total 步';
  }

  @override
  String get cloudChatRetry => '重試';

  @override
  String get cloudChatRetryDraft => '重試草稿';

  @override
  String get cloudChatRetryModelChoice => '重新載入模型選擇';

  @override
  String get cloudChatMessageHint => '傳訊息給 DJL';

  @override
  String get cloudChatAttachTooltip => '附加檔案或圖片';

  @override
  String get cloudChatCreateImage => '產生圖片';

  @override
  String get cloudChatChooseFile => '選擇檔案';

  @override
  String get cloudChatPhotoLibrary => '照片圖庫';

  @override
  String get cloudChatCamera => '相機';

  @override
  String get cloudChatTaskMode => '任務模式';

  @override
  String get cloudChatTask => '任務';

  @override
  String get cloudChatStopDictation => '停止聽寫';

  @override
  String get cloudChatStartDictation => '開始聽寫';

  @override
  String get cloudChatStopResponse => '停止回覆';

  @override
  String get cloudChatSendMessage => '傳送訊息';

  @override
  String get cloudChatEditMessage => '編輯訊息';

  @override
  String get cloudChatSend => '傳送';

  @override
  String get cloudChatDisableWordWrap => '關閉自動換行';

  @override
  String get cloudChatEnableWordWrap => '開啟自動換行';

  @override
  String get cloudChatCopied => '已複製';

  @override
  String get cloudChatCopyCode => '複製程式碼';

  @override
  String get cloudChatCodeLabel => '程式碼';

  @override
  String get cloudChatEdit => '編輯';

  @override
  String get cloudChatPreviousBranch => '上一個版本';

  @override
  String get cloudChatNextBranch => '下一個版本';

  @override
  String get cloudChatCopyMessage => '複製訊息';

  @override
  String get cloudChatRegenerateReply => '重新產生回覆';

  @override
  String get cloudChatStopReading => '停止朗讀';

  @override
  String get cloudChatReadAloud => '朗讀';

  @override
  String get cloudChatReportAnswer => '檢舉這則回答';

  @override
  String cloudChatToolResult(String name, String status) {
    return '$name · $status';
  }

  @override
  String get cloudChatToolFailed => '失敗';

  @override
  String get cloudChatToolDone => '完成';

  @override
  String get cloudChatNeedsNewerVersion => '這則訊息包含需要較新版本才能顯示的內容。';

  @override
  String get cloudChatImageUnavailableRetry => '無法顯示圖片 · 重試';

  @override
  String get cloudChatConversationImage => '對話圖片';

  @override
  String get cloudChatImageDisplayFailed => '無法顯示這張圖片。';

  @override
  String get cloudChatShareFailed => '無法開啟分享，請再試一次。';

  @override
  String get cloudChatShareLinkCreated => '已建立分享連結';

  @override
  String get cloudChatShareLinkBody => '任何取得連結的人都能查看這個對話目前的內容。之後傳送的訊息不會被分享。';

  @override
  String get cloudChatCopyLink => '複製連結';

  @override
  String get cloudChatShare => '分享';

  @override
  String get conversationsPinned => '已置頂';

  @override
  String get conversationsPinnedEmpty => '長按對話即可置頂。';

  @override
  String get conversationsRecentEmpty => '你的對話會顯示在這裡。';

  @override
  String get conversationsCloudConversationHint => 'Cloud 對話';

  @override
  String get conversationsChat => '對話';

  @override
  String get conversationsSearchChats => '搜尋對話';

  @override
  String get conversationsRemote => '遠端';

  @override
  String get conversationsRecentChats => '最近的對話';

  @override
  String get conversationsLoadMore => '載入更多';

  @override
  String get conversationsSettings => '設定';

  @override
  String get conversationsArchivedChats => '已封存的對話';

  @override
  String get conversationsRestore => '還原';

  @override
  String get conversationsNoArchivedChats => '沒有已封存的對話';

  @override
  String get conversationsPin => '置頂';

  @override
  String get conversationsUnpin => '取消置頂';

  @override
  String get conversationsRename => '重新命名';

  @override
  String get conversationsArchive => '封存';

  @override
  String get conversationsDelete => '刪除';

  @override
  String get conversationsDeleteChatQuestion => '要刪除這個對話嗎？';

  @override
  String get plansCompleted => '已完成';

  @override
  String get plansInProgress => '進行中';

  @override
  String get plansPending => '待處理';

  @override
  String get plansOpenActivePlan => '開啟目前的計畫';

  @override
  String get plansPlan => '計畫';

  @override
  String plansStepOf(int current, int total) {
    return '第 $current 步，共 $total 步';
  }

  @override
  String plansStepFraction(int current, int total) {
    return '第 $current/$total 步';
  }

  @override
  String plansStatusValue(String status, String position) {
    return '$status，$position';
  }

  @override
  String get plansImage => '圖片';

  @override
  String get plansActivePlan => '目前的計畫';

  @override
  String get plansDone => '完成';

  @override
  String get plansNoLongerAvailable => '這個計畫已無法使用。';

  @override
  String get plansProposedPlan => '建議的計畫';

  @override
  String get plansCollapsePlan => '收合計畫';

  @override
  String get plansExpandPlan => '展開計畫';

  @override
  String get plansCollapse => '收合';

  @override
  String get plansExpand => '展開';

  @override
  String get plansStarting => '正在開始…';

  @override
  String get plansImplement => '開始執行';

  @override
  String get plansNextStepQuestion => '接下來要讓 Codex 做什麼？';

  @override
  String get plansNextStepHeader => '下一步';

  @override
  String get voiceAllowMicrophone => '請在裝置設定中允許使用麥克風和語音辨識，才能聽寫。';

  @override
  String get voiceDictationUnavailable => '這個語言或裝置不支援裝置端聽寫。你仍然可以手動輸入訊息。';

  @override
  String get voiceSpeechAccessRequired =>
      '請在裝置設定中允許使用麥克風和語音辨識，並確認你的語言支援裝置端語音辨識。';

  @override
  String get voiceInputUnavailable => '無法使用語音輸入。你仍然可以手動輸入訊息。';

  @override
  String get voiceStopFailed => '無法停止語音輸入。';

  @override
  String get voicePlaybackUnavailable => '這台裝置無法朗讀。';

  @override
  String get voiceStopUnclean => '語音未能正常停止。請先關閉這個畫面再繼續。';

  @override
  String get goalsStatusActive => '進行中';

  @override
  String get goalsStatusPaused => '已暫停';

  @override
  String get goalsStatusBlocked => '受阻';

  @override
  String get goalsStatusUsageLimited => '已達用量上限';

  @override
  String get goalsStatusBudgetLimited => '已達預算上限';

  @override
  String get goalsStatusComplete => '已完成';

  @override
  String goalsTokenUsage(String used, String budget) {
    return '$used / $budget Token';
  }

  @override
  String get goalsUnsupported => '目前的執行環境不支援目標。請在你的電腦上更新 Codex 並開啟目標功能。';

  @override
  String get goalsEphemeral => '目標需要已儲存的對話，而這是一個臨時對話。';

  @override
  String get goalsDesktopChanged => '已連線的電腦已變更，請重新開啟這個目標。';

  @override
  String get goalsOtherChatGoal => '執行環境傳回了另一個對話的目標。';

  @override
  String get goalsBudgetInvalid => 'Token 預算必須是正整數。';

  @override
  String get goalsUnexpectedResponse => '執行環境傳回了非預期的目標回應。';

  @override
  String get goalsReconnect => '請重新連線到電腦，再管理這個目標。';

  @override
  String get goalsDescribeFirst => '請先描述目標。';

  @override
  String get goalsReplaceTitle => '要取代目前的目標嗎？';

  @override
  String get goalsReplaceBody => '這個目標尚未完成。取代後會開始新的目標，並重新計算用量。';

  @override
  String get goalsReplaceAction => '取代目標';

  @override
  String get goalsClearTitle => '要清除這個目標嗎？';

  @override
  String get goalsClearBody => '電腦端會停止推進這個目標，並清除它的進度記錄。';

  @override
  String get goalsClearAction => '清除目標';

  @override
  String get goalsTitle => '目標';

  @override
  String get goalsReload => '重新載入目標';

  @override
  String get goalsShowingLastKnown => '正在顯示最近一次取得的目標。重新連線後即可管理。';

  @override
  String get goalsNewGoal => '新目標';

  @override
  String get goalsEditGoal => '編輯目標';

  @override
  String get goalsDescribeHint => '描述想要的結果、如何驗證，以及哪些地方不能退步。';

  @override
  String get goalsObjective => '目標內容';

  @override
  String get goalsBudgetLabel => 'Token 預算（選填）';

  @override
  String get goalsBudgetHelper => '留空表示不設定 Token 預算。';

  @override
  String get goalsStart => '開始目標';

  @override
  String get goalsSave => '儲存目標';

  @override
  String get goalsCancelEditing => '取消編輯';

  @override
  String goalsTokensRemaining(String tokens) {
    return '剩餘 $tokens Token';
  }

  @override
  String get goalsActiveExplainer => '對話閒置時，電腦端會繼續推進這個目標，直到完成、暫停或達到上限。';

  @override
  String get goalsPause => '暫停目標';

  @override
  String get goalsResume => '繼續目標';

  @override
  String get goalsEditObjective => '編輯目標內容';

  @override
  String get groupsKindSpreadsheet => '試算表';

  @override
  String get groupsKindText => '文字';

  @override
  String get groupsKindArchive => '壓縮檔';

  @override
  String get groupsKindImage => '圖片';

  @override
  String get groupsKindVideo => '影片';

  @override
  String get groupsKindAudio => '音訊';

  @override
  String get groupsKindFile => '檔案';

  @override
  String get groupsMacUnreachable => '無法連線到你的電腦，請再試一次。';

  @override
  String get groupsCreateFailed => '無法建立群組，請再試一次。';

  @override
  String get groupsNewGroup => '新增群組';

  @override
  String get groupsChooseMembers => '選擇要加入群組的成員。';

  @override
  String get groupsNameOptional => '名稱（選填）';

  @override
  String get groupsCreateGroup => '建立群組';

  @override
  String groupsCreateGroupWith(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '建立群組（$count 個智慧體）',
    );
    return '$_temp0';
  }

  @override
  String get groupsSignInOnMac => '請先在電腦上登入再使用';

  @override
  String get groupsUpdateMacTitle => '請更新電腦上的 DJL';

  @override
  String get groupsUpdateMacBody => '群組對話需要電腦上安裝最新版 DJL。請先在電腦上更新，然後再回來。';

  @override
  String get groupsConnectMacTitle => '連線到你的電腦';

  @override
  String get groupsConnectMacBody => '群組對話儲存在你的電腦上，連線後就會顯示在這裡。';

  @override
  String get groupsLoadFailed => '無法載入你的群組';

  @override
  String get groupsEmptyTitle => '把你的智慧體拉進同一個群組';

  @override
  String get groupsEmptyBody => '只要問一次，Claude、Codex 和其他智慧體就會一起回答。';

  @override
  String groupsMemberWriting(String name) {
    return '$name 正在輸入';
  }

  @override
  String groupsAgentsWriting(int count) {
    return '$count 個智慧體正在輸入';
  }

  @override
  String get groupsPausedWaiting => '已暫停，等你決定';

  @override
  String groupsAgentCount(int count) {
    return '$count 個智慧體';
  }

  @override
  String get groupsMacDidNotKeepFile => '你的電腦沒有保留這個檔案。';

  @override
  String get groupsFileStillSending => '這個檔案仍在傳送中。';

  @override
  String get groupsMacTimeout => '你的電腦沒有及時回應。請確認電腦上的 DJL 已開啟。';

  @override
  String get groupsMacNotConnected => '你的電腦目前未連線。';

  @override
  String groupsRemoveAttachment(String name) {
    return '移除「$name」';
  }

  @override
  String get groupsSendingFiles => '正在傳送檔案';

  @override
  String groupsImageNamed(String name) {
    return '圖片 $name';
  }

  @override
  String get groupsAttach => '附加檔案';

  @override
  String get groupsPhotos => '相片';

  @override
  String get groupsFiles => '檔案';

  @override
  String groupsFileUnsupported(String name) {
    return '無法傳送「$name」。支援相片、PDF、Word、Excel、PowerPoint、文字和程式碼檔案。';
  }

  @override
  String groupsFileTooLarge(String name, String size) {
    return '「$name」超過 $size。';
  }

  @override
  String groupsTooManyFiles(int count) {
    return '每則訊息最多可附加 $count 個檔案。';
  }

  @override
  String get groupsOpenFailed => '無法開啟，請再試一次。';

  @override
  String get groupsAskEveryoneTitle => '要問所有人嗎？';

  @override
  String groupsAskEveryoneBody(int count) {
    return '全部 $count 個智慧體都會回覆這則訊息。';
  }

  @override
  String get groupsDontAskAgain => '不再詢問';

  @override
  String get groupsAskEveryone => '問所有人';

  @override
  String get groupsGroupGone => '這個群組已不在你的電腦上。';

  @override
  String groupsSayHelloPrompt(String everyone) {
    return '$everyone 用一句話打個招呼。';
  }

  @override
  String get groupsReconnectingToMac => '正在重新連線到你的電腦…';

  @override
  String groupsHeaderLabel(String name, int count) {
    return '$name，$count 個智慧體';
  }

  @override
  String get groupsMembers => '成員';

  @override
  String get groupsYou => '你';

  @override
  String get groupsCouldNotReply => '無法回覆';

  @override
  String get groupsNothingToAdd => '沒有要補充的';

  @override
  String get groupsImageOnMac => '圖片在你的電腦上';

  @override
  String get groupsRemovedAgent => '已移除的智慧體';

  @override
  String get groupsWaitingTurn => '正在排隊';

  @override
  String get groupsWriting => '正在輸入';

  @override
  String get groupsAttachTooltip => '附加檔案或相片';

  @override
  String get groupsMentionAgent => '提及智慧體';

  @override
  String get groupsMessageHint => '訊息';

  @override
  String get groupsStopAgents => '停止智慧體';

  @override
  String get groupsEveryone => '所有人';

  @override
  String get groupsPausedTitle => '智慧體已暫停';

  @override
  String get groupsPausedBody => '它們已經互相討論了一段時間，還有話要說。';

  @override
  String get groupsEndItHere => '到此為止';

  @override
  String get groupsLetThemContinue => '讓它們繼續';

  @override
  String get groupsOfflineHint => '連線到電腦後，訊息會顯示在這裡。';

  @override
  String get groupsLoadingMessages => '正在載入訊息';

  @override
  String get groupsEveryoneIsHere => '大家都到齊了';

  @override
  String get groupsEmptyChatHint => '輸入 @ 選擇由誰回答。你的第一則訊息會傳給所有人。';

  @override
  String get groupsAskEveryoneToSayHello => '請大家打個招呼';

  @override
  String get groupsManageOnMac => '請在電腦上的 DJL 中新增或移除智慧體。';

  @override
  String get groupsReady => '就緒';

  @override
  String get groupsStop => '停止';

  @override
  String get guardianLiveReason => '只有在即時工作階段中才能核准重試。';

  @override
  String get guardianExpiredReason => '這次重試已無法使用。請等 Codex 再次要求執行這項操作。';

  @override
  String get guardianDesktopReason => '請在 Codex 電腦版中核准這次重試。';

  @override
  String get guardianUnsafeReason => '這項操作無法在這裡安全地重試，請在 Codex 中核准。';

  @override
  String get guardianSubmittedReason => '已送出重試核准。再試一次前，請先在 Codex 中確認。';

  @override
  String get guardianUncertainReason => '重試核准可能沒有送達 Codex。再試一次前，請先在 Codex 中確認。';

  @override
  String get guardianRequestedAction => '要求的操作';

  @override
  String get guardianRunCommand => '執行指令';

  @override
  String get guardianApplyFileChanges => '套用檔案變更';

  @override
  String guardianEditFile(String file) {
    return '編輯 $file';
  }

  @override
  String guardianEditFiles(int count, String files) {
    return '編輯 $count 個檔案：$files';
  }

  @override
  String get guardianAccessNetwork => '存取網路';

  @override
  String guardianAccessHost(String host) {
    return '存取 $host';
  }

  @override
  String get guardianRequestPermissions => '要求更多權限';

  @override
  String get guardianRequestNetwork => '要求網路權限';

  @override
  String get guardianRequestFileAccess => '要求檔案存取權限';

  @override
  String get guardianRequestNetworkAndFileAccess => '要求網路和檔案存取權限';

  @override
  String get guardianReviewing => '正在審查';

  @override
  String get guardianApproved => '已核准';

  @override
  String get guardianDenied => '已拒絕';

  @override
  String get guardianTimedOut => '已逾時';

  @override
  String get guardianStopped => '已停止';

  @override
  String guardianUpdatedStatus(String status) {
    return '已更新（$status）';
  }

  @override
  String get guardianDetailsUnavailable => '無法取得審查詳細資料。';

  @override
  String guardianAutoReviewTitle(String status) {
    return '自動審查 · $status';
  }

  @override
  String get guardianRiskLow => '低風險';

  @override
  String get guardianRiskMedium => '中風險';

  @override
  String get guardianRiskHigh => '高風險';

  @override
  String guardianRiskOther(String level) {
    return '$level 風險';
  }

  @override
  String guardianAuthorization(String value) {
    return '授權：$value';
  }

  @override
  String get guardianApprovalRecorded => '已記錄核准；重試時仍會再次審查';

  @override
  String get guardianSubmittingApproval => '正在送出重試核准…';

  @override
  String get guardianApproveOneRetry => '核准重試一次';

  @override
  String get subagentsSubagent => '子智慧體';

  @override
  String get subagentsSpawnAgent => '建立智慧體';

  @override
  String get subagentsWaitForAgents => '等待智慧體';

  @override
  String get subagentsUpdateAgent => '更新智慧體';

  @override
  String get subagentsResumeAgent => '繼續智慧體';

  @override
  String get subagentsCloseAgent => '關閉智慧體';

  @override
  String get subagentsActivity => '子智慧體活動';

  @override
  String get subagentsMetadataUnavailable => '無法取得子智慧體資訊';

  @override
  String get activityCommand => '指令';

  @override
  String get activityFileChanges => '檔案變更';

  @override
  String activityFilesChanged(int count) {
    return '$count 個檔案有變更';
  }

  @override
  String get activityToolActivity => '工具活動';

  @override
  String get activityReadFile => '讀取檔案';

  @override
  String activityReadValue(String value) {
    return '讀取 $value';
  }

  @override
  String get activitySearchFiles => '搜尋檔案';

  @override
  String activitySearchValue(String value) {
    return '搜尋 $value';
  }

  @override
  String get activityListFiles => '列出檔案';

  @override
  String activityListFilesValue(String value) {
    return '列出檔案 $value';
  }

  @override
  String get statusTaskStatus => '任務狀態';

  @override
  String get statusAllowed => '這台裝置已允許顯示任務狀態。';

  @override
  String get statusDenied => '請在裝置設定中允許顯示本機任務狀態。不開啟也能正常對話。';

  @override
  String get statusUnsupported => '這台裝置不支援任務狀態。';

  @override
  String get statusChecking => '正在檢查裝置權限…';

  @override
  String get statusEnable => '開啟';

  @override
  String get statusRefresh => '重新整理任務狀態';

  @override
  String get statusSystemSettings => '開啟「設定」';

  @override
  String pairingStateLabel(String state) {
    String _temp0 = intl.Intl.selectLogic(state, {
      'disconnected': '未連線',
      'resolving': '正在尋找',
      'connecting': '正在連線',
      'connected': '已連線',
      'offline': '電腦離線',
      'suspended': '已暫停',
      'other': '$state',
    });
    return '$_temp0';
  }

  @override
  String get settingsLanguage => '語言';

  @override
  String get settingsLanguageSystem => '跟隨系統';

  @override
  String get workspaceUndoNoExactPatch => '沒有記錄到完整、精確的變更，無法復原。';

  @override
  String get workspaceUndoRenames => '重新命名無法在這裡復原。';

  @override
  String get workspaceUndoBinary => '二進位檔案、重新命名、權限或符號連結的變更無法在這裡復原。';

  @override
  String get aboutIntro =>
      'DJL 在**你自己的電腦**上執行你的 AI 智慧體（Claude、Codex、Cursor、Gemini 等）。這支手機是它的遙控器。';

  @override
  String get aboutIntroNote =>
      '你的專案、檔案和智慧體工作階段都保留在你的電腦上。本 App 的部分版本也可以使用 DJL Cloud，這是一項擁有獨立帳號的託管聊天服務。';

  @override
  String get aboutRouteTitle => '運作方式';

  @override
  String get aboutRoutePhone => '這支手機';

  @override
  String get aboutRouteRelay => 'DJL 中繼';

  @override
  String get aboutRouteBridge => '電腦上的 DJL 橋接';

  @override
  String get aboutRouteServer => 'DJL 服務';

  @override
  String get aboutRouteAgents => '電腦上的智慧體 CLI';

  @override
  String get aboutRouteViaEncrypted => '端對端加密';

  @override
  String get aboutRouteViaLocal => '在你的電腦上';

  @override
  String aboutRouteHopLabel(String from, String to, String via) {
    return '$from 到 $to，$via';
  }

  @override
  String get aboutRouteNote =>
      '訊息一律經由中繼傳送（預設為 `api.slcor.com`，除非你的電腦指定了其他中繼），從不經過你的區域網路。接著，你的電腦會把提示傳送給每個智慧體所使用的 AI 服務商，並受該服務商的條款約束。';

  @override
  String get aboutPairingTitle => '配對';

  @override
  String get aboutPairingQr =>
      '電腦上的 QR 碼包含中繼位址、隨機工作階段 ID、電腦的公鑰和一次性**配對密鑰**，五分鐘後失效。';

  @override
  String get aboutPairingSecret =>
      '配對密鑰從不傳送給中繼，也從不儲存。手機和電腦都會證明自己知道這個密鑰，因此中繼無法配對它自己的裝置，也無法換成它自己的金鑰。';

  @override
  String get aboutPairingCode =>
      '你也可以改為輸入十個字元的配對碼，它會經過 PBKDF2（100,000 輪）強化。中繼只儲存由它衍生出的查詢碼。';

  @override
  String get aboutPairingTrust =>
      '配對後，兩台裝置會記住彼此的公開身分，之後無需再次掃描即可重新連線，直到你重設配對。一台電腦同一時間只信任一支手機。';

  @override
  String get aboutEncryptionTitle => '端對端加密';

  @override
  String get aboutSpecKeyExchange => '金鑰交換';

  @override
  String get aboutSpecKeyExchangeValue => 'X25519，每個工作階段使用新金鑰';

  @override
  String get aboutSpecIdentity => '身分';

  @override
  String get aboutSpecIdentityValue => 'Ed25519 簽章';

  @override
  String get aboutSpecKeys => '金鑰';

  @override
  String get aboutSpecKeysValue => 'HKDF-SHA256，每個方向一把金鑰';

  @override
  String get aboutSpecCipher => '加密演算法';

  @override
  String get aboutSpecReplay => '防重送';

  @override
  String get aboutSpecReplayValue => '計數器；重送或順序錯亂的訊息會被拒絕';

  @override
  String get aboutRelayTitle => '中繼能看到什麼';

  @override
  String get aboutRelayIntro =>
      '中繼只負責轉送加密訊息。它無法讀取提示、回答、檔案、圖片、語音、終端機輸出、Git 資料或核准，也不會儲存你的對話。它能看到：';

  @override
  String get aboutRelaySeesDevices => '裝置 ID 和公開身分金鑰';

  @override
  String get aboutRelaySeesName => '你電腦的顯示名稱';

  @override
  String get aboutRelaySeesIp => 'IP 位址';

  @override
  String get aboutRelaySeesTraffic => '訊息大小和時間';

  @override
  String get aboutRelaySeesPresence => '每台裝置何時上線或離線，以及配對何時到期';

  @override
  String get aboutRelaySeesPushTokens => '推播權杖（Apple 或 Google）';

  @override
  String get aboutRelaySeesPushRouting => '用於通知的對話和回合 ID，以及任務是否完成、失敗或需要你回答';

  @override
  String get aboutRelaySeesRateLimits => '限流事件';

  @override
  String aboutRelayHosting(String hosting) {
    return '中繼執行位置：$hosting';
  }

  @override
  String get aboutNotificationsTitle => '通知';

  @override
  String get aboutNotificationsBody =>
      '當任務完成或智慧體需要你回答時，你會收到一則通用通知，例如「DJL 任務已完成」，其中不含提示或回答。對於已配對的電腦，這支手機會透過加密通道把推播權杖交給電腦，再由中繼透過 Apple 或 Google 傳送通知。對於 DJL Cloud，則由 DJL Cloud 傳送。';

  @override
  String get aboutCloudTitle => 'DJL Cloud';

  @override
  String get aboutCloudBody =>
      'DJL Cloud 是一項獨立的託管服務，擁有自己的帳號（可使用 Apple、Google 或電子郵件登入）。Cloud 對話、檔案和用量儲存在 DJL 伺服器上，傳輸過程中加密，但不是端對端加密，並會轉送給回答問題的模型服務商。已刪除的對話和帳號會在 30 天後清除。如果沒有裝置開啟通知，DJL Cloud 可能會在任務完成時寄電子郵件給你。';

  @override
  String get aboutReportsTitle => '檢舉回答';

  @override
  String get aboutReportsBody =>
      '當你檢舉一則回答時，回答文字（最多 20,000 個字元）、智慧體名稱、你的理由和備註會傳送到 DJL Cloud 進行審核。這也包括來自你自己電腦的回答，而且不需要帳號。沒有帳號時，系統會使用你 IP 位址的雜湊值來限制可傳送的檢舉數量。';

  @override
  String get aboutPhoneTitle => '在這支手機上';

  @override
  String get aboutPhoneKeys => '金鑰和已配對電腦的資訊儲存在系統的安全儲存空間中。';

  @override
  String get aboutPhoneCache => '聊天記錄快取使用 AES-256-GCM 加密，其金鑰儲存在該安全儲存空間中。';

  @override
  String get aboutPhoneVoice => '語音輸入使用手機內建的語音辨識。';

  @override
  String get aboutPhoneNoAnalytics => '本 App 沒有分析統計、廣告或當機回報。';

  @override
  String get aboutGroupsTitle => '群組聊天和訪客';

  @override
  String get aboutGroupsBody =>
      '群組聊天和其他對話一樣在你的電腦上執行。你邀請的訪客用五分鐘有效的邀請碼，從他們自己的 DJL 手機 App 加入一個群組，並透過他們自己到你電腦的加密工作階段連線。訪客只能看到這個群組，看不到你的其他對話、檔案或設定，智慧體也會把他們的訊息當作訪客訊息處理。';

  @override
  String legalEffective(String date) {
    return '生效日期：$date';
  }

  @override
  String legalOperator(String name, String address) {
    return 'DJL 由 $name（$address）提供。';
  }

  @override
  String get legalPrivacyScopeTitle => '本政策適用範圍';

  @override
  String get legalPrivacyScopeBody =>
      '本政策適用於 DJL 桌面 App、這款手機 App、DJL 中繼和 DJL Cloud。';

  @override
  String get legalPrivacyComputerTitle => '在你的電腦上';

  @override
  String get legalPrivacyComputerBody =>
      '專案、檔案、任務記錄、終端機輸出、設定和服務商憑證都保留在你的電腦上。DJL 沒有分析統計、使用追蹤或當機回報。\n\n桌面 App 會自行建立以下連線：\n\n- 安裝計數，每次安裝一次：隨機安裝 ID、App 版本、作業系統、CPU 架構和更新管道（Cloudflare 會記錄國家/地區，並短暫使用 IP 位址）；\n- 更新檢查，先連到阿里雲 OSS，再連到 GitHub；\n- 開啟遠端存取時連到 DJL 中繼；\n- DJL Cloud 可用性檢查，以及登入後的帳號狀態；\n- 向 npm 和 Homebrew 檢查服務商更新；\n- 從 Google 和 DuckDuckGo 取得連結圖示。\n\n以下連線只在你使用相應功能時發生：AI 服務商、DJL Cloud 模型、語音聽寫（使用你自己的 Codex 登入，透過 ChatGPT 轉寫）、用量環、MultiPost（發往你已登入的平台）、外掛、從 Hugging Face 和工具廠商下載，以及 App 內瀏覽器。\n\n0.5.13 及更早版本曾向 PostHog 傳送使用遙測，此功能現已移除。';

  @override
  String get legalPrivacyRelayTitle => '中繼';

  @override
  String legalPrivacyRelayBody(String hosting) {
    return '你的手機與電腦之間的訊息採用端對端加密。中繼只負責轉送，無法讀取內容。\n\n中繼能看到：裝置 ID 和公開身分金鑰、你電腦的顯示名稱、IP 位址、訊息大小和時間、每台裝置何時上線或離線以及配對何時到期、推播權杖、用於通知的對話和回合 ID 及任務狀態，以及限流事件。\n\n配對受一個中繼永遠拿不到的密鑰保護，因此中繼無法配對它自己的裝置。\n\n中繼執行位置：$hosting';
  }

  @override
  String get legalPrivacyNotificationsTitle => '通知';

  @override
  String get legalPrivacyNotificationsBody =>
      '當任務完成或智慧體需要你回答時，你會收到一則通用通知，例如「DJL 任務已完成」，其中不含提示或回答。對於已配對的電腦，這支手機會透過加密通道把推播權杖交給電腦，再由中繼透過 Apple（APNs）或 Google（FCM）傳送通知。對於 DJL Cloud，則由 DJL Cloud 傳送。';

  @override
  String get legalPrivacyCloudTitle => 'DJL Cloud';

  @override
  String get legalPrivacyCloudBody =>
      'DJL Cloud 會處理：\n\n- 帳號資訊：姓名、電子郵件、帳號 ID 和登入方式（密碼只以雜湊形式儲存）；\n- 工作階段和裝置資訊：裝置或瀏覽器識別碼、使用者代理程式、登入 IP 位址和時間；\n- 內容：提示、上傳的檔案、回答和儲存的對話；\n- 用量和帳單：額度、訂閱狀態和交易參考號，付款由 Stripe 處理。\n\n提示和檔案會傳送給回答問題的模型服務商。';

  @override
  String get legalPrivacyReviewTitle => '人工審核與模型訓練';

  @override
  String legalPrivacyReviewBody(String practice) {
    return '$practice';
  }

  @override
  String get legalPrivacySharingTitle => '資訊分享';

  @override
  String legalPrivacySharingBody(String processors, String countries) {
    return '資訊會分享給提供你所用功能所需的服務商：$processors。你透過連結分享的內容，任何擁有該連結的人都能看到。法律要求時，DJL 可能會揭露資訊。DJL 不對資料儲存位置作任何承諾。處理所在國家/地區：$countries';
  }

  @override
  String get legalPrivacyReportsTitle => '檢舉回答';

  @override
  String get legalPrivacyReportsBody =>
      '當你檢舉一則回答時，回答文字（最多 20,000 個字元）、智慧體名稱、你的理由和備註會傳送到 DJL Cloud 進行審核。這也包括來自你自己電腦的回答，而且不需要帳號。沒有帳號時，系統會使用你 IP 位址的雜湊值來限制可傳送的檢舉數量。';

  @override
  String get legalPrivacyRetentionTitle => '保留與刪除';

  @override
  String legalPrivacyRetentionBody(String retention) {
    return '已刪除的 DJL Cloud 帳號會立即停用並登出，30 天後清除；帳務記錄會匿名化而不是清除。已刪除的對話會在 30 天後清除。其他資訊：$retention';
  }

  @override
  String get legalPrivacyChoicesTitle => '你的選擇';

  @override
  String legalPrivacyChoicesBody(String process) {
    return '- 在桌面 App 的「設定 → 遠端」中關閉遠端存取。\n- 在桌面 App 上重設受信任的手機。\n- 在「設定 → 帳號」中刪除 DJL Cloud 帳號。\n- 隱私請求：$process\n- 聯絡 `support@slcor.com`。';
  }

  @override
  String get legalPrivacyChildrenTitle => '兒童';

  @override
  String get legalPrivacyChildrenBody => 'DJL Cloud 適用於年滿 18 歲的成年人。';

  @override
  String get legalPrivacyChangesTitle => '變更與聯絡';

  @override
  String get legalPrivacyChangesBody =>
      '如有重大變更，會在需要時通知。如有疑問：`support@slcor.com`。';

  @override
  String get legalTermsScopeTitle => '本條款適用範圍';

  @override
  String get legalTermsScopeBody =>
      '本條款適用於 DJL 桌面 App、這款手機 App、DJL 中繼和 DJL Cloud。App 的原始碼以 MIT 授權條款發布。該授權條款約束程式碼，本條款約束 DJL 營運的服務。';

  @override
  String get legalTermsAgentsTitle => '你的智慧體';

  @override
  String get legalTermsAgentsBody =>
      '智慧體使用你自己的服務商帳號在你的電腦上執行，並受這些服務商的條款約束。它們可以在你開啟的專案中讀取和修改檔案、執行指令。核准之前請先檢查它們的提議。你要對你讓它們做的事負責。';

  @override
  String get legalTermsRelayTitle => '中繼';

  @override
  String get legalTermsRelayBody =>
      '中繼用於連接你的裝置，按現狀提供。訊息大小和頻率有限制，為制止濫用，工作階段可能被撤銷。';

  @override
  String get legalTermsAccountTitle => '你的 DJL Cloud 帳號';

  @override
  String get legalTermsAccountBody =>
      '使用 DJL Cloud 須年滿 18 歲並具備接受本條款的法律能力。請保持帳號資訊正確，並妥善保管登入憑證。如果你認為帳號已遭盜用，請聯絡 `support@slcor.com`。';

  @override
  String get legalTermsContentTitle => '你的內容與 AI 回答';

  @override
  String get legalTermsContentBody =>
      '你保留對所提交內容的權利，並授權 DJL 及提供你所用功能所需的服務商為此目的處理這些內容。AI 回答可能不正確或不完整，依賴之前請先查證。DJL 不提供專業的法律、醫療或財務建議。請勿提交密碼、信用卡號碼或政府證件號碼。\n\n請勿利用 DJL 違法或侵犯他人權利、散布惡意軟體、未經授權存取、剝削兒童、威脅他人、干擾服務安全，或規避帳號限制、用量限制或付款。';

  @override
  String get legalTermsBillingTitle => '方案、額度與付款';

  @override
  String legalTermsBillingBody(String billing) {
    return '月度方案會自動續訂，直到你在帳單入口網站中取消。價格、包含的額度和稅費會在結帳前顯示。額度用於計量 DJL Cloud 用量，不是貨幣。刪除帳號不會取消訂閱。$billing';
  }

  @override
  String get legalTermsClosureTitle => '關閉帳號';

  @override
  String get legalTermsClosureBody =>
      '你可以在「設定 → 帳號」中刪除 DJL Cloud 帳號。帳號會立即停用，並在 30 天後清除。為處理濫用、詐欺、安全威脅或欠費，存取可能被暫停。';

  @override
  String get legalTermsDisputesTitle => '可用性與爭議';

  @override
  String legalTermsDisputesBody(String law) {
    return '服務按現狀提供。法律上不可排除的權利仍然有效。準據法：$law。如有爭議，請先聯絡 `support@slcor.com` 解決。';
  }

  @override
  String get legalTermsChangesTitle => '變更與聯絡';

  @override
  String get legalTermsChangesBody =>
      '本條款如有變更，會依規定通知。如有疑問：`support@slcor.com`。';

  @override
  String get supportIntro =>
      '如需 DJL 協助，請寄電子郵件給我們，或在 GitHub 上提交問題。安全問題請私下回報，切勿發在公開問題中。';

  @override
  String get supportEmailTitle => '寄電子郵件給支援團隊';

  @override
  String get supportEmailCopied => '沒有開啟郵件 App。已複製位址 support@slcor.com。';

  @override
  String get supportIssuesTitle => '在 GitHub 上回報問題';

  @override
  String get supportIssuesSubtitle => '問題是公開的，請勿包含隱私資訊。';

  @override
  String get supportSecurityTitle => '私下回報安全問題';

  @override
  String get supportSecuritySubtitle => 'GitHub 私密漏洞回報';

  @override
  String get usageWindowFiveHours => '5 小時';

  @override
  String get usageWindowCurrent => '目前';

  @override
  String usageResetsInDaysHours(int days, int hours) {
    return '$days 天 $hours 小時後重設';
  }

  @override
  String usageResetsInHoursMinutes(int hours, int minutes) {
    return '$hours 小時 $minutes 分鐘後重設';
  }

  @override
  String usageResetsInMinutes(int minutes) {
    return '$minutes 分鐘後重設';
  }

  @override
  String get usageResetsSoon => '即將重設';

  @override
  String get usageMainAccount => '主要帳戶';

  @override
  String get usageInUse => '使用中';

  @override
  String get usageStatusSignedIn => '已登入';

  @override
  String get usageStatusNotSignedIn => '未登入';

  @override
  String get usageStatusUnsupported => '不支援';

  @override
  String get usageStatusUnavailable => '無法使用';

  @override
  String get usageNoLimitData => '未提供限制資料';

  @override
  String usageSource(String source) {
    return '用量來源：$source';
  }

  @override
  String usageCredits(String credits) {
    return '可用點數 $credits';
  }

  @override
  String get usageAccountsFooter => '你電腦上登入的所有 AI 訂閱。';

  @override
  String get usageMakeActive => '設為使用中';

  @override
  String get usageSignInOnComputer => '在電腦上登入';

  @override
  String get usageFinishSignIn => '請在電腦上完成登入。';

  @override
  String get usageOpenOnComputerFailed => '無法在電腦上開啟 DJL。請在電腦上開啟 DJL 後登入。';

  @override
  String get usageMakeActiveFailed => '無法切換帳戶，請重試。';

  @override
  String get usageLineCredits => '額度';

  @override
  String get usageLineOnDemand => '按需用量';

  @override
  String get usageLineExtraUsage => '額外用量';

  @override
  String usageLineHours(String count) {
    return '$count 小時';
  }

  @override
  String usageLineDays(String count) {
    return '$count 天';
  }

  @override
  String usageLineRemaining(String amount) {
    return '剩餘 $amount';
  }

  @override
  String usageLineOfRemaining(String amount, String total) {
    return '剩餘 $amount（共 $total）';
  }

  @override
  String usageLineTokens(String count) {
    return '$count 個 token';
  }

  @override
  String usageLineSessions(String count) {
    return '最近 $count 個工作階段';
  }

  @override
  String get usageLineOneSession => '最近 1 個工作階段';

  @override
  String get desktopFeatureNeedsUpdate => '請更新電腦上的 DJL 後使用此功能';

  @override
  String composerPopupGroupSuggested(String provider) {
    return '適用於 $provider';
  }

  @override
  String get composerPopupGroupBuiltIn => '內建';

  @override
  String get composerPopupGroupClaude => 'Claude';

  @override
  String get composerPopupGroupCodex => 'Codex';

  @override
  String get composerPopupGroupShared => '共用';

  @override
  String get composerPopupGroupOtherSkills => '其他技能';

  @override
  String get composerPopupGroupAgents => '智能體';

  @override
  String get composerPopupGroupPlugins => '外掛';

  @override
  String get composerPopupGroupMcp => 'MCP';

  @override
  String get composerPopupGroupServers => '伺服器';

  @override
  String get composerPopupGroupSubagents => '子代理';

  @override
  String get composerPopupGroupFiles => '檔案';

  @override
  String get composerPopupGroupCommands => '命令';

  @override
  String get composerPopupGroupModels => '模型';

  @override
  String get composerPopupSourcePlugin => '外掛';

  @override
  String get composerPopupSourceProject => '專案';

  @override
  String get composerPopupSourcePersonal => '個人';

  @override
  String get composerPopupSourceSubagent => '委派給子代理';

  @override
  String get composerPopupTierApproveEach => '逐條批准';

  @override
  String get composerPopupTierFull => '完全';

  @override
  String get composerPopupTierReadOnly => '唯讀';

  @override
  String composerPopupMcpServerOf(String plugin) {
    return '$plugin MCP 伺服器';
  }

  @override
  String get composerPopupCommandClear => '開始新對話';

  @override
  String get composerPopupCommandModel => '切換此對話的模型';

  @override
  String get composerPopupCommandPlan => '將此對話切換到計劃模式';

  @override
  String get composerPopupCommandDefault => '切換回一般對話模式';

  @override
  String get composerPopupCommandFast => '開啟或關閉快速模式';

  @override
  String get composerPopupCommandFork => '在新對話中繼續';

  @override
  String get composerPopupLoading => '正在載入…';

  @override
  String get composerPopupEmpty => '沒有符合項目';

  @override
  String get composerPopupError => '無法從電腦載入，輕點重試。';

  @override
  String get composerPopupSearchFiles => '輸入以搜尋檔案';

  @override
  String get multipostMenuItem => '發布到社群平台';

  @override
  String get multipostTextHint => '想發布什麼？';

  @override
  String get multipostAddVideo => '選擇影片';

  @override
  String get multipostAccountsFrom => '帳號來自';

  @override
  String multipostScheduledFor(String time) {
    return '將在 $time 發布。屆時請保持電腦上的 DJL 開啟。';
  }

  @override
  String get multipostScheduleInPast => '請選擇未來的時間。';

  @override
  String multipostUploading(int percent) {
    return '正在上傳 $percent%';
  }

  @override
  String get multipostCancelUpload => '取消上傳';

  @override
  String get multipostConnectOnComputer => '請在電腦上連接帳號';

  @override
  String get multipostConnectOnComputerBody => '在電腦上的 DJL 裡登入你的社群帳號，它們會顯示在這裡。';

  @override
  String get multipostOpenAccounts => '在電腦上開啟';

  @override
  String get multipostFinishOnComputer => '請在電腦上完成';

  @override
  String get multipostOffline => '電腦離線了。發布需要電腦在線。';

  @override
  String get multipostDesktopClosed => '請在電腦上開啟 DJL 後再發布。';

  @override
  String get multipostTooLarge => '這個檔案超過 100 MB，請選一個小一點的。';

  @override
  String get multipostUnsupportedFile => '請選擇圖片或影片。';

  @override
  String get multipostHeicUnsupported => '這支手機無法發布這種圖片格式，請選擇 JPEG 或 PNG。';

  @override
  String multipostQueued(String name) {
    return '等待發布到 $name…';
  }

  @override
  String get multipostCheckAgain => '再檢查一次';

  @override
  String get multipostWhyPermission => '這則貼文已不再有你的確認。請點重試。';

  @override
  String get multipostAutopilot => '自動發布';

  @override
  String multipostAutopilotTitle(String name) {
    return '為 $name 開啟自動發布？';
  }

  @override
  String get multipostAutopilotBody => '你的智慧體可以直接發布到這個帳號，不用每次問你。';

  @override
  String multipostAutopilotDaily(int count) {
    return '每天最多 $count 則';
  }

  @override
  String get multipostAutopilotExpiry => '30 天後自動關閉';

  @override
  String get multipostAutopilotOnBadge => '自動發布已開啟';

  @override
  String get multipostCardTitle => '準備發布';

  @override
  String get multipostCardPost => '發布';

  @override
  String get multipostCardWaiting => '在你點「發布」之前，不會發出任何內容。';

  @override
  String get multipostCardReviewOnComputer => '這則貼文有手機無法顯示的內容。請在電腦上查看並發佈。';

  @override
  String get multipostDraftChanged => '這則貼文在電腦上改過了，這是最新版本。';

  @override
  String get multipostDontPost => '不發布';

  @override
  String get multipostTryAgain => '重試';

  @override
  String get multipostNow => '現在';

  @override
  String get multipostTitle => '發布到社群平台';

  @override
  String get multipostAddMedia => '新增圖片或影片';

  @override
  String get multipostPostTo => '發到';

  @override
  String get multipostResults => '發布結果';

  @override
  String get multipostPostNow => '立即發布';

  @override
  String get multipostSchedule => '排程';

  @override
  String multipostWarnTooLong(String name, int count) {
    return '對 $name 來說多了 $count 個字。請縮短一些，否則 $name 可能會截斷。';
  }

  @override
  String multipostWarnTooManyTags(String name, int count) {
    return '$name 最多允許 $count 個主題標籤。刪掉幾個，以免貼文被拒。';
  }

  @override
  String multipostSkippedNeedsVideo(String name) {
    return '已跳過 $name：它需要影片。';
  }

  @override
  String multipostSkippedNeedsMedia(String name) {
    return '已跳過 $name：它需要圖片或影片。';
  }

  @override
  String multipostSkippedUnsupported(String name) {
    return '已跳過 $name：它只支援文章或 Podcast，請使用進階編輯。';
  }

  @override
  String multipostPosting(String name) {
    return '正在發布到 $name…';
  }

  @override
  String multipostPosted(String name) {
    return '你的貼文已發布到 $name。';
  }

  @override
  String multipostScheduledLine(String name, String time) {
    return '已排定發布到 $name：$time。屆時請保持 DJL 開啟。';
  }

  @override
  String multipostNeedsYou(String name) {
    return '你的 $name 貼文需要你處理一下。';
  }

  @override
  String multipostFailed(String name) {
    return '沒能發布到 $name。';
  }

  @override
  String multipostUndo(String name, int count) {
    return '$count 秒後發布到 $name…';
  }

  @override
  String multipostRetrying(String name, int count) {
    return '網路中斷了。$count 秒後重新發布到 $name…';
  }

  @override
  String get multipostViewIt => '去看看';

  @override
  String get multipostWhyLimit => '這個帳號今天的自動駕駛發布次數已用完。可以在「帳號」裡調高上限，或明天再試。';

  @override
  String get multipostWhyAccount => '這個帳號需要你重新登入。';

  @override
  String get multipostWhyConnection => '發布時 DJL 的網路中斷了。檢查一下網路，然後再試一次。';

  @override
  String get multipostWhyClosed => '貼文還沒發完，發布視窗就關閉了。再試一次，並保持視窗開啟。';

  @override
  String get multipostWhyMedia => '相片或影片沒能加上。再試一次，或換一個檔案。';

  @override
  String get multipostWhyUnknown => '發布時出了點問題。再試一次。';

  @override
  String get multipostAutopilotTurnOn => '開啟自動發布';

  @override
  String get botsTab => '夥伴';

  @override
  String get botsPinned => '已置頂';

  @override
  String get botsYourTeam => '你的團隊';

  @override
  String get botsHidden => '已隱藏的夥伴';

  @override
  String get botsWorking => '正在處理…';

  @override
  String get botsNeedsAnswer => '需要你的回答';

  @override
  String get botsFailed => '出了點問題';

  @override
  String get botsDone => '已完成';

  @override
  String get botsEmptyTitle => '還沒有夥伴';

  @override
  String get botsEmptyBody => '在電腦上建立夥伴。';

  @override
  String get botsConnectBody => '夥伴儲存在你的電腦上，連線後就會顯示在這裡。';

  @override
  String get botsLoadFailed => '無法載入你的夥伴';

  @override
  String get botsChat => '聊天';

  @override
  String botsHiddenCount(int count) {
    return '隱藏的夥伴 · $count';
  }

  @override
  String botsOpenSettings(String name) {
    return '$name 的設定';
  }

  @override
  String get botsPin => '釘選';

  @override
  String get botsUnpin => '取消釘選';

  @override
  String get botsHide => '隱藏';

  @override
  String get botsShow => '在清單中顯示';

  @override
  String get botsProfile => '資料';

  @override
  String get botsName => '名字';

  @override
  String get botsNamePlaceholder => '幫它取個名字';

  @override
  String get botsWhatItDoes => '它做什麼';

  @override
  String get botsWhatItDoesPlaceholder => '一句話，例如「幫你查找並核實事實」';

  @override
  String get botsLook => '外觀';

  @override
  String get botsEmoji => '表情符號';

  @override
  String get botsColor => '顏色';

  @override
  String botsMascot(String name) {
    return '$name吉祥物';
  }

  @override
  String get botsPersonality => '個性';

  @override
  String botsPersonalityHint(String name) {
    return '$name 是誰、怎麼說話，以及絕不能做什麼。';
  }

  @override
  String get botsPersonalityEmpty => '還沒有個性。打開來寫一個。';

  @override
  String get botsMemory => '記憶';

  @override
  String botsMemoryHint(String name) {
    return '$name 了解到關於你的事。它會自己補充。';
  }

  @override
  String get botsMemoryEmpty => '還沒有記住任何內容。';

  @override
  String get botsTidy => '每晚整理記憶';

  @override
  String botsTidyHint(String name) {
    return '$name 會在 3:00 合併重複內容、刪除過時的行，從不新增新事實。';
  }

  @override
  String get botsAi => 'AI 模型';

  @override
  String get botsNoModel => '未設定';

  @override
  String get botsBehavior => '行為';

  @override
  String get botsAskBeforeActing => '執行前先詢問';

  @override
  String botsAskBeforeActingHint(String name) {
    return '$name 在修改檔案或執行指令前會先問你。對新聊天和它的例行任務生效。';
  }

  @override
  String get botsComputerUse => '電腦操作';

  @override
  String botsComputerUseHint(String name) {
    return '允許 $name 查看你的螢幕，並使用這台電腦上的應用程式和網站。';
  }

  @override
  String get botsVoice => '語音';

  @override
  String get botsReadAloud => '朗讀回覆';

  @override
  String botsReadAloudHint(String name) {
    return '你的電腦會朗讀 $name 的回覆。';
  }

  @override
  String get botsSpeed => '語速';

  @override
  String get botsRoutines => '例行任務';

  @override
  String botsRoutinesEmpty(String name) {
    return '$name 還沒有例行任務。新增一個，讓它按時工作。';
  }

  @override
  String get botsRoutineNew => '新增例行任務';

  @override
  String get botsRoutineScheduled => '已排定';

  @override
  String get botsRoutinePaused => '已暫停';

  @override
  String get botsRoutineRunNow => '立即執行';

  @override
  String get botsRoutineStarted => '已開始';

  @override
  String get botsRoutineDelete => '刪除';

  @override
  String get botsRoutineDeleteTitle => '刪除這個例行任務？';

  @override
  String botsRoutineDeleteBody(String name) {
    return '它將停止執行。$name 已發布的內容會保留在聊天中。';
  }

  @override
  String botsRoutineToggle(String name) {
    return '$name 按時執行';
  }

  @override
  String botsRoutineMore(String name) {
    return '$name 的更多操作';
  }

  @override
  String botsScheduleDaily(String time) {
    return '每天 $time';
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
      other: '每 $count 小時',
      one: '每小時',
    );
    return '$_temp0';
  }

  @override
  String botsScheduleOnce(String date, String time) {
    return '$date $time';
  }

  @override
  String botsRoutineWhat(String name) {
    return '要讓 $name 做什麼？';
  }

  @override
  String get botsRoutinePlaceholder => '查看競爭對手的新聞，總結有哪些變化';

  @override
  String botsRoutineHint(String name) {
    return '$name 會按時自行完成，並把結果發到它的聊天中。';
  }

  @override
  String get botsRoutineSchedule => '時間安排';

  @override
  String get botsRoutineFrequency => '頻率';

  @override
  String get botsRoutineOnce => '僅一次';

  @override
  String get botsRoutineDaily => '每天';

  @override
  String get botsRoutineWeekdays => '平日';

  @override
  String get botsRoutineWeekly => '每週';

  @override
  String get botsRoutineEveryFew => '每隔幾小時';

  @override
  String get botsRoutineTime => '時刻';

  @override
  String get botsRoutineDate => '日期';

  @override
  String get botsRoutineDay => '星期';

  @override
  String get botsRoutineHours => '兩次執行間隔的小時數';

  @override
  String get botsRoutineFewerHours => '減少小時數';

  @override
  String get botsRoutineMoreHours => '增加小時數';

  @override
  String get botsRoutineClock => '時間以你電腦上的時鐘為準。';

  @override
  String get botsRoutineCreate => '建立';

  @override
  String get botsRoutineCreateAnyway => '仍然建立';

  @override
  String get botsFullAccessTitle => '完整存取';

  @override
  String botsFullAccessBody(String name) {
    return '$name 不經詢問就會執行，因此排程執行可在無需逐步核准的情況下變更內容。';
  }

  @override
  String get botsSaved => '已儲存';

  @override
  String get botsSave => '儲存';

  @override
  String get botsMenuNewChatWith => '新聊天對象…';

  @override
  String get botsMenuShowHidden => '顯示隱藏的夥伴';

  @override
  String get botsMenuHideHidden => '收起隱藏的夥伴';

  @override
  String get botsPickTitle => '開始聊天';

  @override
  String get botsClose => '關閉';

  @override
  String get botsTurnOn => '開啟';

  @override
  String get botsMemoryChangedTitle => '開啟後記憶已有變更。';

  @override
  String botsMemoryChangedBody(String name) {
    return '你編輯時 $name 寫入了它的記憶。儲存你的版本會取代它寫的內容。';
  }

  @override
  String get botsMemoryOverwrite => '覆寫';

  @override
  String get botsMemoryKeepTheirs => '保留它的版本';

  @override
  String get botsMemorySaveFailed => '無法儲存記憶，請再試一次。';

  @override
  String get botsRoutineIdeas => '靈感';

  @override
  String get botsRoutineIdeaSeoCheck => '每週 SEO 檢查';

  @override
  String get botsRoutineIdeaSeoCheckPrompt =>
      '檢查我網站的 SEO（網址在你的記憶裡；沒有的話先問我一次並記住）：頁面標題、描述、各級標題、失效連結和載入慢的頁面。最後依序給出最有幫助的三項修改。如果連接了 Semrush，再列出主要關鍵字的排名。';

  @override
  String get botsRoutineIdeaSalesDigest => '每日銷售簡報';

  @override
  String get botsRoutineIdeaSalesDigestPrompt =>
      '根據已連接的付款工具（Stripe、Square 或 PayPal）總結昨天的銷售和收款。標出退款、失敗的付款和任何異常，並與上週同一天比較。如果還沒有連接，告訴我該連接哪一個。列出失敗的付款，但絕不重試。';

  @override
  String get botsRoutineIdeaFollowUps => '跟進提醒';

  @override
  String get botsRoutineIdeaFollowUpsPrompt =>
      '列出我今天該回覆的潛在客戶和客戶，並為每人起草一則簡短訊息。不要傳送任何內容。';

  @override
  String get botsRoutineIdeaWeeklyPosts => '本週貼文靈感';

  @override
  String get botsRoutineIdeaWeeklyPostsPrompt =>
      '規劃本週的社群貼文：三個想法，每個都包含開頭鉤子、內文和最佳發布日。';

  @override
  String get botsRoutineIdeaCompetitors => '競品觀察';

  @override
  String get botsRoutineIdeaCompetitorsPrompt =>
      '查看競爭對手本週的網站、價格和公告有什麼變化，告訴我哪些值得因應。競爭對手記在你的記憶裡；沒有的話先問我一次並記住。';

  @override
  String get botsRoutineIdeaReplaceTitle => '要取代你寫的內容嗎？';

  @override
  String get botsRoutineIdeaReplaceBody => '靈感的內容會取代你寫的內容。';

  @override
  String get botsRoutineIdeaReplace => '取代';

  @override
  String get botsRoutineResultTitle => '最新結果';

  @override
  String get botsRoutineResultAttention => '需要查看';

  @override
  String get botsRoutineResultAlert => '警報';

  @override
  String botsRoutineResultUp(String label, String value, String percent) {
    return '$label $value，比上次增加 $percent';
  }

  @override
  String botsRoutineResultDown(String label, String value, String percent) {
    return '$label $value，比上次減少 $percent';
  }

  @override
  String botsRoutineResultSame(String label, String value) {
    return '$label $value，與上次相同';
  }

  @override
  String botsRoutineResultUpNoPercent(String label, String value) {
    return '$label $value，比上次增加';
  }

  @override
  String botsRoutineResultDownNoPercent(String label, String value) {
    return '$label $value，比上次減少';
  }

  @override
  String get botDraftsTitle => '夥伴草稿';

  @override
  String get botDraftApprove => '核准';

  @override
  String get botDraftEdit => '編輯';

  @override
  String get botDraftSkip => '略過';

  @override
  String botDraftTo(String recipient) {
    return '收件人：$recipient';
  }

  @override
  String get botDraftKindEmail => '電子郵件';

  @override
  String get botDraftKindPost => '貼文';

  @override
  String get botDraftKindMessage => '訊息';

  @override
  String get botDraftKindInvoice => '發票';

  @override
  String get botDraftKindOther => '其他';

  @override
  String get botDraftUnknownBot => '夥伴';

  @override
  String get botDraftEditTitle => '核准前編輯';

  @override
  String get botDraftEditHint => '夥伴會原樣傳送這段文字。';

  @override
  String get botDraftApproved => '已核准，夥伴現在會傳送。';

  @override
  String get botDraftSkipped => '已略過，夥伴不會傳送。';

  @override
  String get botsBusinessProfile => '業務資料';

  @override
  String get botsBusinessIntro => '每個夥伴工作前都會先讀這份資料，不用再問你網站和客戶。';

  @override
  String get botsBusinessSite => '網站';

  @override
  String get botsBusinessWhat => '業務內容';

  @override
  String get botsBusinessProducts => '產品和價格';

  @override
  String get botsBusinessCustomers => '客戶';

  @override
  String get botsBusinessCompetitors => '競爭對手';

  @override
  String get botsBusinessTone => '語氣';

  @override
  String get botsBusinessNotes => '其他';

  @override
  String get botsBusinessSaved => '已儲存。每個夥伴從下一則訊息開始使用。';

  @override
  String get botsBusinessSaveFailed => '無法儲存業務資料';

  @override
  String get botsBusinessLoadFailed => '無法讀取業務資料';

  @override
  String desktopBotHandoffFrom(String name) {
    return '來自 $name';
  }

  @override
  String get botsNewBot => '新增夥伴';

  @override
  String get botsNewBotPick => '選一個起點';

  @override
  String get botsNewBotReview => '調整成你想要的樣子';

  @override
  String get botsNewBotCreate => '建立夥伴';

  @override
  String get botsNewBotPlugins => '搭配使用效果最好';

  @override
  String get botsNewBotConnected => '已連接';

  @override
  String get botsNewBotRoutines => '設定這些例行任務';

  @override
  String get botsNewBotRoutinesHint => '它們按排程執行，並在夥伴的對話裡發布結果。之後可以修改或暫停。';

  @override
  String get botsNewBotBack => '返回';

  @override
  String get botsNewBotConnect => '在電腦上連接';

  @override
  String get botsNewBotConnectOpened => '已在電腦上開啟，請在那裡連接。';

  @override
  String get botsNewBotConnectNoDesktop => '請在電腦上開啟 DJL 來連接。';

  @override
  String botsNewBotCreated(String name) {
    return '$name 已準備好。';
  }

  @override
  String get botsEmptyBodyNew => '選一個範本，做出你的第一個。';

  @override
  String botsNewBotRoutinesFailed(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '有 $count 個例行任務沒有設定成功，請在夥伴的例行任務裡新增。',
      one: '有 $count 個例行任務沒有設定成功，請在夥伴的例行任務裡新增。',
    );
    return '$_temp0';
  }

  @override
  String get botsTemplateAssistantName => '助理';

  @override
  String get botsTemplateAssistantDescription => '日常幫忙：安排計畫、寫郵件、回答問題。';

  @override
  String get botsTemplateAssistantStarter1 => '幫我安排這一週';

  @override
  String get botsTemplateAssistantStarter2 => '幫這封郵件寫一個禮貌的回覆';

  @override
  String get botsTemplateAssistantStarter3 => '用簡單的話解釋一下';

  @override
  String get botsTemplateResearcherName => '研究員';

  @override
  String get botsTemplateResearcherDescription => '查找並核實事實，並附上來源。';

  @override
  String get botsTemplateResearcherStarter1 => '這週 AI 有什麼新變化？';

  @override
  String get botsTemplateResearcherStarter2 => '比較這三款產品';

  @override
  String get botsTemplateResearcherStarter3 => '幫這個說法找來源';

  @override
  String get botsTemplateWriterName => '寫手';

  @override
  String get botsTemplateWriterDescription => '起草並潤飾貼文、文章和文件。';

  @override
  String get botsTemplateWriterStarter1 => '為我的產品寫一篇部落格';

  @override
  String get botsTemplateWriterStarter2 => '把這段改得更短更清楚';

  @override
  String get botsTemplateWriterStarter3 => '把我的筆記整理成 Word 文件';

  @override
  String get botsTemplateDeveloperName => '開發者';

  @override
  String get botsTemplateDeveloperDescription => '寫程式、修程式，並說明改了什麼。';

  @override
  String get botsTemplateDeveloperStarter1 => '修正這個錯誤';

  @override
  String get botsTemplateDeveloperStarter2 => '審查我最近的修改';

  @override
  String get botsTemplateDeveloperStarter3 => '做一個簡單的到達頁';

  @override
  String get botsTemplateAnalystName => '資料分析師';

  @override
  String get botsTemplateAnalystDescription => '把試算表變成答案和儀表板。';

  @override
  String get botsTemplateAnalystStarter1 => '總結這份試算表';

  @override
  String get botsTemplateAnalystStarter2 => '按月畫出銷售圖表';

  @override
  String get botsTemplateAnalystStarter3 => '用這個 CSV 做一個儀表板';

  @override
  String get botsTemplateAnalystRoutineWeeklyMetrics => '每週數據回顧，週一 9:00';

  @override
  String get botsTemplateAnalystRoutineNameWeeklyMetrics => '每週數據回顧';

  @override
  String get botsTemplatePresenterName => '簡報助手';

  @override
  String get botsTemplatePresenterDescription => '根據你的筆記製作投影片。';

  @override
  String get botsTemplatePresenterStarter1 => '根據這些筆記做 8 頁投影片';

  @override
  String get botsTemplatePresenterStarter2 => '把這份報告變成提案簡報';

  @override
  String get botsTemplatePresenterStarter3 => '幫我的投影片加講者備忘稿';

  @override
  String get botsTemplateSocialName => '社群媒體';

  @override
  String get botsTemplateSocialDescription => '為你的帳號規劃和起草貼文。';

  @override
  String get botsTemplateSocialStarter1 => '規劃一週的貼文';

  @override
  String get botsTemplateSocialStarter2 => '寫一則發表貼文';

  @override
  String get botsTemplateSocialStarter3 => '把這段改寫成小紅書風格';

  @override
  String get botsTemplateComputerName => '電腦助手';

  @override
  String get botsTemplateComputerDescription => '在這台電腦的應用程式和網站上幫你辦事。';

  @override
  String get botsTemplateComputerStarter1 => '幫我填好這個表單';

  @override
  String get botsTemplateComputerStarter2 => '找下個月去東京最便宜的機票';

  @override
  String get botsTemplateComputerStarter3 => '整理我的下載資料夾';

  @override
  String get botsTemplateTranslatorName => '翻譯';

  @override
  String get botsTemplateTranslatorDescription => '在中文、英文等語言之間自然地翻譯。';

  @override
  String get botsTemplateTranslatorStarter1 => '把這段翻譯成英文';

  @override
  String get botsTemplateTranslatorStarter2 => '讓這段中文讀起來更自然';

  @override
  String get botsTemplateTranslatorStarter3 => '翻譯並保留格式';

  @override
  String get botsTemplateSeoName => 'SEO 教練';

  @override
  String get botsTemplateSeoDescription => '透過網站檢查、關鍵字和內容簡報提升搜尋流量。';

  @override
  String get botsTemplateSeoStarter1 => '檢查我首頁的 SEO';

  @override
  String get botsTemplateSeoStarter2 => '找 5 個我能排上去的關鍵字';

  @override
  String get botsTemplateSeoStarter3 => '為我的下一篇部落格寫簡報';

  @override
  String get botsTemplateSeoRoutineWeeklyAudit => '每週 SEO 檢查，週一 9:00';

  @override
  String get botsTemplateSeoRoutineNameWeeklyAudit => '每週 SEO 檢查';

  @override
  String get botsTemplateSeoRoutineWeeklyBriefs => '兩份內容簡報，週五 10:00';

  @override
  String get botsTemplateSeoRoutineNameWeeklyBriefs => '內容簡報';

  @override
  String get botsTemplateGrowthName => '成長行銷';

  @override
  String get botsTemplateGrowthDescription => '規劃能帶來客戶的貼文、郵件和實驗。';

  @override
  String get botsTemplateGrowthStarter1 => '規劃本週的貼文';

  @override
  String get botsTemplateGrowthStarter2 => '寫一封新品發表郵件';

  @override
  String get botsTemplateGrowthStarter3 => '給我三個低成本的成長實驗';

  @override
  String get botsTemplateGrowthRoutineWeeklyPlan => '每週行銷計畫，週一 10:00';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyPlan => '每週行銷計畫';

  @override
  String get botsTemplateGrowthRoutineWeeklyResults => '每週成效回顧，週五 16:00';

  @override
  String get botsTemplateGrowthRoutineNameWeeklyResults => '每週成效回顧';

  @override
  String get botsTemplateSalesName => '業務助理';

  @override
  String get botsTemplateSalesDescription => '研究潛在客戶、起草開發信，並準時跟進。';

  @override
  String get botsTemplateSalesStarter1 => '通話前幫我研究這家公司';

  @override
  String get botsTemplateSalesStarter2 => '為我的產品寫一封開發信';

  @override
  String get botsTemplateSalesStarter3 => '今天該跟進誰？';

  @override
  String get botsTemplateSalesRoutineDailyFollowUps => '跟進郵件草稿，平日 8:30';

  @override
  String get botsTemplateSalesRoutineNameDailyFollowUps => '跟進郵件草稿';

  @override
  String get botsTemplateMoneyName => '收支管家';

  @override
  String get botsTemplateMoneyDescription => '盯著銷售、付款和發票，提醒你需要處理的事。';

  @override
  String get botsTemplateMoneyStarter1 => '上週銷售如何？';

  @override
  String get botsTemplateMoneyStarter2 => '列出未付的發票';

  @override
  String get botsTemplateMoneyStarter3 => '哪些客戶不再購買了？';

  @override
  String get botsTemplateMoneyRoutineDailyDigest => '收入簡報，每天 8:00';

  @override
  String get botsTemplateMoneyRoutineNameDailyDigest => '收入簡報';

  @override
  String get botsTemplateMoneyRoutineWeeklyUnpaid => '未付發票，週五 16:00';

  @override
  String get botsTemplateMoneyRoutineNameWeeklyUnpaid => '未付發票';

  @override
  String get chatsFilterAll => '全部';

  @override
  String get chatsEmptyRunning => '現在沒有正在執行的任務。';

  @override
  String get chatsEmptyNeedsYou => '沒有需要你處理的事。';

  @override
  String get chatsFilterYourTurn => '輪到你';

  @override
  String get chatsFilterWorking => '進行中';

  @override
  String get chatsFilterToCheck => '待查看';

  @override
  String get chatsViewSimple => '簡潔';

  @override
  String get chatsViewDetailed => '詳細';

  @override
  String get chatsSectionNow => '正在進行';

  @override
  String get chatsSectionRecent => '最近';

  @override
  String chatsFinished(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '已完成 $count 個',
    );
    return '$_temp0';
  }

  @override
  String get chatsApprove => '批准';

  @override
  String get chatsAskWhy => '問為什麼';

  @override
  String get chatsOpenChat => '打開對話';

  @override
  String get chatsReady => '已完成';

  @override
  String chatsAgentWorking(String agent) {
    return '$agent 正在工作';
  }

  @override
  String chatsAskAgent(String agent) {
    return '讓 $agent 去…';
  }

  @override
  String get chatsEmptyToCheck => '還沒有要查看的。';

  @override
  String get chatsStartersTitle => '試試這些';

  @override
  String get chatsStarterTests => '執行測試並修復失敗的部分';

  @override
  String get chatsStarterChanges => '檢查我還沒提交的改動';

  @override
  String get chatsStarterExplain => '講講這個專案是怎麼組織的';

  @override
  String get chatsStarterReleaseNotes => '根據最近的提交寫發佈說明';
}
