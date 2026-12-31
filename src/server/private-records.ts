import "server-only";
import { captures } from "./captures";
import { Prisma, SectionKind, type LearningStatus, type PrismaClient } from "@prisma/client";
import type { Actor } from "./identity/actor";

function missing(): never {
  throw new Error("Record unavailable");
}

// Prisma omits undefined filters. Never allow a missing or object-shaped ID
// to widen a mutation or become a caller-controlled query operator.
function checkId(id: string) {
  if (typeof id !== "string" || !id.trim()) missing();
}

function requireRow<T>(row: T | null): T {
  return row ?? missing();
}

const resourceFields = {
  id: true, title: true, domain: true, status: true, savedAt: true, category: true,
} as const;

type RevisionInput = {
  storyId: string;
  baseRevisionId: string | null;
  periodStart: Date;
  periodEnd: Date;
  sourceIds: string[];
  claims: { section: SectionKind; text: string; evidence: string[] }[];
};

async function appendRevision(tx: Prisma.TransactionClient, ownerId: string, input: RevisionInput) {
  checkId(input.storyId);
  if (input.baseRevisionId !== null) checkId(input.baseRevisionId);
  input.sourceIds.forEach(checkId);
  const story = requireRow(await tx.story.findFirst({
    where: { ownerId, id: input.storyId, currentRevisionId: input.baseRevisionId },
    select: { id: true, currentRevision: { select: { number: true } },
      owner: { select: { timezone: true } } },
  }));
  const selected = new Set(input.sourceIds);
  const sources = await tx.source.findMany({
    where: { ownerId, id: { in: [...selected] } },
    select: {
      id: true,
      resource: { select: { title: true, domain: true, status: true } },
      note: { select: { text: true } },
    },
  });
  if (sources.length !== selected.size) missing();

  const revision = await tx.storyRevision.create({
    data: {
      ownerId, storyId: story.id, number: (story.currentRevision?.number ?? 0) + 1,
      periodStart: input.periodStart, periodEnd: input.periodEnd, timezone: story.owner.timezone,
    },
    select: { id: true, number: true },
  });
  const revisionId = revision.id;
  await tx.storySection.createMany({
    data: Object.values(SectionKind).map((kind, position) => ({ ownerId, revisionId, kind, position })),
  });
  for (const source of sources) {
    const resource = source.resource;
    // A capture records a save, never verified study. Never copy a private URL.
    const snapshot = resource ? resource.title || resource.domain : source.note?.text;
    if (!snapshot) missing();
    await tx.revisionSource.create({ data: {
      ownerId, revisionId, sourceId: source.id, snapshot,
      provenance: resource ? "CAPTURED" : "SELF_REPORTED",
    } });
  }
  for (const [position, item] of input.claims.entries()) {
    if (!item.text.trim() || item.evidence.some(id => !selected.has(id))) missing();
    const claim = await tx.claim.create({
      data: { ownerId, revisionId, position, sectionKind: item.section, text: item.text.trim() },
      select: { id: true },
    });
    for (const sourceId of new Set(item.evidence)) {
      await tx.evidenceLink.create({ data: { ownerId, revisionId, claimId: claim.id, sourceId } });
    }
  }
  const advanced = await tx.story.updateMany({
    where: { ownerId, id: story.id, currentRevisionId: input.baseRevisionId },
    data: { currentRevisionId: revisionId },
  });
  if (advanced.count !== 1) missing();
  return revision;
}

// Internal services. Public server callers enter through privateData(), never a client actor.
export function ownedRecords(db: PrismaClient, actor: Actor) {
  const ownerId = actor?.userId;
  if (typeof ownerId !== "string" || !ownerId) throw new Error("Unauthorized");
  return {
    ...captures(db, ownerId),
    async resource(id: string) {
      checkId(id);
      return requireRow(await db.learningResource.findUnique({
        where: { ownerId_id: { ownerId, id } }, select: resourceFields,
      }));
    },
    async changeStatus(id: string, status: LearningStatus) {
      checkId(id);
      if (!["SAVED", "IN_PROGRESS", "STUDIED"].includes(status)) missing();
      // The database appends transition history in this same statement.
      const changed = await db.learningResource.updateMany({
        where: { ownerId, id, status: { not: status } }, data: { status },
      });
      if (!changed.count) requireRow(await db.learningResource.findUnique({
        where: { ownerId_id: { ownerId, id } }, select: { id: true },
      }));
    },
    async deleteNote(id: string) {
      checkId(id);
      // Referenced notes require the future AD06 dependency review.
      const deleted = await db.source.deleteMany({
        where: { ownerId, id, kind: "NOTE", snapshots: { none: {} } },
      });
      if (deleted.count !== 1) missing();
    },
    async revision(id: string) {
      checkId(id);
      return requireRow(await db.storyRevision.findUnique({
        where: { ownerId_id: { ownerId, id } },
        select: {
          id: true, number: true, periodStart: true, periodEnd: true, timezone: true,
          sections: { orderBy: { position: "asc" }, select: {
            kind: true, visible: true, claims: { orderBy: { position: "asc" }, select: {
              text: true, provenance: true,
              links: { select: { snapshot: { select: { snapshot: true, provenance: true } } } },
            } },
          } },
        },
      }));
    },
    async append(input: RevisionInput) {
      try {
        return await db.$transaction(tx => appendRevision(tx, ownerId, input), {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) missing();
        throw error;
      }
    },
  };
}
