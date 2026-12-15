import { resetSocialAccountCache, subscribeSocialAccountChanges } from "./marketing/accountCache";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Schema } from "effect";
import { isElectron } from "~/env";
import { useLocalStorage } from "~/hooks/useLocalStorage";
import { ensureNativeApi } from "~/nativeApi";
import { CentralIcon } from "~/lib/central-icons";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogPanel,
} from "~/components/ui/dialog";
import { Button } from "~/components/ui/button";
import {
  Menu,
  MenuGroup,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuSeparator,
  MenuShortcut,
} from "./ui/menu";
import {
  CLOUD_WELCOME_DISMISSED_STORAGE_KEY,
  requestFirstRunTourReplay,
  resolveCloudWelcome,
} from "~/onboarding/firstRunTour";
import { ChevronsUpDownIcon, SettingsIcon, CircleQuestionIcon } from "~/lib/icons";
import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { SidebarMenuButton } from "~/components/ui/sidebar";
import type { SettingsSectionId } from "~/settingsNavigation";
import { formatShortcutLabel } from "~/keybindings";
import { providerDiscoveryQueryKeys } from "~/lib/providerDiscoveryReactQuery";
import { serverConfigQueryOptions } from "~/lib/serverReactQuery";
import { cn, isLinuxPlatform } from "~/lib/utils";
import { useIsRemoteMachineActive } from "~/machines/useDesktopMachines";
import { toastManager } from "./ui/toast";
import {
  CLOUD_ACCOUNT_QUERY_KEY,
  DjlCloudAccountCard,
} from "~/components/settings/DjlCloudAccountCard";

// The desktop app menu opens Settings with CmdOrCtrl+, everywhere but Linux.
const SETTINGS_SHORTCUT = {
  key: ",",
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  modKey: true,
};

/** The account's initial in a shadcn Avatar, or a person icon while signed out. */
function AccountAvatar(props: { signedIn: boolean; name: string; className?: string }) {
  return (
    <Avatar className={cn("bg-muted text-foreground", props.className)}>
      <AvatarFallback className="bg-muted text-xs font-medium">
        {props.signedIn ? (
          props.name.slice(0, 1).toUpperCase()
        ) : (
          <CentralIcon name="user" className="size-3.5 text-muted-foreground" />
        )}
      </AvatarFallback>
    </Avatar>
  );
}

export function DjlAccountEntry(
  props: {
    /** Desktop footer: a Codex/Claude-style account row that opens the account menu. */
    menu?: boolean;
    onSettings?: (section?: SettingsSectionId) => void;
  } = {},
) {
  const { t } = useTranslation("settings");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const remoteMachineActive = useIsRemoteMachineActive();
  // Shared with the first-run tour, which waits until this dialog is closed.
  const [welcomeDismissed, setWelcomeDismissed] = useLocalStorage(
    CLOUD_WELCOME_DISMISSED_STORAGE_KEY,
    false,
    Schema.Boolean,
  );
  useEffect(() => subscribeSocialAccountChanges(queryClient), [queryClient]);
  const status = useQuery({
    queryKey: CLOUD_ACCOUNT_QUERY_KEY,
    queryFn: () => ensureNativeApi().cloud.getStatus(),
    staleTime: 15_000,
  });
  const signedIn = Boolean(status.data?.signedIn && status.data.problem !== "session_expired");
  const previouslySignedIn = useRef(signedIn);
  const signOut = useMutation({
    onMutate: () => queryClient.cancelQueries({ queryKey: CLOUD_ACCOUNT_QUERY_KEY }),
    mutationFn: () => ensureNativeApi().cloud.signOut(),
    onSuccess: async (next) => {
      queryClient.setQueryData(CLOUD_ACCOUNT_QUERY_KEY, next);
      await resetSocialAccountCache(queryClient);
      setOpen(true);
      await ensureNativeApi()
        .server.refreshProviders()
        .catch(() => undefined);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: serverConfigQueryOptions().queryKey }),
        queryClient.invalidateQueries({ queryKey: providerDiscoveryQueryKeys.all }),
      ]);
    },
    onError: (error) => toastManager.add({ type: "error", title: error.message }),
  });
  const identity = signedIn
    ? (status.data?.email ?? t("cloud.accountTitle"))
    : t("cloud.signInToDjl");
  const displayName = signedIn ? (status.data?.email?.split("@")[0] ?? identity) : identity;
  const plan = (signedIn && status.data?.usage?.planId) || t("cloud.name");

  useEffect(() => {
    if (signedIn && !previouslySignedIn.current) changeOpen(false);
    else if (
      // The first-run welcome is about this computer; a fresh remote machine skips it.
      !remoteMachineActive &&
      resolveCloudWelcome({ electron: isElectron, dismissed: welcomeDismissed, status }) === "show"
    )
      setOpen(true);
    previouslySignedIn.current = signedIn;
  }, [signedIn, status, welcomeDismissed, remoteMachineActive]);

  const changeOpen = (next: boolean) => {
    if (!next) setWelcomeDismissed(true);
    setOpen(next);
  };

  return (
    <>
      {props.menu ? (
        <Menu>
          {/* shadcn's sidebar NavUser: avatar, name and plan, and a chevron. */}
          <SidebarMenuButton
            render={<MenuTrigger />}
            size="lg"
            data-testid="djl-account-entry"
            data-onboarding-target="tutorial-replay"
            aria-label={identity}
            title={identity}
            className="h-10 gap-2 px-1.5 data-[popup-open]:bg-[var(--sidebar-accent)]"
          >
            <AccountAvatar signedIn={signedIn} name={displayName} className="size-7" />
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate text-[13px] font-medium text-foreground">
                {displayName}
              </span>
              <span className="truncate text-[11px] text-muted-foreground capitalize">{plan}</span>
            </span>
            <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground" />
          </SidebarMenuButton>
          <MenuPopup side="top" align="start" sideOffset={6} className="w-60">
            <MenuItem
              onClick={() => setOpen(true)}
              className="gap-2 py-1.5"
              data-testid="djl-account-menu-header"
            >
              <AccountAvatar signedIn={signedIn} name={displayName} className="size-8" />
              <div className="grid min-w-0 flex-1 leading-tight">
                <div className="truncate text-sm font-medium text-foreground">{identity}</div>
                <div className="truncate text-xs text-muted-foreground capitalize">{plan}</div>
              </div>
            </MenuItem>
            <MenuSeparator />
            <MenuGroup>
              <MenuItem onClick={() => props.onSettings?.("usage")}>
                <CentralIcon name="gauge" className="size-4" />
                {t("navigation.items.usage.label")}
                {signedIn && status.data?.credits && (
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                    {status.data.credits.display.total}
                  </span>
                )}
              </MenuItem>
              <MenuItem onClick={() => setOpen(true)}>
                <CentralIcon name="user" className="size-4" />
                {t("cloud.accountTitle")}
              </MenuItem>
              <MenuItem data-onboarding-target="settings" onClick={() => props.onSettings?.()}>
                <SettingsIcon className="size-4" />
                {t("sidebar.settings", { ns: "shell" })}
                {isElectron && !isLinuxPlatform(navigator.platform) && (
                  <MenuShortcut aria-hidden className="text-xs">
                    {formatShortcutLabel(SETTINGS_SHORTCUT)}
                  </MenuShortcut>
                )}
              </MenuItem>
            </MenuGroup>
            <MenuSeparator />
            <MenuItem onClick={requestFirstRunTourReplay}>
              <CircleQuestionIcon className="size-4" />
              {t("onboarding.settings.title", { ns: "shell" })}
            </MenuItem>
            {signedIn && (
              <>
                <MenuSeparator />
                <MenuItem disabled={signOut.isPending} onClick={() => signOut.mutate()}>
                  <CentralIcon name="door" className="size-4" />
                  {t("cloud.signOut")}
                </MenuItem>
              </>
            )}
          </MenuPopup>
        </Menu>
      ) : (
        <Button
          variant="ghost"
          data-testid="djl-account-entry"
          onClick={() => setOpen(true)}
          className="w-full justify-start gap-2"
        >
          <AccountAvatar signedIn={signedIn} name={displayName} className="size-6" />
          <span className="truncate">{signedIn ? status.data?.email : t("cloud.signInToDjl")}</span>
        </Button>
      )}
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogPopup surface="solid" className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {signedIn ? t("cloud.accountTitle") : t("cloud.welcomeTitle")}
            </DialogTitle>
            <DialogDescription>{t("cloud.accountDescription")}</DialogDescription>
          </DialogHeader>
          <DialogPanel>
            <DjlCloudAccountCard />
          </DialogPanel>
          {!signedIn && (
            <div className="p-4 pt-0 text-center">
              <Button variant="ghost" onClick={() => changeOpen(false)}>
                {t("cloud.continueLocally")}
              </Button>
            </div>
          )}
        </DialogPopup>
      </Dialog>
    </>
  );
}
