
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

export async function createSong(data: {
    id: string;
    user_id: string;
    title: string;
    original_filename: string;
    storage_key: string;
    file_size: number;
    mime_type: string;
}) {
    return prisma.song.create({ data });
}

export async function getSong(songId: string, userId: string) {
    return prisma.song.findFirst({ where: { id: songId, user_id: userId } });
}

export async function deleteSong(songId: string, userId: string) {
    return prisma.song.deleteMany({ where: { id: songId, user_id: userId } });
}

export async function updateSongStatus(songId: string, userId: string, status: 'pending' | 'uploaded' | 'failed') {
    return prisma.song.updateMany({ where: { id: songId, user_id: userId }, data: { status } });
}

export async function getSongsByUser(userId: string) {
    return prisma.song.findMany({ where: { user_id: userId }, orderBy: { created_at: 'desc' } });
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