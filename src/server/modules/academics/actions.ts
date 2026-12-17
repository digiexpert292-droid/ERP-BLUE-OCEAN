"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import {
  createBatchFor,
  createIntakeFor,
  deleteBatchFor,
  deleteIntakeFor,
  updateBatchFor,
  updateIntakeFor,
} from "./batches"
import {
  createCourseFor,
  createProgrammeFor,
  deleteCourseFor,
  deleteProgrammeFor,
  updateCourseFor,
  updateProgrammeFor,
} from "./courses"
import {
  createRoomFor,
  deleteRoomFor,
  updateRoomFor,
  type RoomView,
} from "./rooms"

export async function createRoom(
  raw: unknown,
): Promise<ActionResult<RoomView>> {
  return createRoomFor(await getContext(), raw)
}

export async function updateRoom(
  raw: unknown,
): Promise<ActionResult<RoomView>> {
  return updateRoomFor(await getContext(), raw)
}

export async function deleteRoom(raw: unknown) {
  return deleteRoomFor(await getContext(), raw)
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

export async function updateProgramme(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateProgrammeFor(await getContext(), raw)
}

export async function deleteProgramme(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteProgrammeFor(await getContext(), raw)
}

export async function updateCourse(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateCourseFor(await getContext(), raw)
}

export async function deleteCourse(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteCourseFor(await getContext(), raw)
}

export async function updateIntake(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateIntakeFor(await getContext(), raw)
}

export async function deleteIntake(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteIntakeFor(await getContext(), raw)
}

export async function updateBatch(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateBatchFor(await getContext(), raw)
}

export async function deleteBatch(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteBatchFor(await getContext(), raw)
}
