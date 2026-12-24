import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { metaOverrideInputSchema } from "@/lib/meta-pack-schema";

export async function GET() {
  try {
    const overrides = await prisma.tacticMetaOverride.findMany({
      orderBy: [{ updatedAt: "desc" }, { rivalFormation: "asc" }],
    });
    return NextResponse.json({ overrides });
  } catch (error) {
    console.error("GET /api/tactics/overrides error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar os overrides de meta." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const raw = (await request.json()) as unknown;
    const parsed = metaOverrideInputSchema.safeParse(raw);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first?.path.length ? `${first.path.join(".")}: ` : "";
      return NextResponse.json(
        { error: `Override inválido — ${path}${first?.message ?? "verifica os campos."}` },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const override = await prisma.tacticMetaOverride.upsert({
      where: {
        rivalFormation_strengthTier: {
          rivalFormation: d.rivalFormation,
          strengthTier: d.strengthTier,
        },
      },
      update: {
        formation: d.formation,
        playStyle: d.playStyle,
        attackLine: d.attackLine,
        midfieldLine: d.midfieldLine,
        defenseLine: d.defenseLine,
        marking: d.marking,
        offsideTrap: d.offsideTrap,
        sliderPressing: d.sliderPressing,
        sliderStyle: d.sliderStyle,
        sliderTempo: d.sliderTempo,
        notes: d.notes ?? null,
        metaVersion: d.metaVersion,
      },
      create: {
        rivalFormation: d.rivalFormation,
        strengthTier: d.strengthTier,
        formation: d.formation,
        playStyle: d.playStyle,
        attackLine: d.attackLine,
        midfieldLine: d.midfieldLine,
        defenseLine: d.defenseLine,
        marking: d.marking,
        offsideTrap: d.offsideTrap,
        sliderPressing: d.sliderPressing,
        sliderStyle: d.sliderStyle,
        sliderTempo: d.sliderTempo,
        notes: d.notes ?? null,
        metaVersion: d.metaVersion,
      },
    });

    return NextResponse.json({ override }, { status: 201 });
  } catch (error) {
    console.error("POST /api/tactics/overrides error:", error);
    return NextResponse.json(
      { error: "Erro ao guardar override de meta." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const deleted = await prisma.tacticMetaOverride.deleteMany({});
    return NextResponse.json({ deletedCount: deleted.count }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/tactics/overrides error:", error);
    return NextResponse.json(
      { error: "Erro ao limpar os overrides de meta." },
      { status: 500 }
    );
  }
}
