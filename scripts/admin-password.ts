import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const email = process.argv[2] ?? process.env.SEED_ADMIN_EMAIL;
  const connectionString = process.env.DATABASE_URL;
  if (!email || !connectionString)
    throw new Error("Set DATABASE_URL and provide an admin email.");
  if (!process.stdin.isTTY)
    throw new Error("Run this command in an interactive terminal.");

  // Keep readline editing enabled while suppressing password echo.
  const prompt = createInterface({
    input: process.stdin,
    terminal: true,
    output: new Writable({
      write(_chunk, _encoding, done) {
        done();
      },
    }),
  });
  prompt.on("SIGINT", () => prompt.close());
  let password: string;
  try {
    process.stdout.write(`New password for ${email}: `);
    password = await prompt.question("");
    if (password.length < 8 || Buffer.byteLength(password) > 72) {
      throw new Error("Use at least 8 characters and at most 72 UTF-8 bytes.");
    }
    process.stdout.write("\nConfirm password: ");
    if (password !== (await prompt.question("")))
      throw new Error("Passwords do not match.");
  } finally {
    prompt.close();
    console.log();
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
  try {
    const result = await prisma.admin.updateMany({
      where: { email, role: { isFullAccess: true } },
      data: { password: await bcrypt.hash(password, 12) },
    });
    if (!result.count)
      throw new Error("No full-access admin found for that email.");
    console.log("Admin password updated.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(
    error.name === "Error"
      ? error.message
      : "Password reset failed. Check the database connection.",
  );
  process.exitCode = 1;
});
