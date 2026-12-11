import { PrismaClient } from "@prisma/client";

const prismaGlobal = globalThis as unknown as { prisma?: PrismaClient };

function getClient(): PrismaClient {
  if (!prismaGlobal.prisma) {
    prismaGlobal.prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
    });
  }
  return prismaGlobal.prisma;
}

// Defer client construction until a database operation runs. This lets Next.js
// collect/build route modules without connecting to a database at build time.
export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property, client) as unknown;
    return typeof value === "function" ? value.bind(client) : value;
  }
});
