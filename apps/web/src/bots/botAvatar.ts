// FILE: botAvatar.ts
// Purpose: The emoji and color choices for a DJL Bot's picture, and where its mascots live.
// Layer: Web bots data

import type { BotAvatar, BotMascotId } from "@djl/contracts";

/** Mascot pictures are static files in `public/bots/mascots`, served from the app root. */
export const botMascotSrc = (mascot: BotMascotId) => `/bots/mascots/${mascot}.webp`;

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
