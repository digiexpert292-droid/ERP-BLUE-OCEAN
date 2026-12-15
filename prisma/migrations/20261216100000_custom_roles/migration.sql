-- A custom role works like a built-in staff role (its base) with its own permissions.
ALTER TABLE "roles" ADD COLUMN "base_role" VARCHAR(40);
