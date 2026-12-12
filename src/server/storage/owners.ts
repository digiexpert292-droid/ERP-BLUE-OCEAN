import "server-only"
import {
  canReadLessonFile,
  canReadMaterialFile,
} from "@/server/modules/lms/content"
import { canReadSubmissionFile } from "@/server/modules/lms/submissions"
import { canReadMediaFile } from "@/server/modules/engagement/media"
import { canReadStaffFile } from "@/server/modules/hr/home"
import type { FileOwners } from "./storage"

// Who may read the files of each area. Each LMS task adds its area's check
// here. An area without a check
// serves nothing.
export const fileOwners: FileOwners = {
  lesson: (ctx, file) => canReadLessonFile(ctx, file.key),
  material: (ctx, file) => canReadMaterialFile(ctx, file.key),
  submission: (ctx, file) => canReadSubmissionFile(ctx, file.key),
  media: (ctx, file) => canReadMediaFile(ctx, file.key),
  "staff-document": (ctx, file) => canReadStaffFile(ctx, file),
}
