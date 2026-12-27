import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { employers } from "@/server/db/schema";
import { eq, and, ilike, sql, desc, asc } from "drizzle-orm";

const employerInput = z.object({
  companyName: z.string().min(1).max(255),
  country: z.string().min(1).max(100),
  industry: z.string().max(100).optional(),
  contactName: z.string().max(255).optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().max(50).optional(),
  address: z.string().optional(),
  accreditationStatus: z
    .enum(["pending", "active", "expired", "suspended", "revoked"])
    .optional(),
  accreditationExpiry: z.string().optional(),
  accreditationNumber: z.string().max(100).optional(),
  notes: z.string().optional(),
});

export const employersRouter = createTRPCRouter({
  list: protectedProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        pageSize: z.number().min(1).max(100).default(20),
        search: z.string().optional(),
        country: z.string().optional(),
        sortBy: z
          .enum(["companyName", "country", "createdAt"])
          .default("createdAt"),
        sortOrder: z.enum(["asc", "desc"]).default("desc"),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search, country, sortBy, sortOrder } = input;
      const offset = (page - 1) * pageSize;

      const conditions = [eq(employers.agencyId, ctx.agencyId)];

      if (country) {
        conditions.push(eq(employers.country, country));
      }

      if (search) {
        conditions.push(
          sql`(${ilike(employers.companyName, `%${search}%`)} OR ${ilike(employers.contactName, `%${search}%`)})`
        );
      }

      const orderFn = sortOrder === "asc" ? asc : desc;
      const orderCol =
        sortBy === "companyName"
          ? employers.companyName
          : sortBy === "country"
            ? employers.country
            : employers.createdAt;

      const [data, countResult] = await Promise.all([
        ctx.db
          .select()
          .from(employers)
          .where(and(...conditions))
          .orderBy(orderFn(orderCol))
          .limit(pageSize)
          .offset(offset),
        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(employers)
          .where(and(...conditions)),
      ]);

      return {
        employers: data,
        total: countResult[0]?.count ?? 0,
        page,
        pageSize,
        totalPages: Math.ceil((countResult[0]?.count ?? 0) / pageSize),
      };
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [employer] = await ctx.db
        .select()
        .from(employers)
        .where(
          and(eq(employers.id, input.id), eq(employers.agencyId, ctx.agencyId))
        )
        .limit(1);

      if (!employer) {
        throw new Error("Employer not found");
      }

      return employer;
    }),

  create: protectedProcedure
    .input(employerInput)
    .mutation(async ({ ctx, input }) => {
      const [employer] = await ctx.db
        .insert(employers)
        .values({
          ...input,
          agencyId: ctx.agencyId,
        })
        .returning();

      return employer;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: employerInput.partial(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [employer] = await ctx.db
        .update(employers)
        .set({
          ...input.data,
          updatedAt: new Date(),
        })
        .where(
          and(eq(employers.id, input.id), eq(employers.agencyId, ctx.agencyId))
        )
        .returning();

      if (!employer) {
        throw new Error("Employer not found");
      }

      return employer;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(employers)
        .where(
          and(eq(employers.id, input.id), eq(employers.agencyId, ctx.agencyId))
        );
      return { success: true };
    }),
});
