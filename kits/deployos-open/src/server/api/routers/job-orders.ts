import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { jobOrders, employers } from "@/server/db/schema";
import { eq, and, ilike, sql, desc, asc } from "drizzle-orm";

const jobOrderInput = z.object({
  employerId: z.string().uuid(),
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  country: z.string().min(1).max(100),
  positionCount: z.number().min(1).default(1),
  salaryMin: z.number().optional(),
  salaryMax: z.number().optional(),
  salaryCurrency: z.string().max(10).optional(),
  benefits: z.array(z.string()).optional(),
  requiredSkills: z.array(z.string()).optional(),
  requiredCertifications: z.array(z.string()).optional(),
  requiredExperienceYears: z.number().optional(),
  requiredGender: z.string().max(20).optional(),
  ageMin: z.number().optional(),
  ageMax: z.number().optional(),
  status: z
    .enum(["draft", "approved", "recruiting", "filled", "closed", "cancelled"])
    .optional(),
  deadline: z.string().optional(),
  notes: z.string().optional(),
});

export const jobOrdersRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        pageSize: z.number().min(1).max(100).default(20),
        search: z.string().optional(),
        status: z
          .enum([
            "draft",
            "approved",
            "recruiting",
            "filled",
            "closed",
            "cancelled",
          ])
          .optional(),
        country: z.string().optional(),
        employerId: z.string().uuid().optional(),
        sortBy: z
          .enum(["title", "country", "createdAt", "deadline"])
          .default("createdAt"),
        sortOrder: z.enum(["asc", "desc"]).default("desc"),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search, status, country, employerId, sortBy, sortOrder } = input;
      const offset = (page - 1) * pageSize;

      const conditions = [eq(jobOrders.agencyId, ctx.agencyId)];

      if (status) conditions.push(eq(jobOrders.status, status));
      if (country) conditions.push(eq(jobOrders.country, country));
      if (employerId) conditions.push(eq(jobOrders.employerId, employerId));
      if (search) {
        conditions.push(ilike(jobOrders.title, `%${search}%`));
      }

      const orderFn = sortOrder === "asc" ? asc : desc;
      const orderCol =
        sortBy === "title"
          ? jobOrders.title
          : sortBy === "country"
            ? jobOrders.country
            : sortBy === "deadline"
              ? jobOrders.deadline
              : jobOrders.createdAt;

      const [data, countResult] = await Promise.all([
        ctx.db
          .select({
            jobOrder: jobOrders,
            employerName: employers.companyName,
          })
          .from(jobOrders)
          .leftJoin(employers, eq(jobOrders.employerId, employers.id))
          .where(and(...conditions))
          .orderBy(orderFn(orderCol))
          .limit(pageSize)
          .offset(offset),
        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(jobOrders)
          .where(and(...conditions)),
      ]);

      return {
        jobOrders: data,
        total: countResult[0]?.count ?? 0,
        page,
        pageSize,
        totalPages: Math.ceil((countResult[0]?.count ?? 0) / pageSize),
      };
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [result] = await ctx.db
        .select({
          jobOrder: jobOrders,
          employerName: employers.companyName,
          employerCountry: employers.country,
        })
        .from(jobOrders)
        .leftJoin(employers, eq(jobOrders.employerId, employers.id))
        .where(
          and(
            eq(jobOrders.id, input.id),
            eq(jobOrders.agencyId, ctx.agencyId)
          )
        )
        .limit(1);

      if (!result) throw new Error("Job order not found");
      return result;
    }),

  create: protectedProcedure
    .input(jobOrderInput)
    .mutation(async ({ ctx, input }) => {
      const [jobOrder] = await ctx.db
        .insert(jobOrders)
        .values({
          ...input,
          agencyId: ctx.agencyId,
        })
        .returning();

      return jobOrder;
    }),

  update: protectedProcedure
    .input(z.object({ id: z.string().uuid(), data: jobOrderInput.partial() }))
    .mutation(async ({ ctx, input }) => {
      const [jobOrder] = await ctx.db
        .update(jobOrders)
        .set({ ...input.data, updatedAt: new Date() })
        .where(
          and(
            eq(jobOrders.id, input.id),
            eq(jobOrders.agencyId, ctx.agencyId)
          )
        )
        .returning();

      if (!jobOrder) throw new Error("Job order not found");
      return jobOrder;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(jobOrders)
        .where(
          and(
            eq(jobOrders.id, input.id),
            eq(jobOrders.agencyId, ctx.agencyId)
          )
        );
      return { success: true };
    }),
});
