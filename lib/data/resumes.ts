import { prisma } from "@/lib/db";

/**
 * Read queries for saved resumes.
 *
 * Every query filters on `userId`, which is the authorization: nothing is
 * ever fetched by resume id alone and ownership-checked afterwards.
 *
 * Note what the list does *not* select — `text`. A resume's text is only ever
 * read by the scorer, on the server, for one resume at a time. Keeping it out
 * of the list query means the library page cannot leak it into the HTML
 * payload even by accident.
 */

const RESUME_LIST_SELECT = {
  id: true,
  name: true,
  source: true,
  fileName: true,
  charCount: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { matches: true } },
} as const;

export function listResumes(userId: string) {
  return prisma.resumeVersion.findMany({
    where: { userId },
    select: RESUME_LIST_SELECT,
    orderBy: { createdAt: "desc" },
  });
}

export type ResumeListItem = Awaited<ReturnType<typeof listResumes>>[number];

export function countResumes(userId: string) {
  return prisma.resumeVersion.count({ where: { userId } });
}

/**
 * One resume's text, for the scorer.
 *
 * Scoped by userId in the same WHERE clause, so a borrowed id returns null
 * rather than somebody else's resume.
 */
export function getResumeText(userId: string, id: string) {
  return prisma.resumeVersion.findFirst({
    where: { id, userId },
    select: { id: true, name: true, text: true },
  });
}
