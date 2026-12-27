import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { documents, workers } from "@/server/db/schema";
import { eq, and, sql, lte, gte, desc } from "drizzle-orm";

export const documentsRouter = createTRPCRouter({
  listByWorker: protectedProcedure
    .input(z.object({ workerId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const data = await ctx.db
        .select()
        .from(documents)
        .where(
          and(
            eq(documents.workerId, input.workerId),
            eq(documents.agencyId, ctx.agencyId)
          )
        )
        .orderBy(desc(documents.createdAt));

      return data;
    }),

  create: protectedProcedure
    .input(
      z.object({
        workerId: z.string().uuid(),
        type: z.string().min(1).max(100),
        name: z.string().min(1).max(255),
        fileUrl: z.string().max(1000).optional(),
        fileKey: z.string().max(500).optional(),
        fileSizeBytes: z.number().optional(),
        mimeType: z.string().max(100).optional(),
        issueDate: z.string().optional(),
        expiryDate: z.string().optional(),
        validityDays: z.number().optional(),
        status: z
          .enum(["pending", "uploaded", "verified", "expired", "rejected"])
          .optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [doc] = await ctx.db
        .insert(documents)
        .values({
          ...input,
          agencyId: ctx.agencyId,
        })
        .returning();

      return doc;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: z.object({
          status: z
            .enum(["pending", "uploaded", "verified", "expired", "rejected"])
            .optional(),
          fileUrl: z.string().optional(),
          fileKey: z.string().optional(),
          fileSizeBytes: z.number().optional(),
          mimeType: z.string().optional(),
          issueDate: z.string().optional(),
          expiryDate: z.string().optional(),
          notes: z.string().optional(),
        }),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [doc] = await ctx.db
        .update(documents)
        .set({
          ...input.data,
          updatedAt: new Date(),
        })
        .where(
          and(eq(documents.id, input.id), eq(documents.agencyId, ctx.agencyId))
        )
        .returning();

      return doc;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(documents)
        .where(
          and(eq(documents.id, input.id), eq(documents.agencyId, ctx.agencyId))
        );
      return { success: true };
    }),

  // Document expiry summary for dashboard
  getExpirySummary: protectedProcedure.query(async ({ ctx }) => {
    const today = new Date().toISOString().split("T")[0];
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];
    const in60Days = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    const [expired, critical, warning, valid] = await Promise.all([
      // Expired
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(documents)
        .where(
          and(
            eq(documents.agencyId, ctx.agencyId),
            lte(documents.expiryDate, today)
          )
        ),
      // Critical: expires within 30 days
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(documents)
        .where(
          and(
            eq(documents.agencyId, ctx.agencyId),
            gte(documents.expiryDate, today),
            lte(documents.expiryDate, in30Days)
          )
        ),
      // Warning: expires within 60 days
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(documents)
        .where(
          and(
            eq(documents.agencyId, ctx.agencyId),
            gte(documents.expiryDate, in30Days),
            lte(documents.expiryDate, in60Days)
          )
        ),
      // Valid: expires after 60 days or no expiry
      ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(documents)
        .where(
          and(
            eq(documents.agencyId, ctx.agencyId),
            gte(documents.expiryDate, in60Days)
          )
        ),
    ]);

    return {
      expired: expired[0]?.count ?? 0,
      critical: critical[0]?.count ?? 0,
      warning: warning[0]?.count ?? 0,
      valid: valid[0]?.count ?? 0,
      total:
        (expired[0]?.count ?? 0) +
        (critical[0]?.count ?? 0) +
        (warning[0]?.count ?? 0) +
        (valid[0]?.count ?? 0),
    };
  }),

  // Upcoming expirations for dashboard
  getUpcomingExpirations: protectedProcedure
    .input(
      z.object({
        days: z.number().min(1).max(90).default(30),
        limit: z.number().min(1).max(50).default(10),
      })
    )
    .query(async ({ ctx, input }) => {
      const today = new Date().toISOString().split("T")[0];
      const futureDate = new Date(
        Date.now() + input.days * 24 * 60 * 60 * 1000
      )
        .toISOString()
        .split("T")[0];

      const data = await ctx.db
        .select({
          document: documents,
          workerFirstName: workers.firstName,
          workerLastName: workers.lastName,
        })
        .from(documents)
        .innerJoin(workers, eq(documents.workerId, workers.id))
        .where(
          and(
            eq(documents.agencyId, ctx.agencyId),
            gte(documents.expiryDate, today),
            lte(documents.expiryDate, futureDate)
          )
        )
        .orderBy(documents.expiryDate)
        .limit(input.limit);

      return data;
    }),
});
