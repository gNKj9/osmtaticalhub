import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseMetaPackJson } from "@/lib/meta-pack-schema";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawPack = body.pack !== undefined ? body.pack : body;

    const parsed = parseMetaPackJson(rawPack);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const pack = parsed.data;

    const overrides = await prisma.$transaction(async (tx) => {
      for (const item of pack.overrides) {
        const effectiveVersion = item.metaVersion || pack.metaVersion;
        await tx.tacticMetaOverride.upsert({
          where: {
            rivalFormation_strengthTier: {
              rivalFormation: item.rivalFormation,
              strengthTier: item.strengthTier,
            },
          },
          update: {
            formation: item.formation,
            playStyle: item.playStyle,
            attackLine: item.attackLine,
            midfieldLine: item.midfieldLine,
            defenseLine: item.defenseLine,
            marking: item.marking,
            offsideTrap: item.offsideTrap,
            sliderPressing: item.sliderPressing,
            sliderStyle: item.sliderStyle,
            sliderTempo: item.sliderTempo,
            notes: item.notes ?? null,
            metaVersion: effectiveVersion,
          },
          create: {
            rivalFormation: item.rivalFormation,
            strengthTier: item.strengthTier,
            formation: item.formation,
            playStyle: item.playStyle,
            attackLine: item.attackLine,
            midfieldLine: item.midfieldLine,
            defenseLine: item.defenseLine,
            marking: item.marking,
            offsideTrap: item.offsideTrap,
            sliderPressing: item.sliderPressing,
            sliderStyle: item.sliderStyle,
            sliderTempo: item.sliderTempo,
            notes: item.notes ?? null,
            metaVersion: effectiveVersion,
          },
        });
      }

      return tx.tacticMetaOverride.findMany({
        orderBy: [{ updatedAt: "desc" }, { rivalFormation: "asc" }],
      });
    });

    return NextResponse.json(
      {
        importedCount: pack.overrides.length,
        metaVersion: pack.metaVersion,
        overrides,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/tactics/overrides/import error:", error);
    return NextResponse.json(
      { error: "Erro ao importar o Pacote de Meta." },
      { status: 500 }
    );
  }
}
