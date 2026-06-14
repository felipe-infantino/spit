
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from './env.js';

const adapter = new PrismaPg({
    connectionString: env.db_url,
});

const prisma = new PrismaClient({ adapter });

export async function upsertUser(google_id: string, email: string, name: string, picture_url: string | null) {
    const user = await prisma.user.upsert({
        where: { google_id },
        update: {
            last_login_at: new Date(),
        },
        create: {
            google_id,
            email,
            name,
            picture_url,
        },
    });
    return user;
}

export const connectDB = async () => {
    try {
        await prisma.$connect();
        console.log('Database connected successfully via Prisma.');
    } catch (e) {
        console.error('Failed to connect to database:', e);
        process.exit(1);
    }
}

export const disconnectDB = async () => {
    await prisma.$disconnect();
}