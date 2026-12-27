import { router } from "../trpc";
import { channelsRouter } from "./channels";
import { brandsRouter } from "./brands";
import { settingsRouter } from "./settings";
import { pitchesRouter } from "./pitches";
import { dealsRouter } from "./deals";
import { agentRouter } from "./agent";

export const appRouter = router({
  channels: channelsRouter,
  brands: brandsRouter,
  settings: settingsRouter,
  pitches: pitchesRouter,
  deals: dealsRouter,
  agent: agentRouter,
});

export type AppRouter = typeof appRouter;
