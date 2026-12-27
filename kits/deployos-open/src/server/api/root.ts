import { createCallerFactory, createTRPCRouter } from "./trpc";
import { workersRouter } from "./routers/workers";
import { employersRouter } from "./routers/employers";
import { documentsRouter } from "./routers/documents";
import { jobOrdersRouter } from "./routers/job-orders";
import { deploymentsRouter } from "./routers/deployments";
import { complianceRouter } from "./routers/compliance";
import { agencyRouter } from "./routers/agency";
import { searchRouter } from "./routers/search";

export const appRouter = createTRPCRouter({
  workers: workersRouter,
  employers: employersRouter,
  documents: documentsRouter,
  jobOrders: jobOrdersRouter,
  deployments: deploymentsRouter,
  compliance: complianceRouter,
  agency: agencyRouter,
  search: searchRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
