import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env.js';

const s3 = new S3Client({
    region: 'auto',
    endpoint: env.r2_s3_endpoint,
    credentials: {
        accessKeyId: env.r2_access_key_id,
        secretAccessKey: env.r2_secret_access_key,
    },
});

export async function createPresignedPutUrl(storageKey: string, contentType: string): Promise<string> {
    return getSignedUrl(
        s3,
        new PutObjectCommand({ Bucket: env.bucket_name, Key: storageKey, ContentType: contentType }),
        { expiresIn: 300 },
    );
}

export async function deleteObject(storageKey: string): Promise<void> {
    await s3.send(new DeleteObjectCommand({ Bucket: env.bucket_name, Key: storageKey }));
}
