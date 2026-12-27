import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { deployments, workers, jobOrders, employers } from "@/server/db/schema";
import { eq, and, sql, desc } from "drizzle-orm";

export const deploymentsRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        pageSize: z.number().min(1).max(100).default(20),
        status: z
          .enum([
            "processing",
            "cleared",
            "deployed",
            "active",
            "returned",
            "cancelled",
          ])
          .optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, status } = input;
      const offset = (page - 1) * pageSize;

      const conditions = [eq(deployments.agencyId, ctx.agencyId)];
      if (status) conditions.push(eq(deployments.status, status));

      const [data, countResult] = await Promise.all([
        ctx.db
          .select({
            deployment: deployments,
            workerFirstName: workers.firstName,
            workerLastName: workers.lastName,
            jobTitle: jobOrders.title,
            employerName: employers.companyName,
            destinationCountry: jobOrders.country,
          })
          .from(deployments)
          .innerJoin(workers, eq(deployments.workerId, workers.id))
          .innerJoin(jobOrders, eq(deployments.jobOrderId, jobOrders.id))
          .leftJoin(employers, eq(jobOrders.employerId, employers.id))
          .where(and(...conditions))
          .orderBy(desc(deployments.createdAt))
          .limit(pageSize)
          .offset(offset),
        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(deployments)
          .where(and(...conditions)),
      ]);

      return {
        deployments: data,
        total: countResult[0]?.count ?? 0,
        page,
        pageSize,
        totalPages: Math.ceil((countResult[0]?.count ?? 0) / pageSize),
      };
    }),

  create: protectedProcedure
    .input(
      z.object({
        workerId: z.string().uuid(),
        jobOrderId: z.string().uuid(),
        contractStart: z.string().optional(),
        contractEnd: z.string().optional(),
        placementFee: z.string().optional(),
        feeCurrency: z.string().max(10).optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [deployment] = await ctx.db
        .insert(deployments)
        .values({
          ...input,
          agencyId: ctx.agencyId,
          statusHistory: [
            {
              status: "processing",
              timestamp: new Date().toISOString(),
              note: "Deployment created",
            },
          ],
        })
        .returning();

      return deployment;
    }),

  updateStatus: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        status: z.enum([
          "processing",
          "cleared",
          "deployed",
          "active",
          "returned",
          "cancelled",
        ]),
        note: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get current deployment to append to history
      const [current] = await ctx.db
        .select()
        .from(deployments)
        .where(
          and(
            eq(deployments.id, input.id),
            eq(deployments.agencyId, ctx.agencyId)
          )
        )
        .limit(1);

      if (!current) throw new Error("Deployment not found");

      const history = (current.statusHistory as { status: string; timestamp: string; note?: string }[]) || [];
      history.push({
        status: input.status,
        timestamp: new Date().toISOString(),
        note: input.note,
      });

      const [deployment] = await ctx.db
        .update(deployments)
        .set({
          status: input.status,
          statusHistory: history,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(deployments.id, input.id),
            eq(deployments.agencyId, ctx.agencyId)
          )
        )
        .returning();

      return deployment;
    }),

  getStats: protectedProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select({
        status: deployments.status,
        count: sql<number>`count(*)::int`,
      })
      .from(deployments)
      .where(eq(deployments.agencyId, ctx.agencyId))
      .groupBy(deployments.status);

    const stats: Record<string, number> = {};
    let total = 0;
    for (const row of result) {
      stats[row.status] = row.count;
      total += row.count;
    }
    return { byStatus: stats, total };
  }),
});
