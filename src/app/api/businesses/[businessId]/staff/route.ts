import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ERROR_KEYS } from "@/lib/domain/errors";
import type { Business } from "@/lib/domain/types";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  requireBusinessOwner,
  type StaffMembershipRecord,
} from "@/lib/firebase/authz";
import {
  createStaffInvite,
  listPendingInvitesForBusiness,
  revokeInvite,
} from "@/lib/firebase/invites";

const createInviteSchema = z.object({
  role: z.enum(["employee", "owner"]).default("employee"),
});

interface RouteContext {
  params: Promise<{ businessId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { businessId } = await context.params;
  const owner = await requireBusinessOwner(businessId);
  if (!owner) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const db = getAdminDb();
    const [staffSnap, pendingInvites] = await Promise.all([
      db
        .collection("businesses")
        .doc(businessId)
        .collection("staff")
        .where("status", "==", "active")
        .get(),
      listPendingInvitesForBusiness(businessId),
    ]);

    const staff = staffSnap.docs
      .map((doc) => ({ ...(doc.data() as StaffMembershipRecord), uid: doc.id }))
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
        return a.addedAt < b.addedAt ? -1 : 1;
      });

    return NextResponse.json({ staff, pendingInvites }, { status: 200 });
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  const { businessId } = await context.params;
  const owner = await requireBusinessOwner(businessId);
  if (!owner) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const bizSnap = await db.collection("businesses").doc(businessId).get();
    if (!bizSnap.exists) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.notFound },
        { status: 404 }
      );
    }
    const business = bizSnap.data() as Business;

    const invite = await createStaffInvite({
      businessId,
      businessName: business.name,
      role: parsed.data.role,
      createdBy: owner.user.uid,
    });

    return NextResponse.json({ invite }, { status: 201 });
  } catch {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const { businessId } = await context.params;
  const owner = await requireBusinessOwner(businessId);
  if (!owner) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const inviteToken = searchParams.get("inviteToken");
    const targetUid = searchParams.get("uid");

    if (inviteToken) {
      const revoked = await revokeInvite(inviteToken, businessId);
      if (!revoked) {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.inviteNotFound },
          { status: 404 }
        );
      }
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    if (!targetUid) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const staffCollection = db
      .collection("businesses")
      .doc(businessId)
      .collection("staff");
    const targetRef = staffCollection.doc(targetUid);
    const userRef = db.collection("users").doc(targetUid);
    const now = new Date().toISOString();

    await db.runTransaction(async (tx) => {
      const targetSnap = await tx.get(targetRef);
      if (!targetSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const targetData = targetSnap.data() as StaffMembershipRecord;
      if (targetData.role === "owner" && targetData.status === "active") {
        const activeOwnersSnap = await tx.get(
          staffCollection
            .where("role", "==", "owner")
            .where("status", "==", "active")
        );
        if (activeOwnersSnap.size <= 1) {
          throw new Error("LAST_OWNER");
        }
      }

      tx.update(targetRef, {
        status: "revoked",
        revokedAt: now,
        revokedBy: owner.user.uid,
      });

      tx.update(userRef, {
        staffBusinessIds: FieldValue.arrayRemove(businessId),
        updatedAt: now,
      });
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.notFound },
          { status: 404 }
        );
      }
      if (err.message === "LAST_OWNER") {
        return NextResponse.json(
          { errorKey: ERROR_KEYS.cannotRemoveLastOwner },
          { status: 400 }
        );
      }
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
