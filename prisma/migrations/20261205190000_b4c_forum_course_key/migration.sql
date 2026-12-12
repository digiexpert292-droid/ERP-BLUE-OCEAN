-- One forum per course (B4c Call 1).

-- CreateIndex
CREATE UNIQUE INDEX "forums_tenant_id_course_id_key" ON "forums"("tenant_id", "course_id");
