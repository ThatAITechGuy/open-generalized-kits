import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  pgEnum,
  numeric,
  date,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ============================================================================
// ENUMS
// ============================================================================

export const workerStatusEnum = pgEnum("worker_status", [
  "applicant",
  "screened",
  "selected",
  "processing",
  "deployed",
  "active",
  "returned",
  "blacklisted",
]);

export const documentStatusEnum = pgEnum("document_status", [
  "pending",
  "uploaded",
  "verified",
  "expired",
  "rejected",
]);

export const jobOrderStatusEnum = pgEnum("job_order_status", [
  "draft",
  "approved",
  "recruiting",
  "filled",
  "closed",
  "cancelled",
]);

export const deploymentStatusEnum = pgEnum("deployment_status", [
  "processing",
  "cleared",
  "deployed",
  "active",
  "returned",
  "cancelled",
]);

export const accreditationStatusEnum = pgEnum("accreditation_status", [
  "pending",
  "active",
  "expired",
  "suspended",
  "revoked",
]);

export const alertSeverityEnum = pgEnum("alert_severity", [
  "info",
  "warning",
  "critical",
]);

export const alertTypeEnum = pgEnum("alert_type", [
  "document_expiring",
  "document_expired",
  "document_missing",
  "accreditation_expiring",
  "compliance_violation",
  "regulatory_update",
]);

export const subscriptionPlanEnum = pgEnum("subscription_plan", [
  "trial",
  "starter",
  "professional",
  "enterprise",
]);

// ============================================================================
// AGENCIES (Tenants)
// ============================================================================

export const agencies = pgTable("agencies", {
  id: uuid("id").defaultRandom().primaryKey(),
  clerkOrgId: varchar("clerk_org_id", { length: 255 }).unique(),
  name: varchar("name", { length: 255 }).notNull(),
  licenseNumber: varchar("license_number", { length: 100 }),
  country: varchar("country", { length: 100 }).notNull().default("Philippines"),
  address: text("address"),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  website: varchar("website", { length: 500 }),
  subscriptionPlan: subscriptionPlanEnum("subscription_plan")
    .notNull()
    .default("trial"),
  trialEndsAt: timestamp("trial_ends_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const agenciesRelations = relations(agencies, ({ many }) => ({
  users: many(users),
  workers: many(workers),
  employers: many(employers),
  complianceAlerts: many(complianceAlerts),
}));

// ============================================================================
// USERS (Agency Staff)
// ============================================================================

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: varchar("clerk_user_id", { length: 255 }).unique().notNull(),
    agencyId: uuid("agency_id").references(() => agencies.id, {
      onDelete: "cascade",
    }),
    email: varchar("email", { length: 255 }).notNull(),
    firstName: varchar("first_name", { length: 100 }),
    lastName: varchar("last_name", { length: 100 }),
    role: varchar("role", { length: 50 }).notNull().default("staff"),
    avatarUrl: varchar("avatar_url", { length: 500 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("users_agency_id_idx").on(table.agencyId)]
);

export const usersRelations = relations(users, ({ one }) => ({
  agency: one(agencies, {
    fields: [users.agencyId],
    references: [agencies.id],
  }),
}));

// ============================================================================
// WORKERS
// ============================================================================

export const workers = pgTable(
  "workers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .references(() => agencies.id, { onDelete: "cascade" })
      .notNull(),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    middleName: varchar("middle_name", { length: 100 }),
    email: varchar("email", { length: 255 }),
    phone: varchar("phone", { length: 50 }),
    dateOfBirth: date("date_of_birth"),
    gender: varchar("gender", { length: 20 }),
    nationality: varchar("nationality", { length: 100 }).default("Filipino"),
    address: text("address"),
    passportNumber: varchar("passport_number", { length: 50 }),
    passportExpiry: date("passport_expiry"),

    // Structured data stored as JSONB
    skills: jsonb("skills").$type<string[]>().default([]),
    certifications: jsonb("certifications")
      .$type<{ name: string; issuer?: string; expiryDate?: string }[]>()
      .default([]),
    workHistory: jsonb("work_history")
      .$type<
        {
          employer: string;
          position: string;
          country: string;
          startDate: string;
          endDate?: string;
        }[]
      >()
      .default([]),
    destinationPreferences: jsonb("destination_preferences")
      .$type<string[]>()
      .default([]),
    languagesSpoken: jsonb("languages_spoken").$type<string[]>().default([]),

    salaryExpectation: integer("salary_expectation"),
    salaryCurrency: varchar("salary_currency", { length: 10 }).default("PHP"),
    status: workerStatusEnum("status").notNull().default("applicant"),
    notes: text("notes"),
    photoUrl: varchar("photo_url", { length: 500 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("workers_agency_id_idx").on(table.agencyId),
    index("workers_status_idx").on(table.status),
    index("workers_agency_status_idx").on(table.agencyId, table.status),
  ]
);

export const workersRelations = relations(workers, ({ one, many }) => ({
  agency: one(agencies, {
    fields: [workers.agencyId],
    references: [agencies.id],
  }),
  documents: many(documents),
  deployments: many(deployments),
  complianceAlerts: many(complianceAlerts),
}));

// ============================================================================
// DOCUMENTS
// ============================================================================

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workerId: uuid("worker_id")
      .references(() => workers.id, { onDelete: "cascade" })
      .notNull(),
    agencyId: uuid("agency_id")
      .references(() => agencies.id, { onDelete: "cascade" })
      .notNull(),
    type: varchar("type", { length: 100 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    fileUrl: varchar("file_url", { length: 1000 }),
    fileKey: varchar("file_key", { length: 500 }),
    fileSizeBytes: integer("file_size_bytes"),
    mimeType: varchar("mime_type", { length: 100 }),
    ocrData: jsonb("ocr_data"),
    issueDate: date("issue_date"),
    expiryDate: date("expiry_date"),
    validityDays: integer("validity_days"),
    status: documentStatusEnum("status").notNull().default("pending"),
    verifiedBy: uuid("verified_by").references(() => users.id),
    verifiedAt: timestamp("verified_at"),
    countryRequirementId: uuid("country_requirement_id").references(
      () => countryRequirements.id
    ),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("documents_worker_id_idx").on(table.workerId),
    index("documents_agency_id_idx").on(table.agencyId),
    index("documents_expiry_idx").on(table.expiryDate),
    index("documents_status_idx").on(table.status),
  ]
);

export const documentsRelations = relations(documents, ({ one }) => ({
  worker: one(workers, {
    fields: [documents.workerId],
    references: [workers.id],
  }),
  agency: one(agencies, {
    fields: [documents.agencyId],
    references: [agencies.id],
  }),
  verifier: one(users, {
    fields: [documents.verifiedBy],
    references: [users.id],
  }),
  countryRequirement: one(countryRequirements, {
    fields: [documents.countryRequirementId],
    references: [countryRequirements.id],
  }),
}));

// ============================================================================
// EMPLOYERS
// ============================================================================

export const employers = pgTable(
  "employers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .references(() => agencies.id, { onDelete: "cascade" })
      .notNull(),
    companyName: varchar("company_name", { length: 255 }).notNull(),
    country: varchar("country", { length: 100 }).notNull(),
    industry: varchar("industry", { length: 100 }),
    contactName: varchar("contact_name", { length: 255 }),
    contactEmail: varchar("contact_email", { length: 255 }),
    contactPhone: varchar("contact_phone", { length: 50 }),
    address: text("address"),
    accreditationStatus: accreditationStatusEnum("accreditation_status")
      .notNull()
      .default("pending"),
    accreditationExpiry: date("accreditation_expiry"),
    accreditationNumber: varchar("accreditation_number", { length: 100 }),
    notes: text("notes"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("employers_agency_id_idx").on(table.agencyId),
    index("employers_country_idx").on(table.country),
  ]
);

export const employersRelations = relations(employers, ({ one, many }) => ({
  agency: one(agencies, {
    fields: [employers.agencyId],
    references: [agencies.id],
  }),
  jobOrders: many(jobOrders),
}));

// ============================================================================
// JOB ORDERS
// ============================================================================

export const jobOrders = pgTable(
  "job_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employerId: uuid("employer_id")
      .references(() => employers.id, { onDelete: "cascade" })
      .notNull(),
    agencyId: uuid("agency_id")
      .references(() => agencies.id, { onDelete: "cascade" })
      .notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    country: varchar("country", { length: 100 }).notNull(),
    positionCount: integer("position_count").notNull().default(1),
    filledCount: integer("filled_count").notNull().default(0),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    salaryCurrency: varchar("salary_currency", { length: 10 }).default("USD"),
    benefits: jsonb("benefits").$type<string[]>().default([]),
    requiredSkills: jsonb("required_skills").$type<string[]>().default([]),
    requiredCertifications: jsonb("required_certifications")
      .$type<string[]>()
      .default([]),
    requiredExperienceYears: integer("required_experience_years"),
    requiredGender: varchar("required_gender", { length: 20 }),
    ageMin: integer("age_min"),
    ageMax: integer("age_max"),
    status: jobOrderStatusEnum("status").notNull().default("draft"),
    deadline: date("deadline"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("job_orders_employer_id_idx").on(table.employerId),
    index("job_orders_agency_id_idx").on(table.agencyId),
    index("job_orders_status_idx").on(table.status),
    index("job_orders_country_idx").on(table.country),
  ]
);

export const jobOrdersRelations = relations(jobOrders, ({ one, many }) => ({
  employer: one(employers, {
    fields: [jobOrders.employerId],
    references: [employers.id],
  }),
  agency: one(agencies, {
    fields: [jobOrders.agencyId],
    references: [agencies.id],
  }),
  deployments: many(deployments),
  matchResults: many(matchResults),
}));

// ============================================================================
// DEPLOYMENTS
// ============================================================================

export const deployments = pgTable(
  "deployments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workerId: uuid("worker_id")
      .references(() => workers.id, { onDelete: "cascade" })
      .notNull(),
    jobOrderId: uuid("job_order_id")
      .references(() => jobOrders.id, { onDelete: "cascade" })
      .notNull(),
    agencyId: uuid("agency_id")
      .references(() => agencies.id, { onDelete: "cascade" })
      .notNull(),
    status: deploymentStatusEnum("status").notNull().default("processing"),
    contractStart: date("contract_start"),
    contractEnd: date("contract_end"),
    placementFee: numeric("placement_fee", { precision: 12, scale: 2 }),
    feeCurrency: varchar("fee_currency", { length: 10 }).default("PHP"),
    expenses: numeric("expenses", { precision: 12, scale: 2 }),
    flightDate: date("flight_date"),
    flightDetails: text("flight_details"),
    notes: text("notes"),
    statusHistory: jsonb("status_history")
      .$type<{ status: string; timestamp: string; note?: string }[]>()
      .default([]),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("deployments_worker_id_idx").on(table.workerId),
    index("deployments_job_order_id_idx").on(table.jobOrderId),
    index("deployments_agency_id_idx").on(table.agencyId),
    index("deployments_status_idx").on(table.status),
  ]
);

export const deploymentsRelations = relations(deployments, ({ one }) => ({
  worker: one(workers, {
    fields: [deployments.workerId],
    references: [workers.id],
  }),
  jobOrder: one(jobOrders, {
    fields: [deployments.jobOrderId],
    references: [jobOrders.id],
  }),
  agency: one(agencies, {
    fields: [deployments.agencyId],
    references: [agencies.id],
  }),
}));

// ============================================================================
// COUNTRY REQUIREMENTS (Compliance Rules)
// ============================================================================

export const countryRequirements = pgTable(
  "country_requirements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    country: varchar("country", { length: 100 }).notNull(),
    jobCategory: varchar("job_category", { length: 100 }),
    sourceCountry: varchar("source_country", { length: 100 })
      .notNull()
      .default("Philippines"),
    requiredDocuments: jsonb("required_documents")
      .$type<
        {
          type: string;
          name: string;
          validityDays: number | null;
          description?: string;
        }[]
      >()
      .notNull(),
    requiredCertifications: jsonb("required_certifications")
      .$type<string[]>()
      .default([]),
    specialRules: jsonb("special_rules")
      .$type<{ rule: string; description: string }[]>()
      .default([]),
    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("country_requirements_country_idx").on(table.country),
    index("country_requirements_source_idx").on(table.sourceCountry),
  ]
);

// ============================================================================
// COMPLIANCE ALERTS
// ============================================================================

export const complianceAlerts = pgTable(
  "compliance_alerts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    agencyId: uuid("agency_id")
      .references(() => agencies.id, { onDelete: "cascade" })
      .notNull(),
    workerId: uuid("worker_id").references(() => workers.id, {
      onDelete: "cascade",
    }),
    documentId: uuid("document_id").references(() => documents.id, {
      onDelete: "cascade",
    }),
    type: alertTypeEnum("type").notNull(),
    severity: alertSeverityEnum("severity").notNull().default("warning"),
    title: varchar("title", { length: 255 }).notNull(),
    message: text("message").notNull(),
    actionRequired: text("action_required"),
    isRead: boolean("is_read").notNull().default(false),
    isDismissed: boolean("is_dismissed").notNull().default(false),
    expiresAt: timestamp("expires_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("compliance_alerts_agency_id_idx").on(table.agencyId),
    index("compliance_alerts_worker_id_idx").on(table.workerId),
    index("compliance_alerts_severity_idx").on(table.severity),
    index("compliance_alerts_read_idx").on(table.isRead),
  ]
);

export const complianceAlertsRelations = relations(
  complianceAlerts,
  ({ one }) => ({
    agency: one(agencies, {
      fields: [complianceAlerts.agencyId],
      references: [agencies.id],
    }),
    worker: one(workers, {
      fields: [complianceAlerts.workerId],
      references: [workers.id],
    }),
    document: one(documents, {
      fields: [complianceAlerts.documentId],
      references: [documents.id],
    }),
  })
);

// ============================================================================
// AI MATCH RESULTS (cached)
// ============================================================================

export const matchResults = pgTable(
  "match_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    jobOrderId: uuid("job_order_id")
      .references(() => jobOrders.id, { onDelete: "cascade" })
      .notNull(),
    workerId: uuid("worker_id")
      .references(() => workers.id, { onDelete: "cascade" })
      .notNull(),
    agencyId: uuid("agency_id")
      .references(() => agencies.id, { onDelete: "cascade" })
      .notNull(),
    score: integer("score").notNull(),
    reasons: jsonb("reasons").$type<string[]>().default([]),
    concerns: jsonb("concerns").$type<string[]>().default([]),
    missingDocuments: jsonb("missing_documents").$type<string[]>().default([]),
    isShortlisted: boolean("is_shortlisted").notNull().default(false),
    cacheHash: varchar("cache_hash", { length: 64 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("match_results_job_order_id_idx").on(table.jobOrderId),
    index("match_results_agency_id_idx").on(table.agencyId),
    index("match_results_score_idx").on(table.score),
  ]
);

export const matchResultsRelations = relations(matchResults, ({ one }) => ({
  jobOrder: one(jobOrders, {
    fields: [matchResults.jobOrderId],
    references: [jobOrders.id],
  }),
  worker: one(workers, {
    fields: [matchResults.workerId],
    references: [workers.id],
  }),
  agency: one(agencies, {
    fields: [matchResults.agencyId],
    references: [agencies.id],
  }),
}));

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type Agency = typeof agencies.$inferSelect;
export type NewAgency = typeof agencies.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Worker = typeof workers.$inferSelect;
export type NewWorker = typeof workers.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type Employer = typeof employers.$inferSelect;
export type NewEmployer = typeof employers.$inferInsert;
export type JobOrder = typeof jobOrders.$inferSelect;
export type NewJobOrder = typeof jobOrders.$inferInsert;
export type Deployment = typeof deployments.$inferSelect;
export type NewDeployment = typeof deployments.$inferInsert;
export type CountryRequirement = typeof countryRequirements.$inferSelect;
export type ComplianceAlert = typeof complianceAlerts.$inferSelect;
export type MatchResult = typeof matchResults.$inferSelect;
