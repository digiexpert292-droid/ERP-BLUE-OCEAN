import { prisma } from "@/server/db/prisma"

// Empties the test database so each test starts clean, in one round trip.
// Only tables that hold rows are touched, and DELETE is used instead of
// TRUNCATE ... CASCADE (which also rewrites every table linked by a foreign
// key — over a hundred here — and takes seconds). Foreign-key triggers are
// paused for the transaction, so the order of deletes doesn't matter; this
// needs a superuser, as the local `postgres` user is.
// Refuses to run unless the database name ends in "_test".
export async function resetDb() {
  const [{ db }] = await prisma.$queryRaw<
    { db: string }[]
  >`select current_database() as db`
  if (!db.endsWith("_test"))
    throw new Error(`resetDb refused: "${db}" is not a test database.`)

  await prisma.$executeRawUnsafe(`
    do $$
    declare
      tbl text;
      has_rows boolean;
    begin
      set local session_replication_role = replica;
      for tbl in
        select format('public.%I', tablename) from pg_tables
        where schemaname = 'public' and tablename <> '_prisma_migrations'
      loop
        execute format('select exists (select 1 from %s)', tbl) into has_rows;
        if has_rows then
          execute format('delete from %s', tbl);
        end if;
      end loop;
    end $$`)
}
