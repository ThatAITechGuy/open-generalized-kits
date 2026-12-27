/**
 * Seed data: Country-specific document requirements for Filipino workers
 * Run with: npx tsx drizzle/seed/country-requirements.ts
 */

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { countryRequirements } from "../../src/server/db/schema";

async function seed() {
  const sql = neon(process.env.DATABASE_URL!);
  const db = drizzle(sql);

  const requirements = [
    {
      country: "Saudi Arabia",
      sourceCountry: "Philippines",
      jobCategory: "General",
      requiredDocuments: [
        { type: "passport", name: "Passport (DFA)", validityDays: 3650, description: "Must have 6+ months validity" },
        { type: "employment_contract", name: "Employment Contract (POLO-verified)", validityDays: null, description: "Verified by POLO-KSA" },
        { type: "medical", name: "Medical Certificate (PEME)", validityDays: 90, description: "Must include HIV, Hepatitis, pregnancy test" },
        { type: "nbi", name: "NBI Clearance", validityDays: 365, description: "No derogatory record" },
        { type: "psa_birth", name: "PSA Birth Certificate", validityDays: null, description: "PSA-issued authenticated copy" },
        { type: "peos", name: "PEOS Certificate", validityDays: null, description: "Pre-Employment Orientation Seminar" },
        { type: "pdos", name: "PDOS Certificate (OWWA)", validityDays: null, description: "Pre-Departure Orientation Seminar" },
        { type: "owwa", name: "OWWA Membership", validityDays: 730, description: "Valid OWWA membership" },
        { type: "ofw_insurance", name: "OFW Insurance", validityDays: null, description: "Compulsory insurance per RA 10801" },
        { type: "oec", name: "OEC / OFW Pass", validityDays: 60, description: "Overseas Employment Certificate" },
        { type: "work_visa", name: "Work Visa (Iqama)", validityDays: null, description: "Saudi work visa via Musaned" },
      ],
      requiredCertifications: [],
      specialRules: [
        { rule: "no_domestic_below_23", description: "Domestic workers must be 23+ years old" },
        { rule: "musaned_contract", description: "Contract must be registered on Musaned portal" },
        { rule: "placement_fee_cap", description: "Placement fee capped at 1 month salary" },
      ],
    },
    {
      country: "United Arab Emirates",
      sourceCountry: "Philippines",
      jobCategory: "General",
      requiredDocuments: [
        { type: "passport", name: "Passport (DFA)", validityDays: 3650, description: "Must have 6+ months validity" },
        { type: "employment_contract", name: "Employment Contract (POLO-verified)", validityDays: null, description: "Verified by POLO-UAE" },
        { type: "medical", name: "Medical Certificate (PEME)", validityDays: 90, description: "GAMCA medical for UAE" },
        { type: "nbi", name: "NBI Clearance", validityDays: 365, description: "Police clearance" },
        { type: "psa_birth", name: "PSA Birth Certificate", validityDays: null },
        { type: "peos", name: "PEOS Certificate", validityDays: null },
        { type: "pdos", name: "PDOS Certificate (OWWA)", validityDays: null },
        { type: "owwa", name: "OWWA Membership", validityDays: 730 },
        { type: "ofw_insurance", name: "OFW Insurance", validityDays: null },
        { type: "oec", name: "OEC / OFW Pass", validityDays: 60 },
        { type: "work_visa", name: "UAE Work Permit", validityDays: null, description: "Via Tadbeer or MOHRE" },
      ],
      requiredCertifications: [],
      specialRules: [
        { rule: "tadbeer_domestic", description: "Domestic workers processed through Tadbeer centers" },
        { rule: "two_year_contract", description: "Standard contracts are 2 years" },
      ],
    },
    {
      country: "Hong Kong",
      sourceCountry: "Philippines",
      jobCategory: "Domestic Worker",
      requiredDocuments: [
        { type: "passport", name: "Passport (DFA)", validityDays: 3650 },
        { type: "employment_contract", name: "Standard Employment Contract (HK)", validityDays: null, description: "HK Immigration Department standard contract" },
        { type: "medical", name: "Medical Certificate", validityDays: 90 },
        { type: "nbi", name: "NBI Clearance", validityDays: 365 },
        { type: "psa_birth", name: "PSA Birth Certificate", validityDays: null },
        { type: "pdos", name: "PDOS Certificate", validityDays: null },
        { type: "owwa", name: "OWWA Membership", validityDays: 730 },
        { type: "oec", name: "OEC / OFW Pass", validityDays: 60 },
        { type: "hk_visa", name: "HK Employment Visa", validityDays: null },
      ],
      requiredCertifications: [],
      specialRules: [
        { rule: "minimum_wage_hk", description: "Minimum wage HKD 4,870/month (2024)" },
        { rule: "live_in_requirement", description: "Domestic workers must live with employer" },
        { rule: "no_placement_fee_hk", description: "HK bans placement fees for domestic workers beyond HKD 432" },
      ],
    },
    {
      country: "Japan",
      sourceCountry: "Philippines",
      jobCategory: "TITP (Technical Intern)",
      requiredDocuments: [
        { type: "passport", name: "Passport (DFA)", validityDays: 3650 },
        { type: "employment_contract", name: "Training Plan & Contract", validityDays: null },
        { type: "medical", name: "Medical Certificate", validityDays: 90 },
        { type: "nbi", name: "NBI Clearance", validityDays: 365 },
        { type: "psa_birth", name: "PSA Birth Certificate", validityDays: null },
        { type: "pdos", name: "PDOS Certificate", validityDays: null },
        { type: "owwa", name: "OWWA Membership", validityDays: 730 },
        { type: "oec", name: "OEC / OFW Pass", validityDays: 60 },
        { type: "coe", name: "Certificate of Eligibility (COE)", validityDays: 90, description: "Issued by Japan Immigration" },
        { type: "jlpt", name: "JLPT Certificate", validityDays: null, description: "Japanese Language Proficiency Test N4 minimum" },
      ],
      requiredCertifications: ["JLPT N4", "TESDA NC II (trade-specific)"],
      specialRules: [
        { rule: "titp_program", description: "Must go through TITP supervising organization" },
        { rule: "3_year_initial", description: "Initial training period is 3 years, extendable to 5" },
        { rule: "no_placement_fee_japan", description: "No placement fees under TITP" },
        { rule: "jlpt_required", description: "JLPT N4 required before departure, N3 for extension" },
      ],
    },
    {
      country: "Canada",
      sourceCountry: "Philippines",
      jobCategory: "Caregiver",
      requiredDocuments: [
        { type: "passport", name: "Passport (DFA)", validityDays: 3650 },
        { type: "employment_contract", name: "LMIA-approved Job Offer", validityDays: null, description: "Labour Market Impact Assessment approved" },
        { type: "medical", name: "Immigration Medical Exam (IME)", validityDays: 365, description: "By IRCC-designated panel physician" },
        { type: "nbi", name: "NBI Clearance", validityDays: 365 },
        { type: "psa_birth", name: "PSA Birth Certificate", validityDays: null },
        { type: "pdos", name: "PDOS Certificate", validityDays: null },
        { type: "owwa", name: "OWWA Membership", validityDays: 730 },
        { type: "oec", name: "OEC / OFW Pass", validityDays: 60 },
        { type: "work_permit", name: "Canada Work Permit", validityDays: null },
        { type: "ielts", name: "IELTS/CELPIP Score", validityDays: 730, description: "CLB 5 minimum" },
      ],
      requiredCertifications: ["IELTS/CELPIP CLB 5+"],
      specialRules: [
        { rule: "lmia_required", description: "Employer must obtain LMIA before hiring" },
        { rule: "pr_pathway", description: "Caregiver programs offer pathway to permanent residency" },
        { rule: "credential_assessment", description: "Educational credential assessment (ECA) may be required" },
      ],
    },
  ];

  for (const req of requirements) {
    await db.insert(countryRequirements).values(req);
  }

  console.log(`Seeded ${requirements.length} country requirements`);
}

seed().catch(console.error);
