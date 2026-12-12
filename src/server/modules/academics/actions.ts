"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import { createBatchFor, createIntakeFor } from "./batches"
import { createCourseFor, createProgrammeFor } from "./courses"
import { createRoomFor, type RoomView } from "./rooms"

export async function createRoom(
  raw: unknown,
): Promise<ActionResult<RoomView>> {
  return createRoomFor(await getContext(), raw)
}

export async function createProgramme(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createProgrammeFor(await getContext(), raw)
}

export async function createCourse(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createCourseFor(await getContext(), raw)
}

export async function createIntake(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createIntakeFor(await getContext(), raw)
}

export async function createBatch(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createBatchFor(await getContext(), raw)
}
