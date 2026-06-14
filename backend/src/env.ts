import dotenv from 'dotenv';

dotenv.config();

export const env = {
    db_url: process.env.DATABASE_URL!,
    google_client_id: process.env.GOOGLE_CLIENT_ID!,
    google_client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    r2_token: process.env.R2_TOKEN!,
    r2_access_key_id: process.env.R2_ACCESS_KEY_ID!,
    r2_secret_access_key: process.env.R2_SECRET_ACCESS_KEY!,
    r2_s3_endpoint: process.env.R2_S3_ENDPOINT!,
    bucket_name: process.env.BUCKET_NAME!,
    jwt_secret: process.env.JWT_SECRET!,
}

export function checkEnv() {
    // make sure all env vars are set
    for (const [key, value] of Object.entries(env)) {
        if (!value) {
            throw new Error(`Missing environment variable: ${key}`);
        }
    }
}

checkEnv();