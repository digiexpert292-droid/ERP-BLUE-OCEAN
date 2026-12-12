import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import {
  MediaLibrary,
  type MediaFolderRow,
  type MediaRow,
} from "@/components/lms/media-library"
import { Suspense } from "react"
import { DetailSkeleton } from "@/components/shared/detail-skeleton"
import { getContext } from "@/server/context/context"
import { contentCourses, materialsFor } from "@/server/modules/lms/content"
import { mediaLibrary } from "@/server/modules/engagement/media"

export const metadata: Metadata = { title: "Media library" }

const MATERIALS = "course-materials"

async function Library() {
  // Library files and folders, plus each course's materials (read-only here).
  const ctx = await getContext()
  const [library, courses] = await Promise.all([
    mediaLibrary(ctx),
    contentCourses(ctx),
  ])
  const materials = await materialsFor(
    ctx.db,
    courses.map((c) => c.id),
  )
  const used = courses.filter((c) => materials.some((m) => m.courseId === c.id))

  const folders: MediaFolderRow[] = [
    ...library.folders,
    ...(used.length ? [{ id: MATERIALS, name: "Course materials" }] : []),
    ...used.map((c) => ({
      id: `${MATERIALS}:${c.id}`,
      name: c.name,
      parentId: MATERIALS,
    })),
  ]
  const items: MediaRow[] = [
    ...library.items,
    ...materials.map((m) => ({
      id: m.id,
      folderId: `${MATERIALS}:${m.courseId}`,
      title: m.title,
      kind: m.kind === "Slides" ? ("Slides" as const) : ("PDF" as const),
      size: m.size,
      tags: [m.kind.toLowerCase()],
      usedIn: [],
      fileKey: m.fileKey,
    })),
  ]

  return (
    <MediaLibrary
      folders={folders}
      items={items}
      libraryFolders={library.folders.map((f) => f.id)}
    />
  )
}

export default function MediaLibraryPage() {
  return (
    <>
      <PageHeader
        title="Media library"
        description="One place for videos, PDFs, slides and images used across courses."
      />
      <Suspense fallback={<DetailSkeleton />}>
        <Library />
      </Suspense>
    </>
  )
}
