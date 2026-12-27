import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { agencies } from "@/server/db/schema";
import { eq } from "drizzle-orm";

export const agencyRouter = createTRPCRouter({
  get: protectedProcedure.query(async ({ ctx }) => {
    const [agency] = await ctx.db
      .select()
      .from(agencies)
      .where(eq(agencies.id, ctx.agencyId))
      .limit(1);

    if (!agency) {
      throw new Error("Agency not found");
    }

    return agency;
  }),

  update: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255).optional(),
        licenseNumber: z.string().max(100).optional(),
        address: z.string().optional(),
        phone: z.string().max(50).optional(),
        email: z.string().email().optional(),
        website: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [agency] = await ctx.db
        .update(agencies)
        .set({
          ...input,
          updatedAt: new Date(),
        })
        .where(eq(agencies.id, ctx.agencyId))
        .returning();

      return agency;
    }),
});
