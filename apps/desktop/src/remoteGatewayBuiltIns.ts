// FILE: remoteGatewayBuiltIns.ts
// Purpose: DJL's built-in plugins and skills as plain JSON for the phone bridge, which
// cannot import the TypeScript contracts. Agent instructions stay on this computer.

import {
  BUILT_IN_PLUGINS,
  BUILT_IN_SKILLS,
  type ProviderMentionReference,
  type ProviderPluginDescriptor,
  type ProviderSkillDescriptor,
} from "@djl/contracts";

export interface RemoteGatewayComposerBuiltIns {
  plugins: Array<{
    plugin: ProviderPluginDescriptor;
    mention: ProviderMentionReference;
    mcpServers: string[];
  }>;
  skills: ProviderSkillDescriptor[];
}

export function remoteGatewayComposerBuiltIns(): RemoteGatewayComposerBuiltIns {
  return {
    plugins: BUILT_IN_PLUGINS.map(({ plugin, mention, mcpServers }) => ({
      plugin,
      mention,
      mcpServers: [...mcpServers],
    })),
    skills: BUILT_IN_SKILLS.map(({ instructions: _instructions, ...skill }) => skill),
  };
}
