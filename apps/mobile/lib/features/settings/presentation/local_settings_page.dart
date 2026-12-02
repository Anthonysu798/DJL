import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../../../core/presentation/djl_frosted.dart';
import '../../desktop/presentation/desktop_controller.dart';
import 'settings_controller.dart';
import 'settings_controls.dart';
import 'settings_group.dart';
import 'device_name_sheet.dart';
import 'paired_usage_card.dart';
import 'usage_accounts_card.dart';
import '../../../core/design/djl_tokens.dart';
import 'archived_chats_page.dart';
import 'about_djl_page.dart';

import '../../../core/design/djl_icons.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../l10n/l10n.dart';

class LocalSettingsPage extends StatelessWidget {
  const LocalSettingsPage({
    super.key,
    required this.controller,
    required this.desktop,
    required this.signedIn,
    required this.onCloud,
    required this.taskStatus,
    required this.onMyMacs,
    this.email,
    this.remoteNotifications,
    this.embedded = false,
  });
  final SettingsController controller;
  final DesktopController desktop;
  final bool signedIn;
  final String? email;

  /// Null hides the DJL Cloud section (builds without Cloud sign-in).
  final VoidCallback? onCloud;
  final VoidCallback onMyMacs;
  final Widget taskStatus;
  final Widget? remoteNotifications;

  /// Shown as the home's Settings tab: no back button, and a smaller top.
  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final top = MediaQuery.paddingOf(context).top;
    final l10n = context.l10n;
    return DjlAmbientBackground(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: Stack(
          children: [
            CustomScrollView(
              physics: const AlwaysScrollableScrollPhysics(
                parent: BouncingScrollPhysics(),
              ),
              slivers: [
                CupertinoSliverRefreshControl(
                  onRefresh: () => desktop.usage.refresh(force: true),
                  builder: (context, mode, pulled, trigger, _) {
                    final progress = (pulled / trigger).clamp(0.0, 1.0);
                    return Center(
                      child: Opacity(
                        opacity: mode == RefreshIndicatorMode.inactive ? 0 : 1,
                        child: mode == RefreshIndicatorMode.drag
                            ? CupertinoActivityIndicator.partiallyRevealed(
                                radius: 11,
                                progress: progress,
                                color: DjlColors.of(context).inkMuted,
                              )
                            : CupertinoActivityIndicator(
                                radius: 11,
                                color: DjlColors.of(context).inkMuted,
                              ),
                      ),
                    );
                  },
                ),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(
                      20,
                      top + (embedded ? 20 : 68),
                      20,
                      8,
                    ),
                    child: Semantics(
                      header: true,
                      child: Text(
                        l10n.settingsTitle,
                        style: settingsTextStyle(
                          context,
                          28,
                          weight: FontWeight.w600,
                          color: scheme.onSurface,
                        ),
                      ),
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: SafeArea(
                    top: false,
                    bottom: false,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          child: SettingsGroup(
                            title: l10n.settingsDevice,
                            children: [
                              DeviceNameTile(desktop: desktop),
                              ListTile(
                                leading: const Icon(DjlIcons.laptop),
                                title: Text(l10n.settingsMyMacs),
                                trailing: const Icon(DjlIcons.chevronRight),
                                onTap: onMyMacs,
                              ),
                            ],
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          child: ListenableBuilder(
                            listenable: controller,
                            builder: (context, _) => SettingsGroup(
                              title: l10n.settingsNewChats,
                              children: [
                                // Which mode the home composer starts a chat
                                // in: Code (a project folder) or Work.
                                SettingsMenuRow<bool>(
                                  key: const Key('new-chat-mode-setting'),
                                  label: l10n.settingsNewChatMode,
                                  valueLabel: controller.newChatsInCode
                                      ? l10n.desktopScopeProjects
                                      : l10n.desktopScopeStudio,
                                  value: controller.newChatsInCode,
                                  options: {
                                    true: l10n.desktopScopeProjects,
                                    false: l10n.desktopScopeStudio,
                                  },
                                  onChanged:
                                      controller.ready && !controller.saving
                                      ? controller.setNewChatsInCode
                                      : null,
                                ),
                              ],
                            ),
                          ),
                        ),
                        if (onCloud case final onCloud?)
                          Padding(
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
                            child: SettingsGroup(
                              title: 'DJL Cloud',
                              children: [
                                SettingsLinkRow(
                                  title: signedIn
                                      ? l10n.settingsOpenCloudChat
                                      : l10n.settingsSignInCloud,
                                  subtitle: email ?? l10n.settingsCloudSubtitle,
                                  leading: const Icon(DjlIcons.cloud),
                                  onTap: onCloud,
                                ),
                              ],
                            ),
                          ),
                        SettingsControls(
                          controller: controller,
                          taskStatus: SettingsGroup(
                            title: l10n.settingsDevicePermissions,
                            // Dividers start under the text, past the icon tile.
                            dividerIndent: 62,
                            children: [taskStatus, ?remoteNotifications],
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          child: ListenableBuilder(
                            listenable: desktop.usage,
                            builder: (context, _) => desktop.usage.accountsMode
                                ? UsageAccountsCard(desktop: desktop)
                                : PairedUsageCard(controller: desktop.usage),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          child: SettingsArchivedChatsCard(desktop: desktop),
                        ),
                        const Padding(
                          padding: EdgeInsets.symmetric(horizontal: 16),
                          child: LocalAboutCard(),
                        ),
                      ],
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: SizedBox(
                    height: MediaQuery.paddingOf(context).bottom + 16,
                  ),
                ),
              ],
            ),
            // Content fades out under the status bar instead of a solid bar.
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              height: top + 24,
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        DjlAmbientBackground.topColor(context),
                        DjlAmbientBackground.topColor(
                          context,
                        ).withValues(alpha: 0),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            if (!embedded)
              Positioned(
                top: top + 8,
                left: 16,
                child: const DjlGlassBackButton(key: Key('settings.back')),
              ),
          ],
        ),
      ),
    );
  }
}
