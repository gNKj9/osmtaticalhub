import { describe, expect, it } from "vitest";
import {
  buildMetaPackExport,
  parseMetaPackJson,
  type TacticMetaOverrideDTO,
} from "@/lib/meta-pack-schema";
import { PACK_COMPETITIVO_NOGUEIRA } from "@/lib/packs/competitivo-nogueira";
import {
  applyMetaOverridesToMatrix,
  calculateCounterTactic,
  DEFAULT_TACTICS_MATRIX,
  evaluateTacticCoherence,
} from "@/lib/tactics-engine";

describe("OSM Meta Pack JSON Schema (Zod Validation)", () => {
  it("1. Validates a well-formed Meta Pack JSON cleanly", () => {
    const raw = {
      schemaVersion: "osm-meta-pack/v1",
      metaVersion: "2026.2-serie-a",
      overrides: [
        {
          rivalFormation: "4-3-3A",
          strengthTier: "underdog",
          formation: "4-5-1",
          playStyle: "Remate de Longe",
          attackLine: "Apoiar Meio-Campo",
          midfieldLine: "Proteger a Defesa",
          defenseLine: "Defender Profundo",
          marking: "Zona",
          offsideTrap: false,
          sliderPressing: 36,
          sliderStyle: 21,
          sliderTempo: 49,
          notes: "Calibrado vs Bologna",
        },
      ],
    };

    const parsed = parseMetaPackJson(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.metaVersion).toBe("2026.2-serie-a");
    expect(parsed.data.overrides).toHaveLength(1);
    expect(parsed.data.overrides[0]?.formation).toBe("4-5-1");
  });

  it("2. Rejects invalid schemaVersion, unsupported formations, out-of-range sliders, and empty overrides", () => {
    expect(
      parseMetaPackJson({ schemaVersion: "wrong", metaVersion: "1", overrides: [] })
        .ok
    ).toBe(false);

    expect(
      parseMetaPackJson({
        schemaVersion: "osm-meta-pack/v1",
        metaVersion: "1",
        overrides: [],
      }).ok
    ).toBe(false);

    expect(
      parseMetaPackJson({
        schemaVersion: "osm-meta-pack/v1",
        metaVersion: "1",
        overrides: [
          {
            rivalFormation: "9-9-9",
            strengthTier: "all",
            formation: "4-5-1",
            playStyle: "Remate de Longe",
            attackLine: "Apoiar Meio-Campo",
            midfieldLine: "Proteger a Defesa",
            defenseLine: "Defender Profundo",
            marking: "Zona",
            offsideTrap: false,
            sliderPressing: 50,
            sliderStyle: 50,
            sliderTempo: 50,
          },
        ],
      }).ok
    ).toBe(false);

    expect(
      parseMetaPackJson({
        schemaVersion: "osm-meta-pack/v1",
        metaVersion: "1",
        overrides: [
          {
            rivalFormation: "4-3-3A",
            strengthTier: "all",
            formation: "4-5-1",
            playStyle: "Remate de Longe",
            attackLine: "Apoiar Meio-Campo",
            midfieldLine: "Proteger a Defesa",
            defenseLine: "Defender Profundo",
            marking: "Zona",
            offsideTrap: false,
            sliderPressing: 120,
            sliderStyle: 50,
            sliderTempo: 50,
          },
        ],
      }).ok
    ).toBe(false);
  });

  it("3. Round-trips buildMetaPackExport cleanly through parseMetaPackJson", () => {
    const existing: TacticMetaOverrideDTO[] = [
      {
        id: "ov-1",
        rivalFormation: "4-4-2B",
        strengthTier: "favorable",
        formation: "4-3-3A",
        playStyle: "Pelas Alas",
        attackLine: "Apenas Ataque",
        midfieldLine: "Manter Posição",
        defenseLine: "Defender Profundo",
        marking: "Zona",
        offsideTrap: false,
        sliderPressing: 68,
        sliderStyle: 65,
        sliderTempo: 68,
        notes: "Pressão pelas alas",
        metaVersion: "2026.2",
        createdAt: "2026-12-24T00:00:00Z",
        updatedAt: "2026-12-24T00:00:00Z",
      },
    ];

    const exported = buildMetaPackExport(existing, "2026.2-export");
    const reparsed = parseMetaPackJson(exported);
    expect(reparsed.ok).toBe(true);
    if (reparsed.ok) {
      expect(reparsed.data.overrides[0]?.rivalFormation).toBe("4-4-2B");
    }
  });

  it("4. Validates Pack Competitivo Nogueira (2025/26) against Zod schema with unique keys and 100/100 Coherence on EVERY entry", () => {
    const parsed = parseMetaPackJson(PACK_COMPETITIVO_NOGUEIRA);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const seenKeys = new Set<string>();
    for (const ov of parsed.data.overrides) {
      const key = `${ov.rivalFormation}:${ov.strengthTier}`;
      expect(seenKeys.has(key)).toBe(false);
      seenKeys.add(key);

      // Every entry must score 100/100 ÓTIMO in evaluateTacticCoherence
      const coherence = evaluateTacticCoherence({
        formation: ov.formation,
        playStyle: ov.playStyle,
        marking: ov.marking,
        offsideTrap: ov.offsideTrap,
        sliders: {
          pressing: ov.sliderPressing,
          style: ov.sliderStyle,
          tempo: ov.sliderTempo,
        },
        aggression: "Normal",
        lineInstructions: {
          attack: ov.attackLine,
          midfield: ov.midfieldLine,
          defense: ov.defenseLine,
        },
        refereeSeverity: "Amarelo",
        squadStrength:
          ov.strengthTier === "underdog" ? "Inferior" : "Superior",
      });

      expect(coherence.score).toBe(100);
      expect(coherence.grade).toBe("OTIMO");
      expect(coherence.issues).toHaveLength(0);
    }

    // Also verify applying the pack to the matrix produces 100/100 recommendations
    const merged = applyMetaOverridesToMatrix(
      DEFAULT_TACTICS_MATRIX,
      parsed.data.overrides
    );
    const vs451Away = calculateCounterTactic(
      {
        opponentFormation: "4-5-1",
        opponentStyle: "Remate de Longe",
        venue: "Fora",
        opponentStadiumLevel: 1,
        squadStrength: "Equilibrado",
        refereeSeverity: "Amarelo",
        opponentTrainingCamp: false,
      },
      merged
    );
    expect(vs451Away.primary.formation).toBe("5-2-3A");
    expect(vs451Away.primary.playStyle).toBe("Contra-ataque");
    expect(vs451Away.primary.offsideTrap).toBe(false);

    const vs631A = calculateCounterTactic(
      {
        opponentFormation: "6-3-1A",
        opponentStyle: "Remate de Longe",
        venue: "Casa",
        opponentStadiumLevel: 0,
        squadStrength: "Superior",
        refereeSeverity: "Azul",
        opponentTrainingCamp: false,
      },
      merged
    );
    expect(vs631A.primary.formation).toBe("3-4-3B");
    expect(vs631A.primary.playStyle).toBe("Pelas Alas");
    expect(vs631A.primary.sliders).toEqual({ pressing: 51, style: 71, tempo: 51 });
  });
});
