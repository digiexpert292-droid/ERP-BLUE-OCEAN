-- Staff added without a login get a NO_LOGIN membership, so HR and payroll
-- cover them. The role is the least-privileged staff role; a NO_LOGIN
-- membership never signs in, so it grants nothing. Skipped when the email
-- or phone already belongs to another membership.
CREATE TEMP TABLE no_login_staff AS
SELECT s.id AS staff_id, gen_random_uuid()::text AS user_id, s.tenant_id, s.name, s.email, s.phone
FROM "staff" s
WHERE s.user_id IS NULL
  AND EXISTS (SELECT 1 FROM "roles" r WHERE r.tenant_id = s.tenant_id AND r.key = 'front_desk')
  AND NOT EXISTS (
    SELECT 1 FROM "users" u
    WHERE u.tenant_id = s.tenant_id
      AND (lower(u.email) = lower(s.email) OR u.phone = s.phone)
  );

INSERT INTO "users" ("id", "tenant_id", "name", "email", "phone", "status", "role_id", "created_at", "updated_at")
SELECT n.user_id, n.tenant_id, n.name, lower(n.email), n.phone, 'NO_LOGIN',
       (SELECT r.id FROM "roles" r WHERE r.tenant_id = n.tenant_id AND r.key = 'front_desk'),
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM no_login_staff n;

UPDATE "staff" s
SET "user_id" = n.user_id
FROM no_login_staff n
WHERE s.id = n.staff_id;

DROP TABLE no_login_staff;
