// FILE: botPresetLocales.testkit.ts
// Purpose: Every desktop locale catalog, for template-string completeness tests.
// Layer: Web bots test helper

import en from "../i18n/locales/en.json";
import es from "../i18n/locales/es-419.json";
import fr from "../i18n/locales/fr.json";
import ja from "../i18n/locales/ja.json";
import ko from "../i18n/locales/ko.json";
import zhHans from "../i18n/locales/zh-Hans.json";
import zhHant from "../i18n/locales/zh-Hant.json";

type Catalog = { readonly shell: { readonly bots: { readonly presets: unknown } } };

export const BOT_LOCALES: ReadonlyArray<readonly [string, Catalog]> = [
  ["en", en],
  ["es-419", es],
  ["fr", fr],
  ["ja", ja],
  ["ko", ko],
  ["zh-Hans", zhHans],
  ["zh-Hant", zhHant],
];
