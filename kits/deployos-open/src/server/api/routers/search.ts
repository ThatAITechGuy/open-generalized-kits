import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { workers, employers, jobOrders } from "@/server/db/schema";
import { eq, and, ilike, sql } from "drizzle-orm";

export const searchRouter = createTRPCRouter({
  global: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200) }))
    .query(async ({ ctx, input }) => {
      const q = `%${input.query}%`;

      const [workerResults, employerResults, jobOrderResults] = await Promise.all([
        ctx.db
          .select({
            id: workers.id,
            firstName: workers.firstName,
            lastName: workers.lastName,
            email: workers.email,
            status: workers.status,
          })
          .from(workers)
          .where(
            and(
              eq(workers.agencyId, ctx.agencyId),
              sql`(${ilike(workers.firstName, q)} OR ${ilike(workers.lastName, q)} OR ${ilike(workers.email, q)})`
            )
          )
          .limit(5),
        ctx.db
          .select({
            id: employers.id,
            companyName: employers.companyName,
            country: employers.country,
            contactName: employers.contactName,
          })
          .from(employers)
          .where(
            and(
              eq(employers.agencyId, ctx.agencyId),
              sql`(${ilike(employers.companyName, q)} OR ${ilike(employers.contactName, q)})`
            )
          )
          .limit(5),
        ctx.db
          .select({
            id: jobOrders.id,
            title: jobOrders.title,
            country: jobOrders.country,
            status: jobOrders.status,
          })
          .from(jobOrders)
          .where(
            and(
              eq(jobOrders.agencyId, ctx.agencyId),
              ilike(jobOrders.title, q)
            )
          )
          .limit(5),
      ]);

      return {
        workers: workerResults,
        employers: employerResults,
        jobOrders: jobOrderResults,
      };
    }),
});
