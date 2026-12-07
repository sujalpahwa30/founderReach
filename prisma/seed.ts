import { PrismaClient } from "@prisma/client";
import { SEED_STARTUPS } from "./seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log(`Seeding ${SEED_STARTUPS.length} curated Indian startups...`);

  for (const item of SEED_STARTUPS) {
    const startup = await prisma.startup.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        website: item.website,
        description: item.description,
        industry: item.industry,
        headquarters: item.headquarters,
        stage: item.stage,
        technologiesJson: JSON.stringify(item.technologies),
        domainTagsJson: JSON.stringify(item.domainTags),
        sourceUrl: item.sourceUrl,
        sourceName: item.sourceName,
        researchDate: new Date(item.researchDate),
      },
      create: {
        slug: item.slug,
        name: item.name,
        website: item.website,
        description: item.description,
        industry: item.industry,
        headquarters: item.headquarters,
        stage: item.stage,
        technologiesJson: JSON.stringify(item.technologies),
        domainTagsJson: JSON.stringify(item.domainTags),
        sourceUrl: item.sourceUrl,
        sourceName: item.sourceName,
        researchDate: new Date(item.researchDate),
      },
    });

    const existingFounders = await prisma.founder.findMany({
      where: { startupId: startup.id },
      select: { id: true, name: true },
    });

    const existingByName = new Map(existingFounders.map((f) => [f.name, f.id]));

    for (const f of item.founders) {
      const existingId = existingByName.get(f.name);
      const data = {
        startupId: startup.id,
        name: f.name,
        designation: f.designation,
        professionalProfileUrl: f.professionalProfileUrl,
        email: f.email,
        emailSource: f.emailSource,
        verificationStatus: f.verificationStatus,
        verificationDate: f.verificationDate ? new Date(f.verificationDate) : null,
        bio: f.bio,
        sourceUrl: f.sourceUrl,
      };

      if (existingId) {
        await prisma.founder.update({
          where: { id: existingId },
          data,
        });
      } else {
        await prisma.founder.create({ data });
      }
    }
  }

  const startupCount = await prisma.startup.count();
  const founderCount = await prisma.founder.count();
  console.log(`Seed complete: ${startupCount} startups, ${founderCount} founders.`);
}

main()
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
