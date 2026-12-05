import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Fotky aut a předávacích protokolů v privátním bucketu Neon Object Storage (S3 API).
// Prohlížeč nahrává i stahuje jen přes krátkodobé presigned URL.
// Vlastní názvy proměnných: Vercel jména AWS_* rezervuje pro sebe.

let instance: S3Client | undefined;

function s3() {
  instance ??= new S3Client({
    endpoint: process.env.STORAGE_ENDPOINT,
    region: process.env.STORAGE_REGION || "eu-central-1",
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: true, // Neon vyžaduje path-style adresy
  });
  return instance;
}

const bucket = () => process.env.STORAGE_BUCKET || "hoppy-photos";

/** Nový klíč fotky; vše uživatele leží pod jeho id (server tak pozná, čí fotka je). */
export const newPhotoKey = (userId: string) => `${userId}/${randomUUID()}.jpg`;

export function uploadUrl(key: string) {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: "image/jpeg" }), {
    expiresIn: 600,
  });
}

/** Odkaz na fotku na 1 hodinu (fotky inzerátů jsou veřejné, protokolů jen pro strany; bucket je privátní). */
export function photoUrl(key: string) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: 3600 });
}
