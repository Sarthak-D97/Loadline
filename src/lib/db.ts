import { PrismaClient } from "@prisma/client";

// One client per process; the global survives hot reloads in development.
const g = globalThis as unknown as { prisma?: PrismaClient };
export const db = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = db;
