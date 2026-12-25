import { describe, expect, it } from "vitest";
import {
  analyzeSectorMatchup,
  applyMetaOverridesToMatrix,
  calculateCounterTactic,
  CONDITIONAL_MAN_MARKING_NOTE,
  DEFAULT_TACTICS_MATRIX,
  estimateSquadStrength,
  evaluateTacticCoherence,
  FORWARD_DEFENSE_THRESHOLD_NOTE,
  getSliderDescriptor,
} from "@/lib/tactics-engine";
import {
  OPPONENT_FORMATIONS,
  type RefereeSeverity,
  type TacticalInput,
  type TacticsMatrixConfig,
} from "@/lib/tactics-types";

describe("OSM Dynamic Counter-Tactics Engine", () => {
  it("1. Away vs superior 4-3-3A opponent with Red referee, Stadium Lv 3 and active Training Camp", () => {
    const result = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Fora",
      opponentStadiumLevel: 3,
      squadStrength: "Inferior",
      refereeSeverity: "Vermelho",
      opponentTrainingCamp: true,
    });

    expect(result.profileUsed).toBe("underdog");
    expect(result.primary.formation).toBe("4-5-1");
    expect(result.primary.playStyle).toBe("Remate de Longe");
    expect(result.primary.aggression).toBe("Cuidadoso");
    expect(result.primary.offsideTrap).toBe(false);
    expect(result.primary.lineInstructions.midfield).toBe("Proteger a Defesa");
    expect(result.primary.sliders.pressing).toBeLessThan(35);
    expect(result.primary.sliders.style).toBeLessThan(25);
    expect(result.alerts.some((a) => a.includes("Estágio"))).toBe(true);
    expect(result.alerts.some((a) => a.includes("Estádio adversário Nível 3"))).toBe(true);
    expect(result.alerts.some((a) => a.includes("Árbitro Vermelho"))).toBe(true);
  });

  it("2. Home vs much weaker 4-3-3A with Green referee selects attacking 4-3-3B and Bruto aggression", () => {
    const result = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Jogo de Passes",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Muito Superior",
      refereeSeverity: "Verde",
      opponentTrainingCamp: false,
    });

    expect(result.profileUsed).toBe("favorable");
    expect(result.primary.formation).toBe("4-3-3B");
    expect(result.primary.playStyle).toBe("Pelas Alas");
    expect(result.primary.aggression).toBe("Bruto");
    expect(result.primary.sliders.pressing).toBeGreaterThanOrEqual(80);
    expect(result.primary.sliders.style).toBeGreaterThanOrEqual(80);
    expect(result.appliedModifiers.opponentStadium).toEqual({
      pressing: 0,
      style: 0,
      tempo: 0,
    });
  });

  it("3. Opponent stadium level only penalizes away matches and scales from 0 to 3", () => {
    const baseAway: TacticalInput = {
      opponentFormation: "4-4-2B",
      opponentStyle: "Jogo de Passes",
      venue: "Fora",
      opponentStadiumLevel: 0,
      squadStrength: "Superior",
      refereeSeverity: "Azul",
      opponentTrainingCamp: false,
    };

    const awayLv0 = calculateCounterTactic({ ...baseAway, opponentStadiumLevel: 0 });
    const awayLv3 = calculateCounterTactic({ ...baseAway, opponentStadiumLevel: 3 });

    expect(awayLv3.primary.sliders.pressing).toBeLessThan(
      awayLv0.primary.sliders.pressing
    );
    expect(awayLv3.primary.sliders.style).toBeLessThan(
      awayLv0.primary.sliders.style
    );
    expect(awayLv3.primary.sliders.tempo).toBeLessThan(
      awayLv0.primary.sliders.tempo
    );

    const homeLv0 = calculateCounterTactic({
      ...baseAway,
      venue: "Casa",
      opponentStadiumLevel: 0,
    });
    const homeLv3 = calculateCounterTactic({
      ...baseAway,
      venue: "Casa",
      opponentStadiumLevel: 3,
    });
    expect(homeLv0.primary.sliders).toEqual(homeLv3.primary.sliders);
  });

  it("4. Training Camp active reduces sliders, disables offside trap, and triggers alert", () => {
    const withoutCamp = calculateCounterTactic({
      opponentFormation: "5-3-1-1",
      opponentStyle: "Remate de Longe",
      venue: "Casa",
      opponentStadiumLevel: 1,
      squadStrength: "Superior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
    });

    const withCamp = calculateCounterTactic({
      opponentFormation: "5-3-1-1",
      opponentStyle: "Remate de Longe",
      venue: "Casa",
      opponentStadiumLevel: 1,
      squadStrength: "Superior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: true,
    });

    expect(withCamp.primary.sliders.pressing).toBeLessThan(
      withoutCamp.primary.sliders.pressing
    );
    expect(withCamp.primary.sliders.style).toBeLessThan(
      withoutCamp.primary.sliders.style
    );
    expect(withCamp.primary.offsideTrap).toBe(false);
    expect(withCamp.alerts.some((a) => a.includes("Estágio"))).toBe(true);
    expect(withoutCamp.alerts.some((a) => a.includes("Estágio"))).toBe(false);
  });

  it("5. Maps all 5 referee severity colors to expected OSM aggression levels", () => {
    const expected: Record<RefereeSeverity, string> = {
      Verde: "Bruto",
      Azul: "Agressivo",
      Amarelo: "Agressivo",
      Laranja: "Normal",
      Vermelho: "Cuidadoso",
    };

    for (const [severity, aggression] of Object.entries(expected)) {
      const result = calculateCounterTactic({
        opponentFormation: "4-4-2A",
        opponentStyle: "Pelas Alas",
        venue: "Casa",
        opponentStadiumLevel: 0,
        squadStrength: "Equilibrado",
        refereeSeverity: severity as RefereeSeverity,
        opponentTrainingCamp: false,
      });

      expect(result.primary.aggression).toBe(aggression);
    }
  });

  it("6. Supports all 13 opponent formations with valid outputs and rationales", () => {
    for (const formation of OPPONENT_FORMATIONS) {
      const result = calculateCounterTactic({
        opponentFormation: formation,
        opponentStyle: "Jogo de Passes",
        venue: "Casa",
        opponentStadiumLevel: 1,
        squadStrength: "Equilibrado",
        refereeSeverity: "Azul",
        opponentTrainingCamp: false,
      });

      expect(OPPONENT_FORMATIONS).toContain(result.primary.formation);
      expect(result.primary.rationale.length).toBeGreaterThan(20);
      expect(result.conservative.rationale.length).toBeGreaterThan(20);
      expect(result.offensive.rationale.length).toBeGreaterThan(20);
    }
  });

  it("7. Strictly clamps all sliders within [0, 100] under extreme positive and negative inputs", () => {
    const extremeLow = calculateCounterTactic({
      opponentFormation: "4-3-3B",
      opponentStyle: "Contra-ataque",
      venue: "Fora",
      opponentStadiumLevel: 3,
      squadStrength: "Muito Inferior",
      refereeSeverity: "Vermelho",
      opponentTrainingCamp: true,
    });

    const extremeHigh = calculateCounterTactic({
      opponentFormation: "6-3-1",
      opponentStyle: "Remate de Longe",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Muito Superior",
      refereeSeverity: "Verde",
      opponentTrainingCamp: false,
    });

    for (const setup of [
      extremeLow.primary,
      extremeLow.conservative,
      extremeLow.offensive,
      extremeHigh.primary,
      extremeHigh.conservative,
      extremeHigh.offensive,
    ]) {
      expect(setup.sliders.pressing).toBeGreaterThanOrEqual(0);
      expect(setup.sliders.pressing).toBeLessThanOrEqual(100);
      expect(setup.sliders.style).toBeGreaterThanOrEqual(0);
      expect(setup.sliders.style).toBeLessThanOrEqual(100);
      expect(setup.sliders.tempo).toBeGreaterThanOrEqual(0);
      expect(setup.sliders.tempo).toBeLessThanOrEqual(100);
    }
  });

  it("8. Conservative alternative is never more aggressive in sliders than Primary, and Offensive is never less", () => {
    const scenarios: TacticalInput[] = [
      {
        opponentFormation: "4-5-1",
        opponentStyle: "Remate de Longe",
        venue: "Casa",
        opponentStadiumLevel: 2,
        squadStrength: "Superior",
        refereeSeverity: "Amarelo",
        opponentTrainingCamp: false,
      },
      {
        opponentFormation: "3-4-3A",
        opponentStyle: "Pelas Alas",
        venue: "Fora",
        opponentStadiumLevel: 2,
        squadStrength: "Inferior",
        refereeSeverity: "Laranja",
        opponentTrainingCamp: false,
      },
      {
        opponentFormation: "5-2-3A",
        opponentStyle: "Contra-ataque",
        venue: "Fora",
        opponentStadiumLevel: 1,
        squadStrength: "Equilibrado",
        refereeSeverity: "Azul",
        opponentTrainingCamp: true,
      },
    ];

    for (const scenario of scenarios) {
      const result = calculateCounterTactic(scenario);

      expect(result.conservative.sliders.pressing).toBeLessThanOrEqual(
        result.primary.sliders.pressing
      );
      expect(result.conservative.sliders.style).toBeLessThanOrEqual(
        result.primary.sliders.style
      );
      expect(result.offensive.sliders.pressing).toBeGreaterThanOrEqual(
        result.primary.sliders.pressing
      );
      expect(result.offensive.sliders.style).toBeGreaterThanOrEqual(
        result.primary.sliders.style
      );
    }
  });

  it("9. Contra-ataque and Bola Longa force offside trap OFF and Zona marking", () => {
    const vsCounter = calculateCounterTactic({
      opponentFormation: "5-3-1-1",
      opponentStyle: "Contra-ataque",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Muito Superior",
      refereeSeverity: "Verde",
      opponentTrainingCamp: false,
    });

    const vsLongBall = calculateCounterTactic({
      opponentFormation: "4-4-2A",
      opponentStyle: "Bola Longa",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Superior",
      refereeSeverity: "Azul",
      opponentTrainingCamp: false,
    });

    expect(vsCounter.primary.offsideTrap).toBe(false);
    expect(vsCounter.offensive.offsideTrap).toBe(false);
    expect(vsCounter.primary.marking).toBe("Zona");

    expect(vsLongBall.primary.offsideTrap).toBe(false);
    expect(vsLongBall.offensive.offsideTrap).toBe(false);
    expect(vsLongBall.primary.marking).toBe("Zona");
  });

  it("10. Ultra-defensive 6-3-1 opponent triggers 3-4-3B attacking overload when superior at home", () => {
    const result = calculateCounterTactic({
      opponentFormation: "6-3-1",
      opponentStyle: "Contra-ataque",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Muito Superior",
      refereeSeverity: "Verde",
      opponentTrainingCamp: false,
    });

    expect(result.profileUsed).toBe("favorable");
    expect(result.primary.formation).toBe("3-4-3B");
    expect(result.primary.playStyle).toBe("Pelas Alas");
    expect(result.primary.lineInstructions.midfield).toBe("Avançar");
  });

  it("11. Equilibrado away at Stadium Lv 2 switches to underdog profile for safety", () => {
    const result = calculateCounterTactic({
      opponentFormation: "4-2-3-1",
      opponentStyle: "Remate de Longe",
      venue: "Fora",
      opponentStadiumLevel: 2,
      squadStrength: "Equilibrado",
      refereeSeverity: "Laranja",
      opponentTrainingCamp: false,
    });

    expect(result.profileUsed).toBe("underdog");
    expect(result.primary.formation).toBe("5-3-1-1");
    expect(result.primary.aggression).toBe("Normal");
  });

  it("12. Supports custom JSON matrix calibration override without code changes", () => {
    const customConfig: TacticsMatrixConfig = structuredClone(
      DEFAULT_TACTICS_MATRIX
    );
    customConfig.refereeAggression.Amarelo.primary = "Normal";
    customConfig.formations["4-3-3A"].favorable.formation = "4-4-2B";
    customConfig.formations["4-3-3A"].favorable.playStyle = "Jogo de Passes";

    const result = calculateCounterTactic(
      {
        opponentFormation: "4-3-3A",
        opponentStyle: "Pelas Alas",
        venue: "Casa",
        opponentStadiumLevel: 0,
        squadStrength: "Superior",
        refereeSeverity: "Amarelo",
        opponentTrainingCamp: false,
      },
      customConfig
    );

    expect(result.primary.formation).toBe("4-4-2B");
    expect(result.primary.playStyle).toBe("Jogo de Passes");
    expect(result.primary.aggression).toBe("Normal");
  });

  it("13. Returns accurate human-readable OSM slider labels across full 0-100 range", () => {
    expect(getSliderDescriptor("pressing", 10)).toBe("Recuado");
    expect(getSliderDescriptor("pressing", 50)).toBe("Equilibrado");
    expect(getSliderDescriptor("pressing", 88)).toBe("Pressão Total");
    expect(getSliderDescriptor("style", 15)).toBe("Autocarro");
    expect(getSliderDescriptor("style", 70)).toBe("Ofensivo");
    expect(getSliderDescriptor("tempo", 75)).toBe("Passe Rápido");
    expect(getSliderDescriptor("tempo", 90)).toBe("Um Toque");
  });

  it("14. Estimates Squad Strength automatically from ratings (primary) or squad value (fallback)", () => {
    // Cagliari (79 / 124M) vs Bologna (87 / 201M) -> Inferior
    const cagliariVsBologna = estimateSquadStrength({
      ownRating: 79,
      opponentRating: 87,
      ownValue: 124,
      opponentValue: 201,
    });
    expect(cagliariVsBologna?.strength).toBe("Inferior");
    expect(cagliariVsBologna?.basis).toContain("79 vs 87");

    expect(
      estimateSquadStrength({ ownRating: 92, opponentRating: 80 })?.strength
    ).toBe("Muito Superior");
    expect(
      estimateSquadStrength({ ownRating: 84, opponentRating: 79 })?.strength
    ).toBe("Superior");
    expect(
      estimateSquadStrength({ ownRating: 81, opponentRating: 80 })?.strength
    ).toBe("Equilibrado");
    expect(
      estimateSquadStrength({ ownRating: 72, opponentRating: 85 })?.strength
    ).toBe("Muito Inferior");

    // Value-only fallback
    expect(
      estimateSquadStrength({ ownValue: 124, opponentValue: 201 })?.strength
    ).toBe("Inferior");
    expect(
      estimateSquadStrength({ ownValue: 350, opponentValue: 150 })?.strength
    ).toBe("Muito Superior");
    expect(estimateSquadStrength({})).toBeNull();
  });

  it("15. Analyzes Sector-by-Sector matchups and emits tactical alerts for Cagliari vs Bologna", () => {
    const analysis = analyzeSectorMatchup(
      { gk: 80, def: 80, mid: 76, att: 80 },
      { gk: 80, def: 90, mid: 79, att: 93 }
    );

    expect(analysis).not.toBeNull();
    expect(analysis?.sectors).toHaveLength(4);
    expect(analysis?.suggestsDisableOffside).toBe(true);
    expect(analysis?.suggestsMidfieldOverload).toBe(true);
    expect(analysis?.suggestsShootOnSight).toBe(true);

    expect(
      analysis?.alerts.some(
        (a) => a.severity === "critical" && a.detail.includes("Fora-de-Jogo")
      )
    ).toBe(true);
    expect(
      analysis?.alerts.some((a) => a.title.includes("4-5-1"))
    ).toBe(true);
    expect(
      analysis?.alerts.some((a) => a.detail.includes("Remate de Longe"))
    ).toBe(true);

    expect(analyzeSectorMatchup({}, {})).toBeNull();
  });

  it("16. Evaluates Tactic Coherence (0-100) across all 5 deterministic rules and grades", () => {
    // Clean coherent setup -> 100 / OTIMO
    const clean = evaluateTacticCoherence({
      formation: "4-5-1",
      playStyle: "Remate de Longe",
      marking: "Zona",
      offsideTrap: false,
      sliders: { pressing: 36, style: 21, tempo: 49 },
      aggression: "Agressivo",
      lineInstructions: {
        attack: "Apoiar Meio-Campo",
        midfield: "Proteger a Defesa",
        defense: "Defender Profundo",
      },
      refereeSeverity: "Amarelo",
      squadStrength: "Inferior",
      ownDefRating: 80,
      opponentAttRating: 93,
    });
    expect(clean.score).toBe(100);
    expect(clean.grade).toBe("OTIMO");
    expect(clean.issues).toHaveLength(0);

    // Homem-a-Homem + FdJ (-35) + 5-back/Counter + FdJ (-30) + Counter sliders out of band (-15) -> 20 / CRITICO
    const critical = evaluateTacticCoherence({
      formation: "5-3-1-1",
      playStyle: "Contra-ataque",
      marking: "Homem",
      offsideTrap: true,
      sliders: { pressing: 40, style: 60, tempo: 50 }, // style > 45 and tempo < 65
      aggression: "Normal",
      lineInstructions: {
        attack: "Apoiar Meio-Campo",
        midfield: "Proteger a Defesa",
        defense: "Defender Profundo",
      },
    });
    expect(critical.score).toBe(20);
    expect(critical.grade).toBe("CRITICO");
    expect(critical.issues.map((i) => i.code)).toEqual([
      "MAN_MARKING_OFFSIDE",
      "LOW_BLOCK_OFFSIDE",
      "STYLE_SLIDER_BAND",
    ]);

    // Pressing > 60 + Agressivo w/ Red ref (-20) + Midfield Avançar w/ opp ATT >= own DEF + 8 (-15) + Jogo de Passes tempo 75 (-15) -> 50 / CRITICO
    const warnings = evaluateTacticCoherence({
      formation: "4-3-3B",
      playStyle: "Jogo de Passes",
      marking: "Zona",
      offsideTrap: false,
      sliders: { pressing: 72, style: 65, tempo: 75 },
      aggression: "Agressivo",
      lineInstructions: {
        attack: "Apenas Ataque",
        midfield: "Avançar",
        defense: "Defender Profundo",
      },
      refereeSeverity: "Vermelho",
      squadStrength: "Equilibrado",
      ownDefRating: 80,
      opponentAttRating: 93,
    });
    expect(warnings.score).toBe(50);
    expect(warnings.grade).toBe("CRITICO");
    expect(warnings.issues.map((i) => i.code)).toEqual([
      "STYLE_SLIDER_BAND",
      "HIGH_PRESS_STRICT_REF",
      "MIDFIELD_PUSH_UNDERDOG",
    ]);

    // Pelas Alas tempo out of [44..74] -> -15 -> 85 / OTIMO
    const wingsBand = evaluateTacticCoherence({
      formation: "4-3-3A",
      playStyle: "Pelas Alas",
      marking: "Zona",
      offsideTrap: false,
      sliders: { pressing: 55, style: 60, tempo: 82 },
      aggression: "Normal",
      lineInstructions: {
        attack: "Apenas Ataque",
        midfield: "Manter Posição",
        defense: "Defender Profundo",
      },
    });
    expect(wingsBand.score).toBe(85);
    expect(wingsBand.grade).toBe("OTIMO");
    expect(wingsBand.issues[0]?.code).toBe("STYLE_SLIDER_BAND");
  });

  it("17. Applies Meta Pack overrides immutably without mutating DEFAULT_TACTICS_MATRIX", () => {
    const merged = applyMetaOverridesToMatrix(DEFAULT_TACTICS_MATRIX, [
      {
        rivalFormation: "4-3-3A",
        strengthTier: "underdog",
        formation: "5-3-1-1",
        playStyle: "Contra-ataque",
        attackLine: "Apoiar Meio-Campo",
        midfieldLine: "Proteger a Defesa",
        defenseLine: "Defender Profundo",
        marking: "Zona",
        offsideTrap: false,
        sliderPressing: 32,
        sliderStyle: 25,
        sliderTempo: 70,
        notes: "Override Meta 2026/27",
        metaVersion: "2026.2",
      },
    ]);

    const res = calculateCounterTactic(
      {
        opponentFormation: "4-3-3A",
        opponentStyle: "Pelas Alas",
        venue: "Fora",
        opponentStadiumLevel: 1,
        squadStrength: "Inferior",
        refereeSeverity: "Amarelo",
        opponentTrainingCamp: false,
      },
      merged
    );

    expect(res.primary.formation).toBe("5-3-1-1");
    expect(res.primary.playStyle).toBe("Contra-ataque");
    expect(res.primary.rationale).toContain("Override Meta 2026/27");
    // Original matrix remains untouched
    expect(DEFAULT_TACTICS_MATRIX.formations["4-3-3A"].underdog.formation).toBe(
      "4-5-1"
    );
  });

  it("18. Clamps Pelas Alas Tempo into [44, 74] for Home + Muito Superior vs 4-2-3-1 (Cagliari vs Frosinone scenario) achieving 100/100 coherence", () => {
    const frosinoneHome = calculateCounterTactic({
      opponentFormation: "4-2-3-1",
      opponentStyle: "Remate de Longe",
      venue: "Casa",
      opponentStadiumLevel: 2,
      squadStrength: "Muito Superior",
      refereeSeverity: "Vermelho",
      opponentTrainingCamp: false,
    });

    expect(frosinoneHome.primary.formation).toBe("4-3-3B");
    expect(frosinoneHome.primary.playStyle).toBe("Pelas Alas");
    expect(frosinoneHome.primary.sliders.tempo).toBeGreaterThanOrEqual(44);
    expect(frosinoneHome.primary.sliders.tempo).toBeLessThanOrEqual(74);
    expect(frosinoneHome.primary.aggression).toBe("Cuidadoso");

    for (const setup of [
      frosinoneHome.primary,
      frosinoneHome.conservative,
      frosinoneHome.offensive,
    ]) {
      const coherence = evaluateTacticCoherence({
        formation: setup.formation,
        playStyle: setup.playStyle,
        marking: setup.marking,
        offsideTrap: setup.offsideTrap,
        sliders: setup.sliders,
        aggression: setup.aggression,
        lineInstructions: setup.lineInstructions,
        refereeSeverity: "Vermelho",
        squadStrength: "Muito Superior",
      });
      expect(coherence.score).toBe(100);
      expect(coherence.grade).toBe("OTIMO");
      expect(coherence.issues).toHaveLength(0);
    }
  });

  it("19. Guarantees 100/100 coherence across all 13 formations, all 5 squad strengths, venues and referee severities in automatic presets", () => {
    const strengths = [
      "Muito Superior",
      "Superior",
      "Equilibrado",
      "Inferior",
      "Muito Inferior",
    ] as const;
    const styles = [
      "Jogo de Passes",
      "Pelas Alas",
      "Contra-ataque",
      "Remate de Longe",
      "Bola Longa",
    ] as const;
    const venues = ["Casa", "Fora"] as const;
    const refs: RefereeSeverity[] = [
      "Verde",
      "Azul",
      "Amarelo",
      "Laranja",
      "Vermelho",
    ];

    for (const opponentFormation of OPPONENT_FORMATIONS) {
      for (const squadStrength of strengths) {
        for (const venue of venues) {
          const opponentStyle =
            styles[(OPPONENT_FORMATIONS.indexOf(opponentFormation) + strengths.indexOf(squadStrength)) % styles.length]!;
          const refereeSeverity =
            refs[(OPPONENT_FORMATIONS.indexOf(opponentFormation) + venues.indexOf(venue)) % refs.length]!;

          const rec = calculateCounterTactic({
            opponentFormation,
            opponentStyle,
            venue,
            opponentStadiumLevel: venue === "Fora" ? 2 : 0,
            squadStrength,
            refereeSeverity,
            opponentTrainingCamp: false,
          });

          for (const setup of [rec.primary, rec.conservative, rec.offensive]) {
            const coherence = evaluateTacticCoherence({
              formation: setup.formation,
              playStyle: setup.playStyle,
              marking: setup.marking,
              offsideTrap: setup.offsideTrap,
              sliders: setup.sliders,
              aggression: setup.aggression,
              lineInstructions: setup.lineInstructions,
              refereeSeverity,
              squadStrength,
            });
            expect(coherence.score).toBe(100);
            expect(coherence.issues).toHaveLength(0);
          }
        }
      }
    }
  });

  it("20. Recommends 3-4-3B Pelas Alas (51/71/51) against 6-3-1A, 5-4-1B and 5-4-1A when Superior or Muito Superior, toggling Offside Trap based on DEF vs rival ATT", () => {
    for (const oppFormation of ["6-3-1A", "5-4-1B", "5-4-1A"] as const) {
      for (const strength of ["Superior", "Muito Superior"] as const) {
        const resEqualDef = calculateCounterTactic({
          opponentFormation: oppFormation,
          opponentStyle: "Remate de Longe",
          venue: "Casa",
          opponentStadiumLevel: 0,
          squadStrength: strength,
          refereeSeverity: "Amarelo",
          opponentTrainingCamp: false,
          ownDefRating: 84,
          opponentAttRating: 80,
        });

        expect(resEqualDef.primary.formation).toBe("3-4-3B");
        expect(resEqualDef.primary.playStyle).toBe("Pelas Alas");
        expect(resEqualDef.primary.sliders).toEqual({
          pressing: 51,
          style: 71,
          tempo: 51,
        });
        expect(resEqualDef.primary.lineInstructions).toEqual({
          attack: "Apenas Ataque",
          midfield: "Manter Posição",
          defense: "Defender Profundo",
        });
        expect(resEqualDef.primary.marking).toBe("Zona");
        expect(resEqualDef.primary.offsideTrap).toBe(true);

        // When own DEF < rival ATT, offside trap must turn OFF for safety
        const resWeakerDef = calculateCounterTactic({
          opponentFormation: oppFormation,
          opponentStyle: "Remate de Longe",
          venue: "Casa",
          opponentStadiumLevel: 0,
          squadStrength: strength,
          refereeSeverity: "Amarelo",
          opponentTrainingCamp: false,
          ownDefRating: 78,
          opponentAttRating: 85,
        });
        expect(resWeakerDef.primary.formation).toBe("3-4-3B");
        expect(resWeakerDef.primary.offsideTrap).toBe(false);
      }
    }
  });

  it("21. Avoids recommending 4-3-3A/B as Principal Away in Equilibrado, Inferior, Muito Inferior (and Away Superior), reserving 4-3-3A/B for Home or Away Muito Superior", () => {
    const awayRestrictedStrengths = [
      "Superior",
      "Equilibrado",
      "Inferior",
      "Muito Inferior",
    ] as const;

    for (const opponentFormation of OPPONENT_FORMATIONS) {
      for (const squadStrength of awayRestrictedStrengths) {
        const awayResult = calculateCounterTactic({
          opponentFormation,
          opponentStyle: "Pelas Alas",
          venue: "Fora",
          opponentStadiumLevel: 0,
          squadStrength,
          refereeSeverity: "Amarelo",
          opponentTrainingCamp: false,
        });

        expect(awayResult.primary.formation).not.toBe("4-3-3A");
        expect(awayResult.primary.formation).not.toBe("4-3-3B");
      }
    }

    // Home Superior vs 4-3-3A still uses 4-3-3B
    const homeResult = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Superior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
    });
    expect(homeResult.primary.formation).toBe("4-3-3B");

    // Away Muito Superior vs 4-3-3A is allowed to use 4-3-3B
    const awayDominant = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Fora",
      opponentStadiumLevel: 0,
      squadStrength: "Muito Superior",
      refereeSeverity: "Azul",
      opponentTrainingCamp: false,
    });
    expect(awayDominant.primary.formation).toBe("4-3-3B");
  });

  it("22. Emits contextual sector notes for Forward DEF > 20 rule and conditional Man-Marking tip when DEF > rival ATT", () => {
    // Low block (4-5-1, Apoiar Meio-Campo) with own DEF > rival ATT -> BOTH notes appear
    const lowBlockDefAdv = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Fora",
      opponentStadiumLevel: 1,
      squadStrength: "Inferior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
      ownDefRating: 85,
      opponentAttRating: 78,
    });

    expect(lowBlockDefAdv.primary.lineInstructions.attack).toBe(
      "Apoiar Meio-Campo"
    );
    expect(lowBlockDefAdv.primary.marking).toBe("Zona");
    expect(lowBlockDefAdv.primary.contextualNotes).toContain(
      FORWARD_DEFENSE_THRESHOLD_NOTE
    );
    expect(lowBlockDefAdv.primary.contextualNotes).toContain(
      CONDITIONAL_MAN_MARKING_NOTE
    );
    expect(lowBlockDefAdv.contextualNotes).toEqual(
      lowBlockDefAdv.primary.contextualNotes
    );

    // Same low block when own DEF <= rival ATT -> DEF > 20 note stays, Man-Marking tip disappears
    const lowBlockDefDisadv = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Fora",
      opponentStadiumLevel: 1,
      squadStrength: "Inferior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
      ownDefRating: 76,
      opponentAttRating: 88,
    });
    expect(lowBlockDefDisadv.primary.contextualNotes).toContain(
      FORWARD_DEFENSE_THRESHOLD_NOTE
    );
    expect(lowBlockDefDisadv.primary.contextualNotes).not.toContain(
      CONDITIONAL_MAN_MARKING_NOTE
    );

    // Attacking Home 4-3-3B (Apenas Ataque) -> neither note appears
    const homeAttacking = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Superior",
      refereeSeverity: "Azul",
      opponentTrainingCamp: false,
      ownDefRating: 85,
      opponentAttRating: 75,
    });
    expect(homeAttacking.primary.lineInstructions.attack).toBe("Apenas Ataque");
    expect(homeAttacking.primary.contextualNotes).not.toContain(
      FORWARD_DEFENSE_THRESHOLD_NOTE
    );
    expect(homeAttacking.primary.contextualNotes).not.toContain(
      CONDITIONAL_MAN_MARKING_NOTE
    );
  });

  it("23. Supports 3-3-2-2 natively with 100/100 coherence (4-3-3B Pelas Alas at Home when Superior, avoiding 4-3-3A/B Away when Equilibrado/Inferior)", () => {
    expect(OPPONENT_FORMATIONS).toContain("3-3-2-2");

    // Home Superior vs 3-3-2-2 (Cagliari vs Frosinone) -> 4-3-3B Pelas Alas, 100/100
    const homeVs3322 = calculateCounterTactic({
      opponentFormation: "3-3-2-2",
      opponentStyle: "Remate de Longe",
      venue: "Casa",
      opponentStadiumLevel: 0,
      squadStrength: "Superior",
      refereeSeverity: "Vermelho",
      opponentTrainingCamp: false,
    });

    expect(homeVs3322.primary.formation).toBe("4-3-3B");
    expect(homeVs3322.primary.playStyle).toBe("Pelas Alas");
    expect(homeVs3322.primary.aggression).toBe("Cuidadoso");
    expect(homeVs3322.primary.sliders.tempo).toBeLessThanOrEqual(74);

    for (const setup of [
      homeVs3322.primary,
      homeVs3322.conservative,
      homeVs3322.offensive,
    ]) {
      const coherence = evaluateTacticCoherence({
        formation: setup.formation,
        playStyle: setup.playStyle,
        marking: setup.marking,
        offsideTrap: setup.offsideTrap,
        sliders: setup.sliders,
        aggression: setup.aggression,
        lineInstructions: setup.lineInstructions,
        refereeSeverity: "Vermelho",
        squadStrength: "Superior",
      });
      expect(coherence.score).toBe(100);
      expect(coherence.issues).toHaveLength(0);
    }

    // Away Equilibrado vs 3-3-2-2 -> respects v1.5.0 away 4-3-3 guard -> 4-5-1, 100/100
    const awayVs3322 = calculateCounterTactic({
      opponentFormation: "3-3-2-2",
      opponentStyle: "Remate de Longe",
      venue: "Fora",
      opponentStadiumLevel: 1,
      squadStrength: "Equilibrado",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
    });
    expect(awayVs3322.primary.formation).toBe("4-5-1");
    expect(awayVs3322.primary.playStyle).toBe("Remate de Longe");
    expect(
      evaluateTacticCoherence({
        formation: awayVs3322.primary.formation,
        playStyle: awayVs3322.primary.playStyle,
        marking: awayVs3322.primary.marking,
        offsideTrap: awayVs3322.primary.offsideTrap,
        sliders: awayVs3322.primary.sliders,
        aggression: awayVs3322.primary.aggression,
        lineInstructions: awayVs3322.primary.lineInstructions,
        refereeSeverity: "Amarelo",
        squadStrength: "Equilibrado",
      }).score
    ).toBe(100);
  });
});
