// Ukázková data: seed.sql (fiktivní) + nahrání vlastních seed fotek do Object Storage.
// Spouštět ručně, až budou zaregistrované demo účty: npm run db:seed
import { readFile, readdir } from "node:fs/promises";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(await readFile(new URL("../seed.sql", import.meta.url), "utf8"));
await client.end();

const s3 = new S3Client({
  endpoint: process.env.STORAGE_ENDPOINT,
  region: process.env.STORAGE_REGION || "eu-central-1",
  credentials: { accessKeyId: process.env.STORAGE_ACCESS_KEY_ID, secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY },
  forcePathStyle: true,
});
const dir = new URL("../seed/photos/", import.meta.url);
for (const name of await readdir(dir)) {
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.STORAGE_BUCKET || "hoppy-photos",
      Key: `seed/${name}`,
      Body: await readFile(new URL(name, dir)),
      ContentType: "image/jpeg",
    }),
  );
}
console.log("seed: hotovo");
