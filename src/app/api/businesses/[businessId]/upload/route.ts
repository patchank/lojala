import crypto from "crypto";
import { del, put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { ERROR_KEYS } from "@/lib/domain/errors";
import { requireBusinessOwner } from "@/lib/firebase/authz";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/webp": "webp",
  "image/jpeg": "jpg",
};
const ALLOWED_FOLDERS = new Set(["logos", "stamps", "levels"]);

interface RouteContext {
  params: Promise<{ businessId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { businessId } = await context.params;
  const ownerAccess = await requireBusinessOwner(businessId);
  if (!ownerAccess) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.forbidden },
      { status: 403 }
    );
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { errorKey: ERROR_KEYS.blobNotConfigured },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "logos");
    const previousUrl = formData.get("previousUrl");

    if (!ALLOWED_FOLDERS.has(folderRaw)) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidInput },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.invalidFileType },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { errorKey: ERROR_KEYS.fileTooLarge },
        { status: 400 }
      );
    }

    const pathname = `businesses/${businessId}/${folderRaw}/${crypto.randomUUID()}.${ext}`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const blob = await put(pathname, fileBuffer, {
      access: "public",
      contentType: file.type,
      token: process.env.BLOB_READ_WRITE_TOKEN.trim(),
    });

    // Clean up replaced blob only if it belongs to this tenant's Vercel Blob prefix
    if (
      typeof previousUrl === "string" &&
      previousUrl.includes(`.public.blob.vercel-storage.com/businesses/${businessId}/`)
    ) {
      del(previousUrl, {
        token: process.env.BLOB_READ_WRITE_TOKEN.trim(),
      }).catch(() => {
        // Non-fatal cleanup
      });
    }

    return NextResponse.json({ url: blob.url }, { status: 201 });
  } catch (err) {
    console.error("[upload] Vercel Blob upload failed:", err);
    return NextResponse.json(
      { errorKey: ERROR_KEYS.generic },
      { status: 500 }
    );
  }
}
