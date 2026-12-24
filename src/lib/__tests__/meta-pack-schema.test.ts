import { describe, expect, it } from "vitest";
import {
  buildMetaPackExport,
  parseMetaPackJson,
  type TacticMetaOverrideDTO,
} from "@/lib/meta-pack-schema";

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
});
