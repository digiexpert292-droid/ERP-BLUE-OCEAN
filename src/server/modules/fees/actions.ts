"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import {
  decideFor,
  markRefundPaidFor,
  requestDiscountFor,
  requestRefundFor,
  requestWaiverFor,
} from "./adjustments"
import {
  cancelChallanFor,
  issueChallanFor,
  markChallanPaidFor,
  reconcileFor,
  type ReconcileResult,
} from "./challans"
import { closeDayFor } from "./day-close"
import { chargeLateFeesFor } from "./dues"
import { cancelInvoiceFor } from "./invoices"
import { recordPaymentFor, voidReceiptFor } from "./payments"
import {
  previewPolicyDiscounts,
  saveScholarshipFor,
  deleteScholarshipFor,
  saveSiblingPolicyFor,
  type PolicyDiscount,
} from "./scholarships"
import { createFeePlanFor, deleteFeePlanFor, updateFeePlanFor } from "./plans"

export async function createFeePlan(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createFeePlanFor(await getContext(), raw)
}

export async function updateFeePlan(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateFeePlanFor(await getContext(), raw)
}

export async function cancelInvoice(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return cancelInvoiceFor(await getContext(), raw)
}

export async function recordPayment(
  raw: unknown,
): Promise<ActionResult<{ paymentId: string; receipt: string }>> {
  return recordPaymentFor(await getContext(), raw)
}

export async function voidReceipt(
  raw: unknown,
): Promise<ActionResult<{ paymentId: string; receipt: string }>> {
  return voidReceiptFor(await getContext(), raw)
}

export async function requestDiscount(
  raw: unknown,
): Promise<ActionResult<{ id: string; amount: number }>> {
  return requestDiscountFor(await getContext(), raw)
}

export async function requestWaiver(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return requestWaiverFor(await getContext(), raw)
}

export async function requestRefund(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return requestRefundFor(await getContext(), raw)
}

export async function decide(
  raw: unknown,
): Promise<ActionResult<{ id: string; status: string }>> {
  return decideFor(await getContext(), raw)
}

export async function markRefundPaid(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return markRefundPaidFor(await getContext(), raw)
}

export async function chargeLateFees(): Promise<
  ActionResult<{ charged: number; amount: number }>
> {
  return chargeLateFeesFor(await getContext())
}

export async function saveScholarship(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return saveScholarshipFor(await getContext(), raw)
}

export async function saveSiblingPolicy(
  raw: unknown,
): Promise<ActionResult<{ second: number; thirdPlus: number }>> {
  return saveSiblingPolicyFor(await getContext(), raw)
}

/** The standing discounts a student would get on a new enrolment. */
export async function studentPolicyDiscounts(
  studentId: string,
): Promise<PolicyDiscount[]> {
  return previewPolicyDiscounts(await getContext(), studentId)
}

export async function issueChallan(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return issueChallanFor(await getContext(), raw)
}

export async function markChallanPaid(
  raw: unknown,
): Promise<ActionResult<{ number: string; receipt: string }>> {
  return markChallanPaidFor(await getContext(), raw)
}

export async function cancelChallan(
  raw: unknown,
): Promise<ActionResult<{ number: string }>> {
  return cancelChallanFor(await getContext(), raw)
}

export async function reconcileBankFile(
  raw: unknown,
): Promise<ActionResult<{ results: ReconcileResult[]; paid: number }>> {
  return reconcileFor(await getContext(), raw)
}

export async function closeDay(
  raw: unknown,
): Promise<ActionResult<{ id: string; total: number; variance: number }>> {
  return closeDayFor(await getContext(), raw)
}

export async function deleteFeePlan(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteFeePlanFor(await getContext(), raw)
}

export async function deleteScholarship(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteScholarshipFor(await getContext(), raw)
}
