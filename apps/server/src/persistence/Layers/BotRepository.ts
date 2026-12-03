import {
  BOT_VOICE_DEFAULT,
  Bot,
  BotApproval,
  BotAvatar,
  BotId,
  BotPermission,
  BotVoice,
  BusinessProfile,
  ProviderSkillReference,
} from "@djl/contracts";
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
  pinned: Schema.Number,
  hidden: Schema.Number,
  permission: BotPermission,
  // App ids and voice are raw JSON, decoded leniently in toBot so a bad app list or voice never
  // hides the bot. A bad app list reads as no apps, never all of them. Permission above stays
  // strict: a bad value must never become "auto".
  appIds: Schema.NullOr(Schema.String),
  voice: Schema.String,
  serverId: Schema.NullOr(Schema.String),
  createdAt: Schema.String,
  updatedAt: Schema.String,
});
type BotDbRow = typeof BotDbRow.Type;

const decodeBot = Schema.decodeUnknownEffect(Bot);
const decodeAppIds = Schema.decodeUnknownOption(Schema.fromJsonString(Bot.fields.appIds));
const decodeVoice = Schema.decodeUnknownOption(Schema.fromJsonString(BotVoice));

const toBot = (row: BotDbRow) =>
  decodeBot({
    ...row,
    computerUse: row.computerUse === 1,
    pinned: row.pinned === 1,
    hidden: row.hidden === 1,
    appIds: row.appIds === null ? null : Option.getOrElse(decodeAppIds(row.appIds), () => []),
    voice: Option.getOrElse(decodeVoice(row.voice), () => BOT_VOICE_DEFAULT),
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
  pinned: bot.pinned ? 1 : 0,
  hidden: bot.hidden ? 1 : 0,
  permission: bot.permission,
  appIds: bot.appIds === null ? null : JSON.stringify(bot.appIds),
  voice: JSON.stringify(bot.voice),
  serverId: bot.serverId,
  createdAt: bot.createdAt,
  updatedAt: bot.updatedAt,
});

const decodeApproval = Schema.decodeUnknownEffect(BotApproval);

const toApproval = (row: unknown) =>
  decodeApproval(row).pipe(
    Effect.mapError(toPersistenceDecodeError("BotRepository.approvalRowToDomain")),
  );

const decodeProfile = Schema.decodeUnknownOption(Schema.fromJsonString(BusinessProfile));

// The profile is one JSON document in the generic document store (migration 061): it needs no
// columns or queries of its own, and the last save wins.
const PROFILE_KIND = "bot-profile";
const PROFILE_ID = "owner";

/** How many answered approvals the list keeps after the pending ones. */
const RESOLVED_APPROVALS_LISTED = 20;

const makeBotRepository = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const upsertRow = SqlSchema.void({
    Request: BotDbRow,
    execute: (row) =>
      sql`
        INSERT INTO bots (
          bot_id, project_id, home_path, name, description, avatar_json, model_selection_json,
          computer_use, skills_json, starters_json, preset_id, imported_from, pinned, hidden,
          permission, app_ids_json, voice_json, server_id, created_at, updated_at
        )
        VALUES (
          ${row.id}, ${row.projectId}, ${row.homePath}, ${row.name}, ${row.description},
          ${row.avatar}, ${row.modelSelection}, ${row.computerUse}, ${row.skills}, ${row.starters},
          ${row.presetId}, ${row.importedFrom}, ${row.pinned}, ${row.hidden}, ${row.permission},
          ${row.appIds}, ${row.voice}, ${row.serverId}, ${row.createdAt}, ${row.updatedAt}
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
          pinned = excluded.pinned,
          hidden = excluded.hidden,
          permission = excluded.permission,
          app_ids_json = excluded.app_ids_json,
          voice_json = excluded.voice_json,
          server_id = excluded.server_id,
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
    pinned,
    hidden,
    permission,
    app_ids_json AS "appIds",
    voice_json AS "voice",
    server_id AS "serverId",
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

  const selectByProjectId = SqlSchema.findOneOption({
    Request: Schema.Struct({ projectId: Schema.String }),
    Result: BotDbRow,
    execute: ({ projectId }) => sql`SELECT ${columns} FROM bots WHERE project_id = ${projectId}`,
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

  const getByProjectId: BotRepositoryShape["getByProjectId"] = (projectId) =>
    selectByProjectId({ projectId }).pipe(
      Effect.mapError(toPersistenceSqlError("BotRepository.getByProjectId:query")),
      Effect.flatMap((rowOption) =>
        Option.match(rowOption, {
          onNone: () => Effect.succeed(Option.none()),
          onSome: (row) => toBot(row).pipe(Effect.map(Option.some)),
        }),
      ),
    );

  const upsert: BotRepositoryShape["upsert"] = (bot) =>
    upsertRow(toRow(bot)).pipe(Effect.mapError(toPersistenceSqlError("BotRepository.upsert")));

  // Group members that were this bot stay in their groups as plain provider members.
  const remove: BotRepositoryShape["remove"] = (id) =>
    sql
      .withTransaction(
        sql`UPDATE group_members SET bot_id = NULL WHERE bot_id = ${id}`.pipe(
          Effect.andThen(sql`DELETE FROM bot_approvals WHERE bot_id = ${id}`),
          Effect.andThen(deleteRow({ id })),
        ),
      )
      .pipe(Effect.mapError(toPersistenceSqlError("BotRepository.remove")));

  const approvalColumns = sql`
    approval_id AS "id",
    bot_id AS "botId",
    thread_id AS "threadId",
    kind,
    title,
    body,
    recipient,
    status,
    created_at AS "createdAt",
    resolved_at AS "resolvedAt",
    final_body AS "finalBody"
  `;

  const insertApproval: BotRepositoryShape["insertApproval"] = (approval) =>
    sql`
      INSERT INTO bot_approvals (
        approval_id, bot_id, thread_id, kind, title, body, recipient, status, final_body,
        created_at, resolved_at
      )
      VALUES (
        ${approval.id}, ${approval.botId}, ${approval.threadId}, ${approval.kind},
        ${approval.title}, ${approval.body}, ${approval.recipient}, ${approval.status},
        ${approval.finalBody}, ${approval.createdAt}, ${approval.resolvedAt}
      )
    `.pipe(Effect.asVoid, Effect.mapError(toPersistenceSqlError("BotRepository.insertApproval")));

  const listApprovals: BotRepositoryShape["listApprovals"] = () =>
    Effect.all([
      sql`
        SELECT ${approvalColumns} FROM bot_approvals
        WHERE status = 'pending'
        ORDER BY created_at ASC, approval_id ASC
      `,
      sql`
        SELECT ${approvalColumns} FROM bot_approvals
        WHERE status <> 'pending'
        ORDER BY resolved_at DESC, approval_id DESC
        LIMIT ${RESOLVED_APPROVALS_LISTED}
      `,
    ]).pipe(
      Effect.mapError(toPersistenceSqlError("BotRepository.listApprovals:query")),
      Effect.flatMap(([pending, resolved]) =>
        Effect.forEach([...pending, ...resolved], toApproval),
      ),
    );

  const getApproval: BotRepositoryShape["getApproval"] = (id) =>
    sql`SELECT ${approvalColumns} FROM bot_approvals WHERE approval_id = ${id}`.pipe(
      Effect.mapError(toPersistenceSqlError("BotRepository.getApproval:query")),
      Effect.flatMap(([row]) =>
        row === undefined
          ? Effect.succeed(Option.none())
          : toApproval(row).pipe(Effect.map(Option.some)),
      ),
    );

  // Only a pending row changes, so a second answer can never overwrite the first.
  const resolveApproval: BotRepositoryShape["resolveApproval"] = (input) =>
    sql`
      UPDATE bot_approvals
      SET status = ${input.status}, final_body = ${input.finalBody},
        resolved_at = ${input.resolvedAt}
      WHERE approval_id = ${input.id} AND status = 'pending'
      RETURNING approval_id
    `.pipe(
      Effect.map((rows) => rows.length > 0),
      Effect.mapError(toPersistenceSqlError("BotRepository.resolveApproval")),
    );

  const getProfile: BotRepositoryShape["getProfile"] = () =>
    sql<{ body: string }>`
      SELECT body FROM marketing_documents WHERE kind = ${PROFILE_KIND} AND id = ${PROFILE_ID}
    `.pipe(
      Effect.mapError(toPersistenceSqlError("BotRepository.getProfile:query")),
      Effect.map(([row]) =>
        row === undefined ? {} : Option.getOrElse(decodeProfile(row.body), () => ({})),
      ),
    );

  const saveProfile: BotRepositoryShape["saveProfile"] = (profile) =>
    sql`
      INSERT INTO marketing_documents (kind, id, body, version, updated_at)
      VALUES (${PROFILE_KIND}, ${PROFILE_ID}, ${JSON.stringify(profile)}, 1, ${new Date().toISOString()})
      ON CONFLICT (kind, id) DO UPDATE SET
        body = excluded.body,
        version = marketing_documents.version + 1,
        updated_at = excluded.updated_at
    `.pipe(Effect.asVoid, Effect.mapError(toPersistenceSqlError("BotRepository.saveProfile")));

  return {
    list,
    get,
    getByProjectId,
    upsert,
    remove,
    insertApproval,
    listApprovals,
    getApproval,
    resolveApproval,
    getProfile,
    saveProfile,
  } satisfies BotRepositoryShape;
});

export const BotRepositoryLive = Layer.effect(BotRepository, makeBotRepository);
