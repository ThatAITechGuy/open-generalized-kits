import { initTRPC, TRPCError } from "@trpc/server";
import { auth } from "@clerk/nextjs/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { db } from "@/server/db";
import { users } from "@/server/db/schema";
import { eq } from "drizzle-orm";

export const createTRPCContext = async () => {
  const { userId, orgId } = await auth();

  return {
    db,
    clerkUserId: userId,
    clerkOrgId: orgId,
  };
};

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createCallerFactory = t.createCallerFactory;
export const createTRPCRouter = t.router;

// Public procedure — no auth required
export const publicProcedure = t.procedure;

// Auth middleware — requires signed-in user
const enforceAuth = t.middleware(async ({ ctx, next }) => {
  if (!ctx.clerkUserId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  // Look up the internal user record
  const [user] = await ctx.db
    .select()
    .from(users)
    .where(eq(users.clerkUserId, ctx.clerkUserId))
    .limit(1);

  if (!user) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "User not found. Please complete onboarding.",
    });
  }

  if (!user.agencyId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "User not associated with an agency.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      user,
      agencyId: user.agencyId,
    },
  });
});

// Protected procedure — requires auth + agency
export const protectedProcedure = t.procedure.use(enforceAuth);
