import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  isAuthEnabled,
  SESSION_TTL_SECONDS,
  signSessionToken,
  timingSafeEqualStrings,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const configuredPin = process.env.APP_ACCESS_PIN;
    const authSecret = process.env.AUTH_SECRET;

    if (!isAuthEnabled(configuredPin)) {
      return NextResponse.json({
        ok: true,
        authEnabled: false,
      });
    }

    if (!authSecret || authSecret.trim().length < 16) {
      return NextResponse.json(
        {
          error:
            "Configuração incompleta: define AUTH_SECRET (mín. 16 caracteres) nas variáveis de ambiente.",
        },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const submittedPin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!submittedPin) {
      return NextResponse.json(
        { error: "Introduz o teu PIN de acesso." },
        { status: 400 }
      );
    }

    const pinMatches = await timingSafeEqualStrings(
      submittedPin,
      configuredPin!.trim()
    );

    if (!pinMatches) {
      return NextResponse.json(
        { error: "PIN incorreto. Tenta novamente." },
        { status: 401 }
      );
    }

    const token = await signSessionToken(authSecret);
    const response = NextResponse.json({ ok: true, authEnabled: true });

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: SESSION_TTL_SECONDS,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Erro ao validar autenticação." },
      { status: 500 }
    );
  }
}
