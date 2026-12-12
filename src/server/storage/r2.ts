import "server-only"
import {
  DeleteObjectCommand,
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import type { StorageDriver } from "./driver"
import type { R2Config } from "./rules"

// Cloudflare R2 through its S3-compatible API. The bucket stays private:
// files are only ever read back through the app's files route.

export function r2Driver(config: R2Config): StorageDriver {
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  })
  const Bucket = config.bucket

  return {
    name: "r2",
    async put(key, bytes, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket,
          Key: key,
          Body: bytes,
          ContentType: contentType,
        }),
      )
    },
    async get(key) {
      try {
        const res = await client.send(
          new GetObjectCommand({ Bucket, Key: key }),
        )
        return res.Body ? await res.Body.transformToByteArray() : null
      } catch (e) {
        if (e instanceof NoSuchKey) return null
        throw e
      }
    },
    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket, Key: key }))
    },
  }
}
