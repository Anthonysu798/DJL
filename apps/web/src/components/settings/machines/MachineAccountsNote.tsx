// FILE: MachineAccountsNote.tsx
// Purpose: One quiet line above the AI accounts when the window shows a remote machine, so it
//          is clear that sign-ins happen on that machine and not on this computer.
// Layer: Settings UI components (machines)

import { useTranslation } from "react-i18next";

import { CentralIcon } from "~/lib/central-icons";
import { useActiveRemoteMachine } from "~/machines/useDesktopMachines";

export function MachineAccountsNote() {
  const { t } = useTranslation("settings");
  const machine = useActiveRemoteMachine();
  if (!machine) return null;
  return (
    <p
      className="flex items-center gap-2 text-xs text-muted-foreground"
      data-testid="machine-accounts-note"
    >
      <CentralIcon name="server" className="size-3.5 shrink-0" />
      <span>
        <span className="font-medium text-[var(--color-text-foreground)]">
          {t("machines.accountsOn", { name: machine.name })}
        </span>
        {" · "}
        {t("machines.accountsOnBody")}
      </span>
    </p>
  );
}
