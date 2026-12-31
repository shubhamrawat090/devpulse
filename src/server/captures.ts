import "server-only";
import { captureDigest } from "./capture-digest";
import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { InvalidCapture, noteInput, page, resourceInput } from "../modules/learning/capture";

const resource = {
  id: true, originalUrl: true, title: true, selectedText: true, annotation: true,
  category: true, domain: true, type: true, channel: true, thumbnail: true,
  youtubeVideoId: true, savedAt: true, status: true,
} as const;
const note = { id: true, text: true, occurredAt: true, provenance: true } as const;

function resourceDto<T extends { status: string }>(row: T, changed: boolean) {
  return { ...row, provenance: "CAPTURED", statusProvenance:
    changed || row.status !== "SAVED" ? "SELF_REPORTED" : "CAPTURED" };
}

function digest(parts: unknown[]) {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function captures(db: PrismaClient, ownerId: string) {
  return {
    async capture(kind: "RESOURCE" | "NOTE", key: string | null, body: unknown) {
      if (!key || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) throw new InvalidCapture();
      const detail = kind === "RESOURCE"
        ? { resource: resourceInput(body) }
        : { note: noteInput(body) };
      // Validation above restricts both bodies to flat scalar fields.
      const captureKey = digest([ownerId, key]);
      const proof = captureDigest(JSON.stringify([captureKey, kind, JSON.stringify(body, Object.keys(body as object).sort())]));
      return db.$transaction(async tx => {
        // ON CONFLICT waits for the winner. READ COMMITTED gives the next
        // statement a fresh snapshot that includes its committed detail.
        const inserted = await tx.source.createMany({
          data: [{ ownerId, kind, captureKey, requestDigest: proof.current }], skipDuplicates: true,
        });
        const source = await tx.source.findUniqueOrThrow({
          where: { ownerId_captureKey: { ownerId, captureKey } },
          select: { id: true, requestDigest: true },
        });
        proof.verify(source.requestDigest);
        const ids = { ownerId, id: source.id };
        const where = { ownerId_id: ids };
        if (detail.resource) {
          const row = inserted.count
            ? await tx.learningResource.create({ data: { ...ids, ...detail.resource }, select: resource })
            : await tx.learningResource.findUniqueOrThrow({ where, select: resource });
          // A retry acknowledges the original save even after later status edits.
          return resourceDto({ ...row, status: "SAVED" }, false);
        }
        const { text, occurredAt } = detail.note;
        return inserted.count
          ? tx.workNote.create({ data: { ...ids, text, occurredAt: occurredAt ?? new Date() }, select: note })
          : tx.workNote.findUniqueOrThrow({ where, select: note });
      }, { isolationLevel: "ReadCommitted", timeout: 15000, maxWait: 15000 });
    },
    async resources(params: URLSearchParams) {
      const { take, skip, status, category } = page(params, true);
      return (await db.learningResource.findMany({
        where: { ownerId, status, category }, take, skip,
        select: { ...resource, _count: { select: { changes: true } } },
        orderBy: [{ savedAt: "desc" }, { id: "desc" }],
      })).map(({ _count, ...row }) => resourceDto(row, _count.changes > 0));
    },
    notes(params: URLSearchParams) {
      const { take, skip } = page(params, false);
      return db.workNote.findMany({
        where: { ownerId }, select: note, take, skip,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      });
    },
  };
}
