import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { workers } from "@/server/db/schema";
import { eq, and, ilike, sql, desc, asc } from "drizzle-orm";

const workerInput = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  middleName: z.string().max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().max(20).optional(),
  nationality: z.string().max(100).optional(),
  address: z.string().optional(),
  passportNumber: z.string().max(50).optional(),
  passportExpiry: z.string().optional(),
  skills: z.array(z.string()).optional(),
  certifications: z
    .array(
      z.object({
        name: z.string(),
        issuer: z.string().optional(),
        expiryDate: z.string().optional(),
      })
    )
    .optional(),
  workHistory: z
    .array(
      z.object({
        employer: z.string(),
        position: z.string(),
        country: z.string(),
        startDate: z.string(),
        endDate: z.string().optional(),
      })
    )
    .optional(),
  destinationPreferences: z.array(z.string()).optional(),
  languagesSpoken: z.array(z.string()).optional(),
  salaryExpectation: z.number().optional(),
  salaryCurrency: z.string().max(10).optional(),
  status: z
    .enum([
      "applicant",
      "screened",
      "selected",
      "processing",
      "deployed",
      "active",
      "returned",
      "blacklisted",
    ])
    .optional(),
  notes: z.string().optional(),
});

export const workersRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        pageSize: z.number().min(1).max(100).default(20),
        search: z.string().optional(),
        status: z
          .enum([
            "applicant",
            "screened",
            "selected",
            "processing",
            "deployed",
            "active",
            "returned",
            "blacklisted",
          ])
          .optional(),
        sortBy: z
          .enum(["firstName", "lastName", "createdAt", "status"])
          .default("createdAt"),
        sortOrder: z.enum(["asc", "desc"]).default("desc"),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search, status, sortBy, sortOrder } = input;
      const offset = (page - 1) * pageSize;

      const conditions = [eq(workers.agencyId, ctx.agencyId)];

      if (status) {
        conditions.push(eq(workers.status, status));
      }

      if (search) {
        conditions.push(
          sql`(${ilike(workers.firstName, `%${search}%`)} OR ${ilike(workers.lastName, `%${search}%`)} OR ${ilike(workers.email, `%${search}%`)})`
        );
      }

      const orderFn = sortOrder === "asc" ? asc : desc;
      const orderCol =
        sortBy === "firstName"
          ? workers.firstName
          : sortBy === "lastName"
            ? workers.lastName
            : sortBy === "status"
              ? workers.status
              : workers.createdAt;

      const [data, countResult] = await Promise.all([
        ctx.db
          .select()
          .from(workers)
          .where(and(...conditions))
          .orderBy(orderFn(orderCol))
          .limit(pageSize)
          .offset(offset),
        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(workers)
          .where(and(...conditions)),
      ]);

      return {
        workers: data,
        total: countResult[0]?.count ?? 0,
        page,
        pageSize,
        totalPages: Math.ceil((countResult[0]?.count ?? 0) / pageSize),
      };
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [worker] = await ctx.db
        .select()
        .from(workers)
        .where(
          and(eq(workers.id, input.id), eq(workers.agencyId, ctx.agencyId))
        )
        .limit(1);

      if (!worker) {
        throw new Error("Worker not found");
      }

      return worker;
    }),

  create: protectedProcedure
    .input(workerInput)
    .mutation(async ({ ctx, input }) => {
      const [worker] = await ctx.db
        .insert(workers)
        .values({
          ...input,
          agencyId: ctx.agencyId,
        })
        .returning();

      return worker;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: workerInput.partial(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [worker] = await ctx.db
        .update(workers)
        .set({
          ...input.data,
          updatedAt: new Date(),
        })
        .where(
          and(eq(workers.id, input.id), eq(workers.agencyId, ctx.agencyId))
        )
        .returning();

      if (!worker) {
        throw new Error("Worker not found");
      }

      return worker;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(workers)
        .where(
          and(eq(workers.id, input.id), eq(workers.agencyId, ctx.agencyId))
        );
      return { success: true };
    }),

  getStats: protectedProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select({
        status: workers.status,
        count: sql<number>`count(*)::int`,
      })
      .from(workers)
      .where(eq(workers.agencyId, ctx.agencyId))
      .groupBy(workers.status);

    const stats: Record<string, number> = {};
    let total = 0;
    for (const row of result) {
      stats[row.status] = row.count;
      total += row.count;
    }

    return { byStatus: stats, total };
  }),
});
