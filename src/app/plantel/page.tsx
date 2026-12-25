"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Flag,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useSlots } from "@/context/slot-context";
import {
  OPPONENT_FORMATIONS,
  type Formation,
} from "@/lib/tactics-types";
import {
  SQUAD_POSITIONS,
  type SquadPlayerDTO,
  type SquadPosition,
} from "@/lib/squad-validation";
import {
  compareCandidateFormations,
  computeRecommendedSpecialists,
  validateForwardsSupportRule,
  type PositionFitKind,
} from "@/lib/squad-optimizer";
import { SquadImportModal } from "@/components/squad/squad-import-modal";
import { PitchPreview } from "@/components/tactics/pitch-preview";

const DEFAULT_CANDIDATES: Formation[] = ["4-3-3A", "4-3-3B", "4-5-1"];

const POPULAR_FORMATIONS: Formation[] = [
  "4-3-3A",
  "4-3-3B",
  "4-5-1",
  "4-2-3-1",
  "4-4-2A",
  "4-4-2B",
  "3-4-3B",
  "3-3-2-2",
  "5-2-3A",
  "5-3-2",
  "5-3-1-1",
];

function getFitBadge(fit: PositionFitKind): { label: string; cls: string } {
  switch (fit) {
    case "GREEN":
      return {
        label: "Verde",
        cls: "border-[#4CC827]/60 bg-[#4CC827]/20 text-[#9CF881]",
      };
    case "ADAPTED_SECTOR":
      return {
        label: "Adaptado",
        cls: "border-[#FFB020]/60 bg-[#FFB020]/20 text-amber-200",
      };
    default:
      return {
        label: "Fora Setor",
        cls: "border-rose-400/60 bg-rose-600/25 text-rose-100",
      };
  }
}

function PlantelPageContent() {
  const { activeSlot } = useSlots();
  const searchParams = useSearchParams();

  const [players, setPlayers] = useState<SquadPlayerDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Formation comparator state
  const [candidateFormations, setCandidateFormations] =
    useState<Formation[]>(DEFAULT_CANDIDATES);
  const [selectedFormation, setSelectedFormation] =
    useState<Formation>("4-3-3A");
  const [excludeListed, setExcludeListed] = useState(true);
  const [excludeTraining, setExcludeTraining] = useState(false);

  // Quick-add player form
  const [newName, setNewName] = useState("");
  const [newPosition, setNewPosition] = useState<SquadPosition>("MC");
  const [newAttack, setNewAttack] = useState("78");
  const [newDefense, setNewDefense] = useState("76");
  const [newOverall, setNewOverall] = useState("77");
  const [newAge, setNewAge] = useState("24");
  const [newNationality, setNewNationality] = useState("");
  const [savingPlayer, setSavingPlayer] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Hydrate candidate formations from URL (?formations=4-3-3A,4-3-3B,4-5-1)
  useEffect(() => {
    const param = searchParams.get("formations");
    if (!param) return;
    const valid = param
      .split(",")
      .map((s) => s.trim())
      .filter((f): f is Formation =>
        (OPPONENT_FORMATIONS as readonly string[]).includes(f)
      )
      .slice(0, 4);
    if (valid.length >= 2) {
      setCandidateFormations(valid);
      setSelectedFormation(valid[0]!);
    } else if (valid.length === 1) {
      const f0 = valid[0]!;
      const fallback: Formation = f0 === "4-3-3A" ? "4-3-3B" : "4-3-3A";
      setCandidateFormations([f0, fallback, "4-5-1"]);
      setSelectedFormation(f0);
    }
  }, [searchParams]);

  const refreshSquad = useCallback(async () => {
    if (!activeSlot) {
      setPlayers([]);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/slots/${activeSlot.id}/squad`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { players: SquadPlayerDTO[] };
      setPlayers(data.players);
    } finally {
      setLoading(false);
    }
  }, [activeSlot]);

  useEffect(() => {
    setLoading(true);
    void refreshSquad();
  }, [refreshSquad]);

  const comparison = useMemo(
    () =>
      compareCandidateFormations(players, candidateFormations, {
        excludeListed,
        excludeTraining,
      }),
    [players, candidateFormations, excludeListed, excludeTraining]
  );

  const activeLineup = useMemo(() => {
    return (
      comparison.candidates.find((c) => c.formation === selectedFormation) ??
      comparison.candidates[0] ??
      null
    );
  }, [comparison, selectedFormation]);

  const specialists = useMemo(
    () =>
      activeLineup
        ? computeRecommendedSpecialists(activeLineup.starters)
        : null,
    [activeLineup]
  );

  const forwardsRuleCheck = useMemo(
    () =>
      activeLineup ? validateForwardsSupportRule(activeLineup.starters) : null,
    [activeLineup]
  );

  function toggleCandidateFormation(f: Formation) {
    setCandidateFormations((prev) => {
      if (prev.includes(f)) {
        if (prev.length <= 2) return prev;
        const next = prev.filter((item) => item !== f);
        if (selectedFormation === f && next[0]) {
          setSelectedFormation(next[0]);
        }
        return next;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), f];
      }
      return [...prev, f];
    });
  }

  async function handleAddPlayer(event: FormEvent) {
    event.preventDefault();
    if (!activeSlot) return;
    if (!newName.trim()) {
      setError("Indica o nome do jogador.");
      return;
    }
    setError(null);
    setNotice(null);
    try {
      setSavingPlayer(true);
      const res = await fetch(`/api/slots/${activeSlot.id}/squad`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          position: newPosition,
          attack: Number(newAttack),
          defense: Number(newDefense),
          overall: Number(newOverall),
          age: Number(newAge),
          nationality: newNationality.trim() || null,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? "Erro ao adicionar jogador.");
      }
      setNewName("");
      setNotice("Jogador adicionado ao plantel.");
      await refreshSquad();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao adicionar jogador."
      );
    } finally {
      setSavingPlayer(false);
    }
  }

  async function handleToggleFlag(
    player: SquadPlayerDTO,
    field: "isListed" | "isTraining" | "isSuspended" | "isInjured"
  ) {
    if (!activeSlot) return;
    setTogglingId(`${player.id}:${field}`);
    try {
      const res = await fetch(
        `/api/slots/${activeSlot.id}/squad/${player.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ [field]: !player[field] }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { player: SquadPlayerDTO };
        setPlayers((prev) =>
          prev.map((p) => (p.id === player.id ? data.player : p))
        );
      }
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDeletePlayer(playerId: string) {
    if (!activeSlot) return;
    const res = await fetch(`/api/slots/${activeSlot.id}/squad/${playerId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPlayers((prev) => prev.filter((p) => p.id !== playerId));
    }
  }

  return (
    <div className="space-y-5" data-testid="plantel-page">
      {/* Broadcast Header */}
      <section className="osm-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#4CC827]/55 bg-[#4CC827]/15 text-[#9CF881]">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <span className="osm-card-gold-title text-xs">
                Gestor de Plantel & Otimizador de XI
              </span>
              <h2 className="font-display text-2xl leading-tight font-extrabold tracking-wide text-white uppercase">
                {activeSlot
                  ? `${activeSlot.clubName} · Plantel (${players.length})`
                  : "Plantel & Formação Ótima"}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="open-squad-import-button"
              onClick={() => setImportOpen(true)}
              className="osm-pill-amber inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Importar Plantel (Texto / JSON)</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#4CC827]/50 bg-[#4CC827]/12 px-3 py-2 text-xs text-[#B6FBA0]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
              <span>{notice}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-sky-200 hover:text-white"
            >
              Fechar
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-950/55 px-3 py-2 text-xs text-rose-100">
            {error}
          </div>
        )}
      </section>

      {/* SECTION 1: Optimal Formation Comparator */}
      <section
        data-testid="formation-comparator-section"
        className="osm-card space-y-4 p-4 sm:p-5"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-[#3589B8]/35 pb-3.5 lg:flex-row lg:items-center">
          <div>
            <span className="osm-card-gold-title text-xs">
              Otimizador em Posições Verdes
            </span>
            <h3 className="font-display text-xl font-extrabold tracking-wide text-white uppercase">
              Comparador de Formação Ótima (2–4 Formações)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="toggle-exclude-listed"
              onClick={() => setExcludeListed((v) => !v)}
              className={`rounded-lg border px-2.5 py-1.5 font-display text-[11px] font-extrabold tracking-wider uppercase transition ${
                excludeListed
                  ? "border-[#FFB020] bg-[#FFB020]/20 text-amber-100"
                  : "osm-card-inset text-sky-200/80"
              }`}
            >
              Excluir Listados: {excludeListed ? "Sim" : "Não"}
            </button>
            <button
              type="button"
              data-testid="toggle-exclude-training"
              onClick={() => setExcludeTraining((v) => !v)}
              className={`rounded-lg border px-2.5 py-1.5 font-display text-[11px] font-extrabold tracking-wider uppercase transition ${
                excludeTraining
                  ? "border-[#20B0FA] bg-[#20B0FA]/20 text-sky-100"
                  : "osm-card-inset text-sky-200/80"
              }`}
            >
              Excluir em Treino: {excludeTraining ? "Sim" : "Não"}
            </button>
          </div>
        </div>

        {/* Formation Chips */}
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_FORMATIONS.map((f) => {
            const active = candidateFormations.includes(f);
            return (
              <button
                key={f}
                type="button"
                onClick={() => toggleCandidateFormation(f)}
                className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold tracking-wider font-mono-tabular uppercase transition ${
                  active
                    ? "osm-pill-cyan"
                    : "osm-card-inset text-sky-200/75 hover:border-[#20B0FA]/60 hover:text-white"
                }`}
              >
                {f}
              </button>
            );
          })}
        </div>

        {players.length === 0 ? (
          <div className="osm-card-inset rounded-xl p-6 text-center">
            <Users className="mx-auto h-8 w-8 text-sky-300/60" />
            <p className="mt-2 font-display text-base font-extrabold text-white uppercase">
              Sem jogadores registados neste slot
            </p>
            <p className="mt-1 text-xs text-sky-200/75">
              Adiciona jogadores abaixo ou usa &quot;Importar Plantel (Texto /
              JSON)&quot; para ativar o otimizador de XI, posições verdes e
              especialistas automáticos.
            </p>
          </div>
        ) : (
          <>
            {/* Side-by-Side Candidate Cards */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {comparison.candidates.map((cand) => {
                const isBest =
                  comparison.recommendedFormation === cand.formation;
                const isSelected = activeLineup?.formation === cand.formation;

                return (
                  <button
                    key={cand.formation}
                    type="button"
                    data-testid={`candidate-card-${cand.formation}`}
                    onClick={() => setSelectedFormation(cand.formation)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? "border-[#F5B82E] bg-[#0B3C5D]/90 ring-1 ring-[#F5B82E]/70"
                        : "osm-card-inset hover:border-[#20B0FA]/65"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-2xl font-extrabold text-white font-mono-tabular">
                        {cand.formation}
                      </span>
                      {isBest && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#F5B82E]/70 bg-[#F5B82E]/20 px-1.5 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-[#FFE17D] uppercase">
                          <Award className="h-3 w-3" />
                          Ótima
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="block text-[10px] text-sky-200/70">
                          Força Efetiva XI
                        </span>
                        <span className="font-display text-xl font-extrabold text-[#4CC827] font-mono-tabular">
                          {cand.effectiveAvgRating.toFixed(1)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-sky-200/70">
                          Posições Verdes
                        </span>
                        <span className="font-display text-xl font-extrabold text-[#38C4FF] font-mono-tabular">
                          {cand.greenCount}/{cand.totalStarters}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5 text-[11px]">
                      <Flag
                        className={`h-3.5 w-3.5 shrink-0 ${
                          cand.nationalityBonus.active
                            ? "text-[#4CC827]"
                            : "text-sky-300/60"
                        }`}
                      />
                      <span
                        className={
                          cand.nationalityBonus.active
                            ? "font-bold text-[#9CF881]"
                            : "text-sky-200/80"
                        }
                      >
                        {cand.nationalityBonus.dominantNationality
                          ? `${cand.nationalityBonus.dominantNationality}: ${cand.nationalityBonus.count}/6${cand.nationalityBonus.active ? " · Bónus Ativo!" : ""}`
                          : "Sem nacionalidades"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Formation XI + Bench + Specialists */}
            {activeLineup && (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_1fr]">
                {/* XI + Bench Card */}
                <div className="osm-card-inset space-y-4 rounded-xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <PitchPreview
                        formation={activeLineup.formation}
                        accent="emerald"
                      />
                      <div>
                        <span className="osm-card-gold-title text-xs">
                          XI Otimizado ({activeLineup.formation})
                        </span>
                        <p className="font-display text-2xl font-extrabold text-white font-mono-tabular">
                          Força {activeLineup.effectiveAvgRating.toFixed(1)}{" "}
                          <span className="text-sm text-[#38C4FF]">
                            ({activeLineup.greenCount}/
                            {activeLineup.totalStarters} verdes)
                          </span>
                        </p>
                        <p className="text-[11px] text-sky-200/75">
                          Base bruta {activeLineup.rawAvgRating.toFixed(1)} ·{" "}
                          {activeLineup.adaptedCount} adaptados ·{" "}
                          {activeLineup.bench.length}/7 no banco
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Starters List */}
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {activeLineup.starters.map((s) => {
                      const badge = getFitBadge(s.fit);
                      return (
                        <div
                          key={`${s.slotIndex}-${s.player.id}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#3589B8]/30 bg-[#051B2D]/85 px-2.5 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="mr-1.5 inline-block rounded bg-[#0A3554] px-1.5 py-0.5 font-display text-[10px] font-extrabold text-[#F5B82E] uppercase">
                              {s.targetPosition}
                            </span>
                            <span className="truncate font-bold text-white">
                              {s.player.name}
                            </span>
                            <span className="ml-1 text-[10px] text-sky-300/75">
                              ({s.player.position})
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                            <span className="font-mono-tabular font-extrabold text-white">
                              {s.effectiveRating.toFixed(0)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 7 Bench Slots */}
                  <div className="border-t border-[#3589B8]/30 pt-3">
                    <span className="font-display text-xs font-extrabold tracking-wider text-[#F5B82E] uppercase">
                      Banco Recomendado ({activeLineup.bench.length}/7)
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeLineup.bench.map((b) => (
                        <span
                          key={b.player.id}
                          className="rounded-lg border border-[#3589B8]/35 bg-[#051B2D]/80 px-2.5 py-1 text-[11px] text-sky-100"
                        >
                          <strong className="text-[#38C4FF]">
                            {b.benchRole}
                          </strong>{" "}
                          {b.player.name} ({b.player.overall})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Specialists + Real DEF > 20 Validation Card */}
                <div className="space-y-4">
                  {specialists && (
                    <div
                      data-testid="specialists-card"
                      className="osm-card-inset space-y-3 rounded-xl p-4"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[#F5B82E]" />
                        <h4 className="osm-card-gold-title text-base">
                          Especialistas Recomendados (Máx. 2/jogador)
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {[
                          specialists.captain,
                          specialists.penalties,
                          specialists.freeKicks,
                          specialists.corners,
                        ].map(
                          (item) =>
                            item && (
                              <div
                                key={item.role}
                                className="rounded-lg border border-[#3589B8]/35 bg-[#051B2D]/85 p-2.5"
                              >
                                <span className="block font-display text-[10px] font-bold tracking-wider text-[#F5B82E] uppercase">
                                  {item.label}
                                </span>
                                <p className="mt-0.5 truncate font-display text-base font-extrabold text-white uppercase">
                                  {item.player.name}
                                </p>
                                <p className="text-[11px] text-sky-200/75">
                                  {item.reason}
                                </p>
                              </div>
                            )
                        )}
                      </div>

                      {specialists.warnings.length > 0 && (
                        <div className="space-y-1.5">
                          {specialists.warnings.map((w) => (
                            <div
                              key={w}
                              className="flex items-start gap-2 rounded-lg border border-[#FFB020]/55 bg-[#FFB020]/15 px-2.5 py-2 text-[11px] text-amber-100"
                            >
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFB020]" />
                              <span>{w}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Real DEF > 20 Forward Check */}
                  {forwardsRuleCheck &&
                    forwardsRuleCheck.status !== "NO_DATA" && (
                      <div
                        data-testid="plantel-def20-check"
                        className={`rounded-xl border p-3.5 text-xs ${
                          forwardsRuleCheck.status === "VALID"
                            ? "border-[#4CC827]/55 bg-[#4CC827]/12 text-[#B6FBA0]"
                            : "border-[#FFB020]/55 bg-[#FFB020]/12 text-amber-100"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-display text-xs font-extrabold tracking-wider uppercase">
                          <Shield className="h-3.5 w-3.5" />
                          <span>Regra DEF &gt; 20 (Avançados do XI)</span>
                        </div>
                        <p className="mt-1 leading-relaxed">
                          {forwardsRuleCheck.message}
                        </p>
                      </div>
                    )}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* SECTION 2: Squad Table + Quick Add */}
      <section className="osm-card space-y-4 p-4 sm:p-5">
        <h3 className="osm-card-gold-title text-base">
          Plantel Ativo & Estados Rápidos
        </h3>

        {/* Quick Add Form */}
        <form
          onSubmit={handleAddPlayer}
          className="osm-card-inset grid grid-cols-2 gap-2 rounded-xl p-3 sm:grid-cols-4 lg:grid-cols-8"
        >
          <input
            type="text"
            placeholder="Nome (ex.: Olmo)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="osm-input col-span-2 rounded-lg px-2.5 py-1.5 text-xs"
          />
          <select
            aria-label="Posição"
            value={newPosition}
            onChange={(e) => setNewPosition(e.target.value as SquadPosition)}
            className="osm-input rounded-lg px-2 py-1.5 font-display text-xs font-bold uppercase"
          >
            {SQUAD_POSITIONS.map((pos) => (
              <option key={pos} value={pos} className="bg-[#062338]">
                {pos}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            max="150"
            placeholder="ATA"
            value={newAttack}
            onChange={(e) => setNewAttack(e.target.value)}
            className="osm-input rounded-lg px-2 py-1.5 font-mono-tabular text-xs"
          />
          <input
            type="number"
            min="1"
            max="150"
            placeholder="DEF"
            value={newDefense}
            onChange={(e) => setNewDefense(e.target.value)}
            className="osm-input rounded-lg px-2 py-1.5 font-mono-tabular text-xs"
          />
          <input
            type="number"
            min="1"
            max="150"
            placeholder="OVR"
            value={newOverall}
            onChange={(e) => setNewOverall(e.target.value)}
            className="osm-input rounded-lg px-2 py-1.5 font-mono-tabular text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min="15"
              max="48"
              placeholder="Id."
              value={newAge}
              onChange={(e) => setNewAge(e.target.value)}
              className="osm-input rounded-lg px-1.5 py-1.5 font-mono-tabular text-xs"
            />
            <input
              type="text"
              placeholder="Nac."
              value={newNationality}
              onChange={(e) => setNewNationality(e.target.value)}
              className="osm-input rounded-lg px-1.5 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={savingPlayer || !activeSlot}
            className="osm-pill-cyan col-span-2 inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase disabled:opacity-45 sm:col-span-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar</span>
          </button>
        </form>

        {loading ? (
          <div className="osm-card-inset h-32 animate-pulse rounded-xl" />
        ) : players.length === 0 ? (
          <p className="text-xs text-sky-200/75">
            Nenhum jogador guardado ainda para este slot.
          </p>
        ) : (
          <div className="space-y-2">
            {players.map((p) => (
              <div
                key={p.id}
                className="osm-card-inset flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="rounded bg-[#0A3554] px-2 py-0.5 font-display text-xs font-extrabold text-[#F5B82E] uppercase">
                    {p.position}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-extrabold text-white uppercase">
                      {p.name}{" "}
                      <span className="font-mono-tabular text-[#38C4FF]">
                        {p.overall}
                      </span>
                    </p>
                    <p className="font-mono-tabular text-[11px] text-sky-200/75">
                      ATA {p.attack} · DEF {p.defense} · {p.age}a · Con{" "}
                      {p.condition}%
                      {p.nationality ? ` · ${p.nationality}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: "isListed", label: "Listado", activeCls: "border-[#FFB020] bg-[#FFB020]/20 text-amber-200" },
                      { key: "isTraining", label: "Treino", activeCls: "border-[#20B0FA] bg-[#20B0FA]/20 text-sky-100" },
                      { key: "isSuspended", label: "Castigo", activeCls: "border-rose-400 bg-rose-600/25 text-rose-100" },
                      { key: "isInjured", label: "Lesão", activeCls: "border-rose-400 bg-rose-600/25 text-rose-100" },
                    ] as const
                  ).map((flag) => {
                    const active = p[flag.key];
                    return (
                      <button
                        key={flag.key}
                        type="button"
                        disabled={togglingId === `${p.id}:${flag.key}`}
                        onClick={() => void handleToggleFlag(p, flag.key)}
                        className={`rounded-md border px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider uppercase transition ${
                          active
                            ? flag.activeCls
                            : "border-[#3589B8]/35 bg-[#051B2D]/80 text-sky-200/70 hover:text-white"
                        }`}
                      >
                        {flag.label}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => void handleDeletePlayer(p.id)}
                    aria-label={`Remover ${p.name}`}
                    className="rounded-lg border border-[#3589B8]/35 bg-[#051B2D] p-1 text-sky-300/70 hover:border-rose-400/60 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <SquadImportModal
        open={importOpen}
        slotId={activeSlot?.id ?? null}
        clubName={activeSlot?.clubName ?? "OSM"}
        onClose={() => setImportOpen(false)}
        onImported={refreshSquad}
      />
    </div>
  );
}

export default function PlantelPage() {
  return (
    <Suspense
      fallback={<div className="osm-card h-64 animate-pulse rounded-xl" />}
    >
      <PlantelPageContent />
    </Suspense>
  );
}
