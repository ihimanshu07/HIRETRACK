/**
 * Delete anything the end-to-end suite left behind.
 *
 * Every spec cleans up after itself, but a spec that fails half way through
 * does not get to — and the next run then finds two rows where it expects
 * one. This removes exactly what the suite creates: applications whose
 * company begins `E2E `, resumes whose name begins `E2E resume`, and share
 * links labelled `E2E share`. Nothing else is touched, so it is safe to run
 * against a database that also holds real data.
 *
 *   NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env scripts/clean-e2e.ts
 */
import { prisma } from "@/lib/db";

async function main() {
  const applications = await prisma.application.deleteMany({
    where: { company: { startsWith: "E2E " } },
  });

  const resumes = await prisma.resumeVersion.deleteMany({
    where: { name: { startsWith: "E2E resume" } },
  });

  const shareLinks = await prisma.shareLink.deleteMany({
    where: { label: { startsWith: "E2E share" } },
  });

  console.log(`applications  ${applications.count}`);
  console.log(`resumes       ${resumes.count}`);
  console.log(`share links   ${shareLinks.count}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
