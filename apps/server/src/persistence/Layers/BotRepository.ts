import { BOT_VOICE_DEFAULT, Bot, BotAvatar, BotId, ProviderSkillReference } from "@djl/contracts";
import { NewTaskModelSelection } from "@djl/contracts";
import { Effect, Layer, Option, Schema } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import * as SqlSchema from "effect/unstable/sql/SqlSchema";

import { toPersistenceDecodeError, toPersistenceSqlError } from "../Errors.ts";
import { BotRepository, type BotRepositoryShape } from "../Services/BotRepository.ts";

const BotDbRow = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  homePath: Schema.String,
  name: Schema.String,
  description: Schema.String,
  avatar: Schema.fromJsonString(BotAvatar),
  modelSelection: Schema.fromJsonString(NewTaskModelSelection),
  computerUse: Schema.Number,
  skills: Schema.fromJsonString(Schema.Array(ProviderSkillReference)),
  starters: Schema.fromJsonString(Schema.Array(Schema.String)),
  presetId: Schema.NullOr(Schema.String),
  importedFrom: Schema.NullOr(Schema.String),
  createdAt: Schema.String,
  updatedAt: Schema.String,
});
type BotDbRow = typeof BotDbRow.Type;

const decodeBot = Schema.decodeUnknownEffect(Bot);

const toBot = (row: BotDbRow) =>
  decodeBot({
    ...row,
    computerUse: row.computerUse === 1,
    // v2 columns arrive in migration 068 (Task A2)
    pinned: false,
    hidden: false,
    permission: "auto",
    appIds: null,
    voice: BOT_VOICE_DEFAULT,
    serverId: null,
  }).pipe(Effect.mapError(toPersistenceDecodeError("BotRepository.rowToDomain")));

const toRow = (bot: Bot): BotDbRow => ({
  id: bot.id,
  projectId: bot.projectId,
  homePath: bot.homePath,
  name: bot.name,
  description: bot.description,
  avatar: bot.avatar,
  modelSelection: bot.modelSelection,
  computerUse: bot.computerUse ? 1 : 0,
  skills: bot.skills,
  starters: bot.starters,
  presetId: bot.presetId,
  importedFrom: bot.importedFrom,
  createdAt: bot.createdAt,
  updatedAt: bot.updatedAt,
});

const makeBotRepository = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const upsertRow = SqlSchema.void({
    Request: BotDbRow,
    execute: (row) =>
      sql`
        INSERT INTO bots (
          bot_id, project_id, home_path, name, description, avatar_json, model_selection_json,
          computer_use, skills_json, starters_json, preset_id, imported_from, created_at, updated_at
        )
        VALUES (
          ${row.id}, ${row.projectId}, ${row.homePath}, ${row.name}, ${row.description},
          ${row.avatar}, ${row.modelSelection}, ${row.computerUse}, ${row.skills}, ${row.starters},
          ${row.presetId}, ${row.importedFrom}, ${row.createdAt}, ${row.updatedAt}
        )
        ON CONFLICT (bot_id) DO UPDATE SET
          project_id = excluded.project_id,
          home_path = excluded.home_path,
          name = excluded.name,
          description = excluded.description,
          avatar_json = excluded.avatar_json,
          model_selection_json = excluded.model_selection_json,
          computer_use = excluded.computer_use,
          skills_json = excluded.skills_json,
          starters_json = excluded.starters_json,
          preset_id = excluded.preset_id,
          imported_from = excluded.imported_from,
          updated_at = excluded.updated_at
      `,
  });

  const columns = sql`
    bot_id AS "id",
    project_id AS "projectId",
    home_path AS "homePath",
    name,
    description,
    avatar_json AS "avatar",
    model_selection_json AS "modelSelection",
    computer_use AS "computerUse",
    skills_json AS "skills",
    starters_json AS "starters",
    preset_id AS "presetId",
    imported_from AS "importedFrom",
    created_at AS "createdAt",
    updated_at AS "updatedAt"
  `;

  const selectAll = SqlSchema.findAll({
    Request: Schema.Struct({}),
    Result: BotDbRow,
    execute: () => sql`SELECT ${columns} FROM bots ORDER BY created_at ASC, bot_id ASC`,
  });

  const selectById = SqlSchema.findOneOption({
    Request: Schema.Struct({ id: BotId }),
    Result: BotDbRow,
    execute: ({ id }) => sql`SELECT ${columns} FROM bots WHERE bot_id = ${id}`,
  });

  const deleteRow = SqlSchema.void({
    Request: Schema.Struct({ id: BotId }),
    execute: ({ id }) => sql`DELETE FROM bots WHERE bot_id = ${id}`,
  });

  const list: BotRepositoryShape["list"] = () =>
    selectAll({}).pipe(
      Effect.mapError(toPersistenceSqlError("BotRepository.list:query")),
      Effect.flatMap((rows) => Effect.forEach(rows, toBot)),
    );

  const get: BotRepositoryShape["get"] = (id) =>
    selectById({ id }).pipe(
      Effect.mapError(toPersistenceSqlError("BotRepository.get:query")),
      Effect.flatMap((rowOption) =>
        Option.match(rowOption, {
          onNone: () => Effect.succeed(Option.none()),
          onSome: (row) => toBot(row).pipe(Effect.map(Option.some)),
        }),
      ),
    );

  const upsert: BotRepositoryShape["upsert"] = (bot) =>
    upsertRow(toRow(bot)).pipe(Effect.mapError(toPersistenceSqlError("BotRepository.upsert")));

  const remove: BotRepositoryShape["remove"] = (id) =>
    deleteRow({ id }).pipe(Effect.mapError(toPersistenceSqlError("BotRepository.remove")));

  return { list, get, upsert, remove } satisfies BotRepositoryShape;
});

export const BotRepositoryLive = Layer.effect(BotRepository, makeBotRepository);
