import { BUILT_IN_PLUGINS, BUILT_IN_SKILLS } from "@djl/contracts";
import type {
  ProjectEntry,
  ProviderNativeCommandDescriptor,
  ProviderKind,
  ProviderMentionReference,
  ProviderPluginDescriptor,
  ProviderSkillDescriptor,
  ServerRecord,
} from "@djl/contracts";
import { getAgentMentionAutocompleteAliases, serverReference } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { composerPluginSuggestions } from "~/lib/composerPluginSuggestions";
import { pluginsSnapshotQueryOptions } from "~/lib/pluginsReactQuery";
import { serversQueryOptions } from "~/lib/serversReactQuery";
import {
  buildCommandSearchFields,
  buildPluginSearchFields,
  buildSkillSearchFields,
  isInstalledProviderPlugin,
  normalizeProviderDiscoveryText,
  rankProviderDiscoveryItems,
} from "~/lib/providerDiscovery";
import {
  LOCAL_FOLDER_MENTION_NAME,
  matchesLocalFolderMentionShortcut,
} from "~/lib/localFolderMentions";
import { basenameOfPath } from "../file-icons";
import type { ComposerTrigger } from "../composer-logic";
import {
  filterComposerSlashCommands,
  getAvailableComposerSlashCommands,
  getProviderNativeSlashCommandSearchTerms,
  shouldHideProviderNativeCommandFromComposerMenu,
} from "../composerSlashCommands";
import type { ComposerCommandItem } from "../components/chat/ComposerCommandMenu";
import {
  orderSkillsByGroup,
  rememberSkillChipProviders,
  resolveSkillOrigin,
  skillGroupKey,
} from "~/lib/skillOrigin";

type ComposerPluginSuggestion = {
  plugin: ProviderPluginDescriptor;
  mention: ProviderMentionReference;
};

const EMPTY_SERVERS: readonly ServerRecord[] = [];

function serverAddress(server: ServerRecord): string {
  return `${server.username}@${server.host}${server.port === 22 ? "" : `:${server.port}`}`;
}

type SearchableModelOption = {
  provider: ProviderKind;
  providerLabel: string;
  slug: string;
  name: string;
  searchSlug: string;
  searchName: string;
  searchProvider: string;
  searchUpstreamProvider: string;
};

export function useComposerCommandMenuItems(input: {
  composerTrigger: ComposerTrigger | null;
  provider: ProviderKind;
  providerPlugins: readonly ComposerPluginSuggestion[];
  providerNativeCommands: readonly ProviderNativeCommandDescriptor[];
  providerSkills: readonly ProviderSkillDescriptor[];
  workspaceEntries: readonly ProjectEntry[];
  searchableModelOptions: readonly SearchableModelOption[];
  agentModelOptions?: readonly SearchableModelOption[];
  supportsFastSlashCommand: boolean;
  canOfferCompactCommand: boolean;
  canOfferReviewCommand: boolean;
  canOfferForkCommand: boolean;
  canOfferSideCommand: boolean;
  canOfferExportCommand: boolean;
  surfaceAppSlashCommands?: ReadonlySet<string>;
  dynamicAgents: readonly { name: string; displayName: string; description?: string }[];
  isSidechat?: boolean;
}): ComposerCommandItem[] {
  const { t } = useTranslation("chat");
  const isMentionTrigger = input.composerTrigger?.kind === "mention";
  // Registered servers join the `@` picker; the query only runs while it is open.
  const serversQuery = useQuery({ ...serversQueryOptions(), enabled: isMentionTrigger });
  const servers = serversQuery.data?.servers ?? EMPTY_SERVERS;
  // So do the DJL plugins that are ready to use in this chat.
  const pluginsQuery = useQuery({ ...pluginsSnapshotQueryOptions(), enabled: isMentionTrigger });
  const djlPlugins = useMemo(
    () => (pluginsQuery.data ? composerPluginSuggestions(pluginsQuery.data) : []),
    [pluginsQuery.data],
  );
  const {
    composerTrigger,
    provider,
    providerPlugins,
    providerNativeCommands,
    providerSkills,
    workspaceEntries,
    searchableModelOptions,
    agentModelOptions,
    supportsFastSlashCommand,
    canOfferCompactCommand,
    canOfferReviewCommand,
    canOfferForkCommand,
    canOfferSideCommand,
    canOfferExportCommand,
    surfaceAppSlashCommands,
    dynamicAgents,
    isSidechat,
  } = input;

  useEffect(() => {
    rememberSkillChipProviders(providerSkills);
  }, [providerSkills]);

  return useMemo<ComposerCommandItem[]>(() => {
    if (!composerTrigger) return [];

    // Keep trigger-specific discovery outside ChatView so the view mostly orchestrates state.
    if (composerTrigger.kind === "mention") {
      const query = normalizeProviderDiscoveryText(composerTrigger.query);
      const seenProviders = new Set<ProviderKind>();

      const handoffItems: ComposerCommandItem[] = rankProviderDiscoveryItems(
        // Local chat has no tools, so it is never an @-mention target.
        (agentModelOptions ?? []).filter((option) => option.provider !== "localChat"),
        query,
        (option) => [
          { value: option.name },
          { value: option.slug },
          { value: option.providerLabel },
          { value: option.searchProvider },
        ],
      )
        .filter((option) => {
          if (query.length > 0) return true;
          if (seenProviders.has(option.provider)) return false;
          seenProviders.add(option.provider);
          return true;
        })
        .map(({ provider: targetProvider, providerLabel, slug, name }) => ({
          id: `handoff-model:${targetProvider}:${slug}`,
          type: "handoff-model" as const,
          provider: targetProvider,
          model: slug,
          label: `@${providerLabel}`,
          description: name,
        }));

      const agentItems: ComposerCommandItem[] = (() => {
        // Use dynamic agents when available, fallback to static
        if (dynamicAgents.length > 0) {
          return rankProviderDiscoveryItems(dynamicAgents, query, ({ name, displayName }) => [
            { value: name },
            { value: displayName },
          ]).map(({ name, displayName }) => ({
            id: `agent:${provider}:${name}`,
            type: "agent" as const,
            provider,
            alias: name,
            color: "violet" as const,
            label: `@${name}`,
            description: displayName,
          }));
        }
        // Static fallback
        return rankProviderDiscoveryItems(
          getAgentMentionAutocompleteAliases(provider),
          query,
          ({ alias, displayName }) => [{ value: alias }, { value: displayName }],
        ).map(({ alias, displayName, color }) => ({
          id: `agent:${provider}:${alias}`,
          type: "agent" as const,
          provider,
          alias,
          color,
          label: `@${alias}`,
          description: displayName,
        }));
      })();

      const pluginItems = rankProviderDiscoveryItems(
        [...BUILT_IN_PLUGINS, ...djlPlugins, ...providerPlugins].filter(({ plugin }) =>
          isInstalledProviderPlugin(plugin),
        ),
        query,
        ({ plugin }) => buildPluginSearchFields(plugin),
      ).map(({ plugin, mention }) => ({
        id: `plugin:${plugin.id}`,
        type: "plugin" as const,
        plugin,
        mention,
        label: plugin.interface?.displayName ?? plugin.name,
        description: plugin.interface?.shortDescription ?? plugin.source.path,
      }));
      const serverItems: ComposerCommandItem[] = rankProviderDiscoveryItems(
        servers,
        query,
        (server) => [
          { value: server.name },
          { value: server.host, weight: 200 },
          ...server.tags.map((tag) => ({ value: tag, weight: 300 })),
        ],
      ).map((server) => ({
        id: `server:${server.id}`,
        type: "server" as const,
        server,
        mention: serverReference(server),
        label: server.name,
        description: serverAddress(server),
        tierLabel: t(`servers.tier.${server.permissionTier}`, { ns: "settings" }),
      }));
      const localRootItems =
        matchesLocalFolderMentionShortcut(composerTrigger.query) && composerTrigger.query !== "/"
          ? [
              {
                id: "local-root",
                type: "local-root" as const,
                label: `@${LOCAL_FOLDER_MENTION_NAME}`,
                description: t("commandMenu.browseFolders"),
              },
            ]
          : [];
      const pathItems = workspaceEntries.map((entry) => ({
        id: `path:${entry.kind}:${entry.path}`,
        type: "path" as const,
        path: entry.path,
        pathKind: entry.kind,
        label: basenameOfPath(entry.path),
        description: entry.parentPath ?? "",
      }));
      // Keep mention suggestions ordered by primary intent: agent handoffs first,
      // then plugins, servers, local context, and subagent delegation targets.
      return [
        ...handoffItems,
        ...pluginItems,
        ...serverItems,
        ...localRootItems,
        ...pathItems,
        ...agentItems,
      ];
    }

    if (composerTrigger.kind === "slash-command") {
      const query = normalizeProviderDiscoveryText(composerTrigger.query);
      const availableCommands = getAvailableComposerSlashCommands({
        provider,
        supportsFastSlashCommand,
        canOfferCompactCommand,
        canOfferReviewCommand,
        canOfferForkCommand,
        canOfferSideCommand,
        canOfferExportCommand,
        providerNativeCommandNames: providerNativeCommands.map((command) => command.name),
      });
      const visibleAppCommands = surfaceAppSlashCommands
        ? availableCommands.filter((command) => surfaceAppSlashCommands.has(command))
        : availableCommands;
      const visibleAppCommandSet = new Set(visibleAppCommands);
      const builtInItems = filterComposerSlashCommands(
        composerTrigger.query,
        visibleAppCommands,
      ).map((definition) => ({
        id: `slash:${definition.command}`,
        type: "slash-command" as const,
        command: definition.command,
        label: definition.label,
        description: definition.description,
        source: definition.source,
      }));
      const providerCommandItems = providerNativeCommands
        .filter(
          (command) =>
            !shouldHideProviderNativeCommandFromComposerMenu(provider, command.name, {
              availableAppCommands: visibleAppCommandSet,
              isSidechat: isSidechat === true,
            }),
        )
        .map((command) => ({
          command,
          aliasFields: getProviderNativeSlashCommandSearchTerms(provider, command.name).map(
            (term) => ({
              value: term,
            }),
          ),
        }));
      const rankedProviderCommandItems = rankProviderDiscoveryItems(
        providerCommandItems,
        query,
        ({ command, aliasFields }) => [...aliasFields, ...buildCommandSearchFields(command)],
      ).map(({ command }) => ({
        id: `provider-command:${provider}:${command.name}`,
        type: "provider-native-command" as const,
        provider,
        command: command.name,
        label: `/${command.name}`,
        description: command.description ?? t("commandMenu.runNativeCommand", { provider }),
        ...(command.argumentHint ? { argumentHint: command.argumentHint } : {}),
      }));
      // `/` is the universal picker surface; provider dispatch can adapt the
      // visible slash token to backend-specific skill syntax when needed.
      const skillItems: ComposerCommandItem[] = rankProviderDiscoveryItems(
        [...BUILT_IN_SKILLS, ...providerSkills],
        query,
        buildSkillSearchFields,
      ).map((skill) => ({
        id: `skill:${skill.path}`,
        type: "skill" as const,
        skill,
        group: skillGroupKey(resolveSkillOrigin(skill), provider),
        label: skill.interface?.displayName ?? skill.name,
        description: skill.interface?.shortDescription ?? skill.description ?? skill.path,
      }));
      return [...builtInItems, ...rankedProviderCommandItems, ...skillItems];
    }

    if (composerTrigger.kind === "skill") {
      const query = normalizeProviderDiscoveryText(composerTrigger.query);
      // The selected provider's own skills lead, then DJL built-ins, Claude, Codex, shared.
      const items = rankProviderDiscoveryItems(
        [...BUILT_IN_SKILLS, ...providerSkills].filter((skill) => skill.enabled),
        query,
        buildSkillSearchFields,
      ).map((skill) => ({
        id: `skill:${skill.path}`,
        type: "skill" as const,
        skill,
        group: skillGroupKey(resolveSkillOrigin(skill), provider),
        label: skill.interface?.displayName ?? skill.name,
        description: skill.interface?.shortDescription ?? skill.description ?? skill.path,
      }));
      return orderSkillsByGroup(items, (item) => item.group);
    }

    return rankProviderDiscoveryItems(searchableModelOptions, composerTrigger.query, (option) => [
      { value: option.name },
      { value: option.slug },
      { value: option.searchName },
      { value: option.searchSlug },
      { value: option.providerLabel, weight: 200 },
      { value: option.searchProvider, weight: 200 },
      { value: option.searchUpstreamProvider, weight: 200 },
    ]).map(({ provider, providerLabel, slug, name }) => ({
      id: `model:${provider}:${slug}`,
      type: "model" as const,
      provider,
      model: slug,
      label: name,
      description: `${providerLabel} · ${slug}`,
    }));
  }, [
    agentModelOptions,
    canOfferForkCommand,
    canOfferCompactCommand,
    canOfferReviewCommand,
    canOfferSideCommand,
    canOfferExportCommand,
    composerTrigger,
    djlPlugins,
    dynamicAgents,
    provider,
    providerPlugins,
    providerNativeCommands,
    providerSkills,
    searchableModelOptions,
    servers,
    surfaceAppSlashCommands,
    supportsFastSlashCommand,
    t,
    workspaceEntries,
  ]);
}
