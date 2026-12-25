import { SYSTEM_PATH } from "../config/system.ts";
import { selectKept, type Outcome, type RollPlan } from "../rules/dice/engine.ts";
import { localize } from "../utils/i18n.ts";

const { DialogV2 } = foundry.applications.api;
const { renderTemplate } = foundry.applications.handlebars;

export const chooseKeep = async (
  plan: RollPlan,
  outcome: Outcome,
  options: readonly number[]
): Promise<number | null> => {
  const content = await renderTemplate(`${SYSTEM_PATH}/templates/dialogs/keep.hbs`, {
    options: options.map((count) => ({
      count,
      selected: count === (outcome.keptDice?.length ?? 1),
      ...selectKept(plan, outcome, count),
    })),
  });
  const result: unknown = await DialogV2.wait({
    window: { title: localize("VILEBORN.Progression.Keep") },
    content,
    modal: true,
    rejectClose: false,
    buttons: [
      {
        action: "confirm",
        label: localize("VILEBORN.Power.Confirm"),
        default: true,
        callback: async (_event: PointerEvent | SubmitEvent, button: HTMLButtonElement) =>
          Number(button.form ? new FormData(button.form).get("count") : NaN),
      },
      { action: "cancel", label: localize("VILEBORN.Progression.DefaultKeep"), callback: async () => null },
    ],
  });
  return typeof result === "number" && options.includes(result) ? result : null;
};
