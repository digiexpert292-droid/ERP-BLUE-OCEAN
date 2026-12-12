"use server"

import type { SetupStepId } from "@/lib/setup-rules"
import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { markSetupStepFor } from "./setup"

export async function markSetupStep(
  raw: unknown,
): Promise<ActionResult<{ step: SetupStepId }>> {
  return markSetupStepFor(await getContext(), raw)
}
