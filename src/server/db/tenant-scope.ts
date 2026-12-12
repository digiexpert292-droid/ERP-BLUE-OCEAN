import "server-only"
import { prisma } from "./prisma"
import { TENANT_MODELS } from "./tenant-models"

/**
 * Institute (tenant) isolation for database access.
 *
 * `forTenant(id)` returns a Prisma client where every query on a tenant model
 * (see TENANT_MODELS) is limited to that institute:
 * - reads, updates and deletes get `tenantId` added to their `where`, so
 *   another institute's rows are invisible ("not found");
 * - creates get `tenantId` stamped on their data;
 * - any `tenantId` the caller passes that is not this institute's throws,
 *   rather than being silently replaced — it signals a bug.
 *
 * Limits, by design:
 * - Raw SQL is removed from the type; use the plain client only in reviewed code.
 * - Nested writes (`create: { … }` inside another write) are not stamped;
 *   their `tenantId` is required by the Prisma types and must be passed.
 * - Shared models without `tenantId` (plans, permissions…) pass through.
 */

type Args = Record<string, unknown>

/** Operations whose `where` is scoped and that write no data. */
const SCOPED_READS_AND_DELETES = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "delete",
  "deleteMany",
])

/** Operations whose `where` is scoped and whose `data` must stay in the institute. */
const SCOPED_UPDATES = new Set(["update", "updateMany", "updateManyAndReturn"])

const SCOPED_CREATES = new Set(["create"])
const SCOPED_CREATE_MANY = new Set(["createMany", "createManyAndReturn"])

export class TenantMismatchError extends Error {
  constructor(model: string, operation: string) {
    super(
      `${model}.${operation} refers to another institute; tenant-scoped queries may only use their own tenantId.`,
    )
    this.name = "TenantMismatchError"
  }
}

function scopeArgs(
  tenantId: string,
  model: string,
  operation: string,
  args: Args,
): Args {
  const assertOwn = (value: unknown) => {
    if (value !== undefined && value !== tenantId)
      throw new TenantMismatchError(model, operation)
  }
  const scopeWhere = (where: unknown) => {
    const w = (where ?? {}) as Args
    assertOwn(w.tenantId)
    return { ...w, tenantId }
  }
  const stamp = (data: unknown) => {
    const d = data as Args
    assertOwn(d.tenantId)
    return { ...d, tenantId }
  }
  const keepOwn = (data: unknown) => {
    assertOwn((data as Args | undefined)?.tenantId)
    return data
  }

  if (SCOPED_READS_AND_DELETES.has(operation))
    return { ...args, where: scopeWhere(args.where) }

  if (SCOPED_UPDATES.has(operation))
    return { ...args, where: scopeWhere(args.where), data: keepOwn(args.data) }

  if (SCOPED_CREATES.has(operation)) return { ...args, data: stamp(args.data) }

  if (SCOPED_CREATE_MANY.has(operation)) {
    const data = Array.isArray(args.data)
      ? args.data.map(stamp)
      : stamp(args.data)
    return { ...args, data }
  }

  if (operation === "upsert")
    return {
      ...args,
      where: scopeWhere(args.where),
      create: stamp(args.create),
      update: keepOwn(args.update),
    }

  // Fail closed: a new Prisma operation must be handled before it can be used.
  throw new Error(`forTenant: ${model}.${operation} is not supported.`)
}

function scopedClient(tenantId: string) {
  return prisma.$extends({
    name: "tenant-scope",
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) return query(args)
          return query(
            scopeArgs(tenantId, model, operation, (args ?? {}) as Args),
          )
        },
      },
    },
  })
}

/** A Prisma client limited to one institute; raw SQL is not available on it. */
export type TenantDb = Omit<
  ReturnType<typeof scopedClient>,
  "$queryRaw" | "$executeRaw" | "$queryRawUnsafe" | "$executeRawUnsafe"
>

/** The same client inside `$transaction(async (tx) => …)`. */
export type TenantTx = Omit<
  TenantDb,
  "$extends" | "$transaction" | "$connect" | "$disconnect" | "$use" | "$on"
>

export function forTenant(tenantId: string): TenantDb {
  if (!tenantId) throw new Error("forTenant needs an institute id.")
  return scopedClient(tenantId)
}
