import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { db } from "@/server/db";
import { users, agencies } from "@/server/db/schema";
import { eq } from "drizzle-orm";

interface WebhookEvent {
  type: string;
  data: {
    id: string;
    email_addresses?: { email_address: string }[];
    first_name?: string;
    last_name?: string;
    image_url?: string;
    organization_memberships?: {
      organization: { id: string; name: string };
      role: string;
    }[];
  };
}

export async function POST(req: Request) {
  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return NextResponse.json({ error: "Missing svix headers" }, { status: 400 });
  }

  const payload = await req.json();
  const body = JSON.stringify(payload);

  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  let evt: WebhookEvent;
  try {
    const wh = new Webhook(webhookSecret);
    evt = wh.verify(body, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    }) as WebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const { type, data } = evt;

  if (type === "user.created" || type === "user.updated") {
    const email = data.email_addresses?.[0]?.email_address ?? "";
    const orgMembership = data.organization_memberships?.[0];

    let agencyId: string | undefined;

    if (orgMembership) {
      // Find or create agency for this org
      const [existingAgency] = await db
        .select()
        .from(agencies)
        .where(eq(agencies.clerkOrgId, orgMembership.organization.id))
        .limit(1);

      if (existingAgency) {
        agencyId = existingAgency.id;
      } else {
        const [newAgency] = await db
          .insert(agencies)
          .values({
            clerkOrgId: orgMembership.organization.id,
            name: orgMembership.organization.name,
            trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          })
          .returning();
        agencyId = newAgency.id;
      }
    }

    // Upsert user
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.clerkUserId, data.id))
      .limit(1);

    if (existingUser) {
      await db
        .update(users)
        .set({
          email,
          firstName: data.first_name ?? null,
          lastName: data.last_name ?? null,
          avatarUrl: data.image_url ?? null,
          agencyId: agencyId ?? existingUser.agencyId,
          updatedAt: new Date(),
        })
        .where(eq(users.clerkUserId, data.id));
    } else {
      await db.insert(users).values({
        clerkUserId: data.id,
        email,
        firstName: data.first_name ?? null,
        lastName: data.last_name ?? null,
        avatarUrl: data.image_url ?? null,
        agencyId: agencyId ?? null,
        role: orgMembership?.role === "admin" ? "owner" : "staff",
      });
    }
  }

  if (type === "user.deleted") {
    await db.delete(users).where(eq(users.clerkUserId, data.id));
  }

  return NextResponse.json({ success: true });
}
