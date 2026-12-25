import { SYSTEM_PATH } from "../config/system.ts";
import { VilebornActor } from "../documents/actor.ts";
import { planProgression, type ProgressionAction } from "../rules/progression.ts";
import { commitProgression } from "../services/progression-service.ts";
import { notify } from "../utils/notifications.ts";

export const openProgressionGroupDialog = async (leader: VilebornActor): Promise<void> => {
  const isGM = () => game.user?.isGM === true;

  if (!isGM() || !leader.isOwner) throw new Error("VILEBORN.Error.Permission");

  const { stage, mode, session } = leader.characterState.progression;
  const action: ProgressionAction = { type: "sync", stage, mode, session };
  const candidates = (game.actors?.contents ?? []).flatMap((actor) => {
    if (
      !(actor instanceof VilebornActor) ||
      actor.type !== "character" ||
      !actor.isOwner ||
      !actor.uuid ||
      actor.uuid === leader.uuid
    )
      return [];
    const before = actor.characterState;
    try {
      if (planProgression(before, actor.items.contents, action, true) === before) return [];
    } catch {
      return [];
    }
    return [
      {
        actor,
        uuid: actor.uuid,
        name: actor.name,
        stage: before.progression.stage,
        session: before.progression.session,
        expected: JSON.stringify(before),
      },
    ];
  });

  if (!candidates.length) {
    notify.warn("VILEBORN.Progression.NoGroupTargets");
    return;
  }

  const content = await foundry.applications.handlebars.renderTemplate(
    `${SYSTEM_PATH}/templates/dialogs/progression-group.hbs`,
    {
      stage,
      session,
      modeLabel: `VILEBORN.Progression.Mode.${mode}`,
      candidates: candidates.map(({ uuid, name, stage, session }) => ({ uuid, name, stage, session })),
    }
  );

  const result: unknown = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.localize("VILEBORN.Progression.SyncGroup") },
    content,
    modal: true,
    rejectClose: false,
    buttons: [
      {
        action: "confirm",
        label: game.i18n.localize("VILEBORN.Power.Confirm"),
        default: true,
        callback: async (_event: PointerEvent | SubmitEvent, button: HTMLButtonElement) =>
          button.form ? new FormData(button.form) : null,
      },
      { action: "cancel", label: game.i18n.localize("VILEBORN.Creation.Cancel"), callback: async () => null },
    ],
  });
  if (!(result instanceof FormData)) return;

  const current = leader.characterState.progression;

  if (!isGM() || !leader.isOwner || current.stage !== stage || current.mode !== mode || current.session !== session)
    throw new Error("VILEBORN.Progression.Changed");

  const selected = result.getAll("actor");

  if (!selected.length) return;

  if (selected.some((uuid) => !candidates.some((c) => c.uuid === uuid)))
    throw new Error("VILEBORN.Progression.Invalid");

  const members = candidates.filter((c) => selected.includes(c.uuid));

  for (const member of members) {
    if (!member.actor.isOwner || JSON.stringify(member.actor.characterState) !== member.expected)
      throw new Error("VILEBORN.Progression.Changed");

    planProgression(member.actor.characterState, member.actor.items.contents, action, isGM());
  }

  let failed = false;
  for (const member of members) {
    try {
      await commitProgression(member.actor, action, isGM, member.expected);
    } catch (error) {
      failed = true;
      console.error("vileborn | Group progression failed", member.uuid, error);
    }
  }
  if (failed) notify.warn("VILEBORN.Progression.GroupPartial");
};
