import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validations";

function diagnoseAuthEnvError(error: unknown): { message: string; status: number } {
  const dbUrl = process.env.DATABASE_URL?.trim() || "";
  if (!dbUrl || dbUrl.includes("[PROJECT_REF]") || dbUrl.includes("[PASSWORD]")) {
    return {
      status: 503,
      message:
        "DATABASE_URL is not configured yet. Update .env with your Supabase PostgreSQL URLs, then run `npm run db:push` and `npm run db:seed`.",
    };
  }

  if (error instanceof Error) {
    if (error.message.includes("ENCRYPTION_KEY")) {
      return { status: 503, message: error.message };
    }
    if (
      error.message.includes("does not exist") ||
      error.message.includes("P2021") ||
      error.message.includes("relation")
    ) {
      return {
        status: 503,
        message:
          "Database connected, but tables are missing. Run `npm run db:push` and `npm run db:seed`.",
      };
    }
    if (
      error.message.includes("Authentication failed") ||
      error.message.includes("Can't reach database server") ||
      error.message.includes("ECONNREFUSED")
    ) {
      return {
        status: 503,
        message:
          "Could not connect to PostgreSQL. Verify DATABASE_URL, password, and network access in .env.",
      };
    }
  }

  return {
    status: 500,
    message:
      "Unable to authenticate right now. Ensure DATABASE_URL and migrations are configured.",
  };
}

export async function POST(request: NextRequest) {
  try {
    const dbUrl = process.env.DATABASE_URL?.trim() || "";
    if (!dbUrl || dbUrl.includes("[PROJECT_REF]") || dbUrl.includes("[PASSWORD]")) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL is not configured yet. Update .env with your Supabase PostgreSQL URLs, then run `npm run db:push` and `npm run db:seed`.",
        },
        { status: 503 }
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid login details.",
        },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    const user = await prisma.adminUser.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passwordHash: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await prisma.adminUser.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await setSessionCookie({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("[auth/login] Error:", error);
    const diag = diagnoseAuthEnvError(error);
    return NextResponse.json({ error: diag.message }, { status: diag.status });
  }
}
