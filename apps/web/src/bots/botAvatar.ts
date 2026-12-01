// FILE: botAvatar.ts
// Purpose: The emoji and color choices for a DJL Bot's picture.
// Layer: Web bots data

import type { BotAvatar } from "@djl/contracts";

export const BOT_AVATAR_COLORS = [
  "#6366F1",
  "#2563EB",
  "#D97706",
  "#059669",
  "#0891B2",
  "#DB2777",
  "#E11D48",
  "#7C3AED",
  "#0D9488",
  "#475569",
  "#CA8A04",
  "#9333EA",
] as const;

export const BOT_AVATAR_EMOJIS = [
  "🤖",
  "🔭",
  "✍️",
  "💻",
  "📊",
  "🎞️",
  "📣",
  "🖱️",
  "🌐",
  "🧠",
  "🦊",
  "🐼",
  "🐙",
  "🦉",
  "🐝",
  "🌱",
  "⚡",
  "🎨",
  "📚",
  "🧭",
  "🛠️",
  "💡",
  "🎧",
  "🍀",
] as const;

export const DEFAULT_BOT_AVATAR: BotAvatar = { emoji: "🤖", color: "#6366F1", image: null };
