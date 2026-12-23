import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { getAdminDb } from "@/lib/firebase/admin";
import type { StaffInviteRecord } from "@/lib/firebase/invites";
import { getServerSessionUser } from "@/lib/firebase/session";

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const user = await getServerSessionUser();
  if (!user) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.unauthorized },
      { status: 401 }
    );
  }

  try {
    const { token } = await context.params;
    const db = getAdminDb();
    const inviteRef = db.collection("invites").doc(token);
    const nowIso = new Date().toISOString();

    const result = await db.runTransaction(async (tx) => {
      const inviteSnap = await tx.get(inviteRef);
      if (!inviteSnap.exists) {
        throw new Error("INVITE_NOT_FOUND");
      }

      const invite = inviteSnap.data() as StaffInviteRecord;
      if (invite.status === "accepted") {
        throw new Error("INVITE_USED");
      }
      if (invite.status === "revoked") {
        throw new Error("INVITE_REVOKED");
      }
      if (invite.expiresAt <= nowIso) {
        throw new Error("INVITE_EXPIRED");
      }

      const bizRef = db.collection("businesses").doc(invite.businessId);
      const bizSnap = await tx.get(bizRef);
      if (!bizSnap.exists) {
        throw new Error("INVITE_NOT_FOUND");
      }

      const staffRef = bizRef.collection("staff").doc(user.uid);
      const userRef = db.collection("users").doc(user.uid);

      tx.update(inviteRef, {
        status: "accepted",
        usedBy: user.uid,
        usedAt: nowIso,
      });

      tx.set(
        staffRef,
        {
          uid: user.uid,
          businessId: invite.businessId,
          role: invite.role,
          status: "active",
          displayName: user.displayName || user.email.split("@")[0] || "",
          email: user.email,
          addedAt: nowIso,
          addedBy: invite.createdBy,
        },
        { merge: true }
      );

      tx.update(userRef, {
        staffBusinessIds: FieldValue.arrayUnion(invite.businessId),
        updatedAt: nowIso,
      });

      return {
        businessId: invite.businessId,
        role: invite.role,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof Error) {
      switch (err.message) {
        case "INVITE_NOT_FOUND":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.inviteNotFound },
            { status: 404 }
          );
        case "INVITE_USED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.inviteAlreadyUsed },
            { status: 409 }
          );
        case "INVITE_REVOKED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.inviteRevoked },
            { status: 410 }
          );
        case "INVITE_EXPIRED":
          return NextResponse.json(
            { errorKey: ERROR_KEYS.inviteExpired },
            { status: 410 }
          );
      }
    }
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
