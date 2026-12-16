"use server"

import type { ActionResult } from "@/server/actions/define-action"
import { getContext } from "@/server/context/context"
import {
  saveAccountFor,
  saveCostCentreFor,
  deleteAccountFor,
  deleteCostCentreFor,
  setUpStandardChartFor,
} from "./accounts"
import {
  deleteAssetFor,
  disposeAssetFor,
  runDepreciationFor,
  saveAssetFor,
} from "./assets"
import { importStatementFor, postBankChargesFor } from "./bank"
import { saveBudgetsFor } from "./budgets"
import { recordExpenseFor, voidExpenseFor } from "./expenses"
import { postVoucherFor, reverseEntryFor } from "./journal"
import {
  deleteBillFor,
  deleteVendorFor,
  payBillFor,
  recordBillFor,
  saveVendorFor,
} from "./payables"
import { closeYearFor } from "./year-close"
import { postEarlierFor, type CatchUp } from "./postings"

export async function setUpStandardChart(): Promise<
  ActionResult<{ accounts: number; costCentres: number; year: string }>
> {
  return setUpStandardChartFor(await getContext())
}

export async function saveAccount(
  raw: unknown,
): Promise<ActionResult<{ code: string }>> {
  return saveAccountFor(await getContext(), raw)
}

export async function saveCostCentre(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return saveCostCentreFor(await getContext(), raw)
}

export async function postVoucher(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return postVoucherFor(await getContext(), raw)
}

export async function reverseVoucher(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return reverseEntryFor(await getContext(), raw)
}

export async function postEarlier(): Promise<ActionResult<CatchUp>> {
  return postEarlierFor(await getContext())
}

export async function recordExpense(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string; posted: boolean }>> {
  return recordExpenseFor(await getContext(), raw)
}

export async function voidExpense(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string }>> {
  return voidExpenseFor(await getContext(), raw)
}

export async function importStatement(
  raw: unknown,
): Promise<ActionResult<{ added: number; skipped: number }>> {
  return importStatementFor(await getContext(), raw)
}

export async function postBankCharges(
  raw: unknown,
): Promise<ActionResult<{ id: string; number: string; amount: number }>> {
  return postBankChargesFor(await getContext(), raw)
}

export async function saveBudgets(
  raw: unknown,
): Promise<ActionResult<{ saved: number; total: number }>> {
  return saveBudgetsFor(await getContext(), raw)
}

export async function saveVendor(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return saveVendorFor(await getContext(), raw)
}

export async function recordBill(
  raw: unknown,
): Promise<ActionResult<{ id: string; voucher: string }>> {
  return recordBillFor(await getContext(), raw)
}

export async function payBill(
  raw: unknown,
): Promise<ActionResult<{ voucher: string; status: "Part paid" | "Paid" }>> {
  return payBillFor(await getContext(), raw)
}

export async function saveAsset(
  raw: unknown,
): Promise<ActionResult<{ id: string; voucher: string }>> {
  return saveAssetFor(await getContext(), raw)
}

export async function runDepreciation(
  raw: unknown,
): Promise<ActionResult<{ voucher: string; amount: number }>> {
  return runDepreciationFor(await getContext(), raw)
}

export async function disposeAsset(
  raw: unknown,
): Promise<ActionResult<{ voucher: string; gain: number }>> {
  return disposeAssetFor(await getContext(), raw)
}

export async function closeYear(
  raw: unknown,
): Promise<ActionResult<{ voucher: string; profit: number; next: string }>> {
  return closeYearFor(await getContext(), raw)
}

export async function deleteAccount(
  raw: unknown,
): Promise<ActionResult<{ code: string }>> {
  return deleteAccountFor(await getContext(), raw)
}

export async function deleteCostCentre(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteCostCentreFor(await getContext(), raw)
}

export async function deleteVendor(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteVendorFor(await getContext(), raw)
}

export async function deleteBill(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteBillFor(await getContext(), raw)
}

export async function deleteAsset(
  raw: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteAssetFor(await getContext(), raw)
}
