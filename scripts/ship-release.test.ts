import { assert, describe, it } from "@effect/vitest";

import { CHINESE_NOTES_HEADING, composeReleaseNotes, ShipError } from "./ship-release.ts";

const ENGLISH = "### Added\n- **Several AI accounts.** Add more than one subscription.";
const CHINESE = "### 新增\n- **多个 AI 账户。** 可以添加多个订阅。";

function refusal(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    assert.instanceOf(error, ShipError);
    return (error as Error).message;
  }
  assert.fail("expected the release notes to be refused");
}

describe("composeReleaseNotes", () => {
  it("puts the Chinese notes under their heading after the English ones", () => {
    assert.strictEqual(
      composeReleaseNotes("1.2.3", `\n${ENGLISH}\n\n`, `${CHINESE}\n`),
      `DJL v1.2.3\n\n${ENGLISH}\n\n${CHINESE_NOTES_HEADING}\n\n${CHINESE}\n`,
    );
  });

  it("titles a release without a hotfix number by its short version", () => {
    assert.strictEqual(composeReleaseNotes("1.2.0", ENGLISH, CHINESE).split("\n")[0], "DJL v1.2");
  });

  it("refuses empty notes in either language", () => {
    assert.match(
      refusal(() => composeReleaseNotes("1.2.3", " \n", CHINESE)),
      /English/u,
    );
    assert.match(
      refusal(() => composeReleaseNotes("1.2.3", ENGLISH, "")),
      /Chinese/u,
    );
  });

  it("refuses Chinese notes that are not Chinese", () => {
    assert.match(
      refusal(() => composeReleaseNotes("1.2.3", ENGLISH, ENGLISH)),
      /no Chinese/u,
    );
  });

  it("refuses a rule or an h2, which would end the notes early", () => {
    assert.match(
      refusal(() => composeReleaseNotes("1.2.3", `${ENGLISH}\n\n---\n\nMore`, CHINESE)),
      /English.*'---'/u,
    );
    assert.match(
      refusal(() => composeReleaseNotes("1.2.3", ENGLISH, `## 新增\n- 一项`)),
      /Chinese.*'## 新增'/u,
    );
  });
});
