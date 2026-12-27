import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import {
  complianceAlerts,
  documents,
  workers,
  countryRequirements,
} from "@/server/db/schema";
import { eq, and, sql, desc, lte } from "drizzle-orm";

export const complianceRouter = createTRPCRouter({
  getAlerts: protectedProcedure
    .input(
      z.object({
        page: z.number().min(1).default(1),
        pageSize: z.number().min(1).max(100).default(20),
        severity: z.enum(["info", "warning", "critical"]).optional(),
        unreadOnly: z.boolean().default(false),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, severity, unreadOnly } = input;
      const offset = (page - 1) * pageSize;

      const conditions = [
        eq(complianceAlerts.agencyId, ctx.agencyId),
        eq(complianceAlerts.isDismissed, false),
      ];

      if (severity) conditions.push(eq(complianceAlerts.severity, severity));
      if (unreadOnly) conditions.push(eq(complianceAlerts.isRead, false));

      const [data, countResult] = await Promise.all([
        ctx.db
          .select({
            alert: complianceAlerts,
            workerFirstName: workers.firstName,
            workerLastName: workers.lastName,
          })
          .from(complianceAlerts)
          .leftJoin(workers, eq(complianceAlerts.workerId, workers.id))
          .where(and(...conditions))
          .orderBy(desc(complianceAlerts.createdAt))
          .limit(pageSize)
          .offset(offset),
        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(complianceAlerts)
          .where(and(...conditions)),
      ]);

      return {
        alerts: data,
        total: countResult[0]?.count ?? 0,
        page,
        pageSize,
        totalPages: Math.ceil((countResult[0]?.count ?? 0) / pageSize),
      };
    }),

  markAsRead: protectedProcedure
    .input(z.object({ ids: z.array(z.string().uuid()) }))
    .mutation(async ({ ctx, input }) => {
      for (const id of input.ids) {
        await ctx.db
          .update(complianceAlerts)
          .set({ isRead: true })
          .where(
            and(
              eq(complianceAlerts.id, id),
              eq(complianceAlerts.agencyId, ctx.agencyId)
            )
          );
      }
      return { success: true };
    }),

  dismiss: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(complianceAlerts)
        .set({ isDismissed: true })
        .where(
          and(
            eq(complianceAlerts.id, input.id),
            eq(complianceAlerts.agencyId, ctx.agencyId)
          )
        );
      return { success: true };
    }),

  // Run compliance check — scans all documents for expiry issues
  runCheck: protectedProcedure.mutation(async ({ ctx }) => {
    const today = new Date().toISOString().split("T")[0];
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    // Find all documents expiring within 30 days or already expired
    const expiringDocs = await ctx.db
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
          lte(documents.expiryDate, in30Days)
        )
      );

    let created = 0;

    for (const { document: doc, workerFirstName, workerLastName } of expiringDocs) {
      const isExpired = doc.expiryDate && doc.expiryDate <= today;

      await ctx.db.insert(complianceAlerts).values({
        agencyId: ctx.agencyId,
        workerId: doc.workerId,
        documentId: doc.id,
        type: isExpired ? "document_expired" : "document_expiring",
        severity: isExpired ? "critical" : "warning",
        title: isExpired
          ? `${doc.name} has expired`
          : `${doc.name} expiring soon`,
        message: `${workerFirstName} ${workerLastName}'s ${doc.name} ${isExpired ? "expired on" : "expires on"} ${doc.expiryDate}.`,
        actionRequired: isExpired
          ? "Renew this document immediately to avoid deployment delays."
          : "Schedule renewal before expiry date.",
      });
      created++;
    }

    return { alertsCreated: created };
  }),

  getAlertStats: protectedProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select({
        severity: complianceAlerts.severity,
        count: sql<number>`count(*)::int`,
      })
      .from(complianceAlerts)
      .where(
        and(
          eq(complianceAlerts.agencyId, ctx.agencyId),
          eq(complianceAlerts.isDismissed, false)
        )
      )
      .groupBy(complianceAlerts.severity);

    const stats = { info: 0, warning: 0, critical: 0 };
    for (const row of result) {
      if (row.severity in stats) {
        stats[row.severity as keyof typeof stats] = row.count;
      }
    }

    const unreadCount = await ctx.db
      .select({ count: sql<number>`count(*)::int` })
      .from(complianceAlerts)
      .where(
        and(
          eq(complianceAlerts.agencyId, ctx.agencyId),
          eq(complianceAlerts.isDismissed, false),
          eq(complianceAlerts.isRead, false)
        )
      );

    return { ...stats, unread: unreadCount[0]?.count ?? 0 };
  }),

  // Get country requirements
  getCountryRequirements: protectedProcedure
    .input(
      z.object({
        country: z.string().optional(),
        sourceCountry: z.string().default("Philippines"),
      })
    )
    .query(async ({ ctx, input }) => {
      const conditions = [
        eq(countryRequirements.isActive, true),
        eq(countryRequirements.sourceCountry, input.sourceCountry),
      ];

      if (input.country) {
        conditions.push(eq(countryRequirements.country, input.country));
      }

      return ctx.db
        .select()
        .from(countryRequirements)
        .where(and(...conditions));
    }),
});
