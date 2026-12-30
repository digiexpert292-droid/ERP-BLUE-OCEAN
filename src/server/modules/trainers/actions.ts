"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { deleteTrainerFor } from "./trainers"
import {
  assignTrainerFor,
  createTrainerFor,
  setTrainerSwitchesFor,
  unassignTrainerFor,
  updateTrainerFor,
} from "./trainers"

type Assignment = { batchId: string; trainerId: string }

export async function createTrainer(
  raw: unknown,
): Promise<ActionResult<{ id: string; userId: string }>> {
  return createTrainerFor(await getContext(), raw)
}

export async function updateTrainer(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateTrainerFor(await getContext(), raw)
}

export async function setTrainerSwitches(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return setTrainerSwitchesFor(await getContext(), raw)
}

export async function assignTrainer(
  raw: unknown,
): Promise<ActionResult<Assignment>> {
  return assignTrainerFor(await getContext(), raw)
}

export async function unassignTrainer(
  raw: unknown,
): Promise<ActionResult<Assignment>> {
  return unassignTrainerFor(await getContext(), raw)
}

export async function deleteTrainer(raw: unknown) {
  return deleteTrainerFor(await getContext(), raw)
}
