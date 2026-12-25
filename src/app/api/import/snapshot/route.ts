import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MAX_SLOTS } from "@/lib/slot-validation";
import { parseOsmSnapshot } from "@/lib/snapshot-importer";

interface ImportOptions {
  importSlot?: boolean;
  importQueue?: boolean;
  importTrainings?: boolean;
  importTransfers?: boolean;
  importNextMatch?: boolean;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawSnapshot =
      body.snapshot !== undefined ? body.snapshot : body;

    const parsed = parseOsmSnapshot(rawSnapshot);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const snap = parsed.data;
    const rawOptions =
      typeof body.options === "object" && body.options !== null
        ? (body.options as ImportOptions)
        : {};

    const opts: Required<ImportOptions> = {
      importSlot: rawOptions.importSlot !== false,
      importQueue: rawOptions.importQueue !== false,
      importTrainings: rawOptions.importTrainings !== false,
      importTransfers: rawOptions.importTransfers !== false,
      importNextMatch: rawOptions.importNextMatch !== false,
    };

    const requestedSlotId =
      typeof body.slotId === "string" && body.slotId.trim().length > 0
        ? body.slotId.trim()
        : null;
    const requestedSlotNumber =
      typeof body.slotNumber === "number" &&
      Number.isInteger(body.slotNumber) &&
      body.slotNumber >= 1 &&
      body.slotNumber <= MAX_SLOTS
        ? body.slotNumber
        : null;

    const existingSlots = await prisma.slot.findMany({
      orderBy: { slotNumber: "asc" },
    });

    let targetSlot =
      (requestedSlotId
        ? existingSlots.find((s) => s.id === requestedSlotId)
        : null) ??
      (requestedSlotNumber
        ? existingSlots.find((s) => s.slotNumber === requestedSlotNumber)
        : null) ??
      existingSlots.find(
        (s) => s.clubName.trim().toLowerCase() === snap.club.clubName.toLowerCase()
      ) ??
      null;

    if (!targetSlot && existingSlots.length >= MAX_SLOTS) {
      return NextResponse.json(
        {
          error:
            "Todos os 4 slots já estão ocupados. Seleciona um slot existente para atualizar com o snapshot.",
        },
        { status: 400 }
      );
    }

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create or update Slot
      let slot = targetSlot;
      if (slot) {
        await tx.slot.updateMany({
          where: { id: { not: slot.id } },
          data: { isActive: false },
        });
        slot = await tx.slot.update({
          where: { id: slot.id },
          data: opts.importSlot
            ? {
                clubName: snap.club.clubName,
                league: snap.club.league,
                objective: snap.club.objective,
                squadValue: snap.club.squadValue,
                simulationTime: snap.club.simulationTime,
                clubFunds: snap.club.clubFunds,
                overallRating: snap.club.overallRating,
                attRating: snap.club.attRating,
                midRating: snap.club.midRating,
                defRating: snap.club.defRating,
                gkRating: snap.club.gkRating,
                pitchLevel: snap.club.pitchLevel,
                trainingGroundLevel: snap.club.trainingGroundLevel,
                isActive: true,
              }
            : { isActive: true },
        });
      } else {
        const usedNumbers = new Set(existingSlots.map((s) => s.slotNumber));
        let nextSlotNum = requestedSlotNumber ?? 1;
        if (usedNumbers.has(nextSlotNum)) {
          for (let i = 1; i <= MAX_SLOTS; i += 1) {
            if (!usedNumbers.has(i)) {
              nextSlotNum = i;
              break;
            }
          }
        }

        await tx.slot.updateMany({ data: { isActive: false } });
        slot = await tx.slot.create({
          data: {
            slotNumber: nextSlotNum,
            clubName: snap.club.clubName,
            league: snap.club.league,
            objective: snap.club.objective,
            squadValue: snap.club.squadValue,
            simulationTime: snap.club.simulationTime,
            clubFunds: snap.club.clubFunds,
            overallRating: snap.club.overallRating,
            attRating: snap.club.attRating,
            midRating: snap.club.midRating,
            defRating: snap.club.defRating,
            gkRating: snap.club.gkRating,
            pitchLevel: snap.club.pitchLevel,
            trainingGroundLevel: snap.club.trainingGroundLevel,
            isActive: true,
          },
        });
      }

      // 2. Replace rotation queue (idempotent)
      let queueCount = 0;
      if (opts.importQueue && snap.queue.length > 0) {
        await tx.trainingQueuePlayer.deleteMany({
          where: { slotId: slot.id },
        });
        await tx.trainingQueuePlayer.createMany({
          data: snap.queue.map((q) => ({
            slotId: slot.id,
            sector: q.sector,
            playerName: q.playerName,
            playerAge: q.playerAge,
            overall: q.overall,
            isStarter: q.isStarter,
            priority: q.priority,
          })),
        });
        queueCount = snap.queue.length;
      }

      // 3. Synchronize active trainings (including UNIVERSAL + progressPct)
      let trainingsCount = 0;
      if (opts.importTrainings && snap.activeTrainings.length > 0) {
        const importedSectors = snap.activeTrainings.map((t) => t.sector);
        await tx.trainingSession.updateMany({
          where: {
            slotId: slot.id,
            sector: { in: importedSectors },
            status: "ACTIVE",
          },
          data: { status: "COMPLETED" },
        });

        for (const item of snap.activeTrainings) {
          const endsAt = new Date(
            now.getTime() + item.remainingMinutes * 60_000
          );
          const startedAt = new Date(
            endsAt.getTime() - item.durationMinutes * 60_000
          );
          await tx.trainingSession.create({
            data: {
              slotId: slot.id,
              sector: item.sector,
              playerName: item.playerName,
              playerAge: item.playerAge,
              overall: item.overall,
              isStarter: item.isStarter,
              progressPct: item.progressPct,
              durationMinutes: item.durationMinutes,
              startedAt,
              endsAt,
              status: "ACTIVE",
              notifiedLead: false,
              notifiedDone: false,
            },
          });
          trainingsCount += 1;
        }
      }

      // 4. Replace active LISTED transfers (preserving SOLD history!)
      let transfersCount = 0;
      if (opts.importTransfers && snap.transfers.length > 0) {
        await tx.transferTrade.deleteMany({
          where: { slotId: slot.id, status: "LISTED" },
        });
        await tx.transferTrade.createMany({
          data: snap.transfers.map((tr) => ({
            slotId: slot.id,
            playerName: tr.playerName,
            position: tr.position,
            age: tr.age,
            overall: tr.overall,
            baseValue: tr.baseValue,
            buyPrice: tr.buyPrice,
            listPrice: tr.listPrice,
            status: "LISTED",
            listedAt: now,
            notes: tr.notes,
          })),
        });
        transfersCount = snap.transfers.length;
      }

      // 5. Upsert PENDING next match (idempotent against same opponent)
      let nextMatchScheduled = false;
      let nextMatchOpponent: string | null = null;
      if (opts.importNextMatch && snap.nextMatch) {
        const nm = snap.nextMatch;
        const existingPending = await tx.matchLog.findFirst({
          where: {
            slotId: slot.id,
            status: "PENDING",
            opponentName: nm.opponentName,
          },
        });

        const matchPayload = {
          clubNameSnapshot: slot.clubName,
          opponentName: nm.opponentName,
          opponentFormation: nm.opponentFormation,
          opponentStyle: nm.opponentStyle,
          isHome: nm.isHome,
          stadiumLevel: nm.stadiumLevel,
          strengthDiff: nm.strengthDiff,
          refereeColor: nm.refereeColor,
          opponentCamp: nm.opponentCamp,
          isHumanOpponent: nm.isHumanOpponent,
          usedFormation: nm.usedFormation,
          usedStyle: nm.usedStyle,
          usedMarking: nm.usedMarking,
          usedOffside: nm.usedOffside,
          usedAggression: nm.usedAggression,
          sliderPressing: nm.sliderPressing,
          sliderStyle: nm.sliderStyle,
          sliderTempo: nm.sliderTempo,
          usedCamp: false,
          sourcePreset: "principal",
          status: "PENDING",
          notes: nm.notes,
        };

        if (existingPending) {
          await tx.matchLog.update({
            where: { id: existingPending.id },
            data: matchPayload,
          });
        } else {
          await tx.matchLog.create({
            data: {
              slotId: slot.id,
              matchDate: now,
              ...matchPayload,
            },
          });
        }
        nextMatchScheduled = true;
        nextMatchOpponent = nm.opponentName;
      }

      return {
        slot,
        summary: {
          slotNumber: slot.slotNumber,
          clubName: slot.clubName,
          queueCount,
          trainingsCount,
          transfersCount,
          nextMatchScheduled,
          nextMatchOpponent,
        },
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("POST /api/import/snapshot error:", error);
    return NextResponse.json(
      { error: "Erro ao importar o snapshot JSON." },
      { status: 500 }
    );
  }
}
