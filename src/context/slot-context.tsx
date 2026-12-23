"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SlotDTO, SlotPayload } from "@/lib/slot-validation";

interface SlotContextValue {
  slots: SlotDTO[];
  activeSlot: SlotDTO | null;
  loading: boolean;
  error: string | null;
  refreshSlots: () => Promise<void>;
  selectActiveSlot: (id: string) => Promise<void>;
  createSlot: (payload: SlotPayload) => Promise<SlotDTO>;
  updateSlot: (id: string, payload: Partial<SlotPayload>) => Promise<SlotDTO>;
  deleteSlot: (id: string) => Promise<void>;
}

const SlotContext = createContext<SlotContextValue | null>(null);

export function SlotProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isLoginRoute = pathname === "/login";
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSlots = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/slots", { cache: "no-store" });
      if (res.status === 401) {
        setSlots([]);
        return;
      }
      if (!res.ok) {
        throw new Error("Não foi possível carregar os slots.");
      }
      const data = (await res.json()) as { slots: SlotDTO[] };
      setSlots(data.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isLoginRoute) {
      setLoading(false);
      return;
    }
    void refreshSlots();
  }, [isLoginRoute, refreshSlots]);

  const activeSlot = useMemo(() => {
    if (slots.length === 0) return null;
    return slots.find((s) => s.isActive) ?? slots[0] ?? null;
  }, [slots]);

  const selectActiveSlot = useCallback(async (id: string) => {
    setSlots((prev) =>
      prev.map((slot) => ({ ...slot, isActive: slot.id === id }))
    );

    const res = await fetch(`/api/slots/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: true }),
    });

    if (!res.ok) {
      await refreshSlots();
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error ?? "Erro ao selecionar slot ativo.");
    }

    await refreshSlots();
  }, [refreshSlots]);

  const createSlot = useCallback(
    async (payload: SlotPayload): Promise<SlotDTO> => {
      const res = await fetch("/api/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        slot?: SlotDTO;
        error?: string;
      };

      if (!res.ok || !body.slot) {
        throw new Error(body.error ?? "Erro ao criar slot.");
      }

      await refreshSlots();
      return body.slot;
    },
    [refreshSlots]
  );

  const updateSlot = useCallback(
    async (id: string, payload: Partial<SlotPayload>): Promise<SlotDTO> => {
      const res = await fetch(`/api/slots/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        slot?: SlotDTO;
        error?: string;
      };

      if (!res.ok || !body.slot) {
        throw new Error(body.error ?? "Erro ao atualizar slot.");
      }

      await refreshSlots();
      return body.slot;
    },
    [refreshSlots]
  );

  const deleteSlot = useCallback(
    async (id: string): Promise<void> => {
      const res = await fetch(`/api/slots/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Erro ao remover slot.");
      }
      await refreshSlots();
    },
    [refreshSlots]
  );

  const value = useMemo<SlotContextValue>(
    () => ({
      slots,
      activeSlot,
      loading,
      error,
      refreshSlots,
      selectActiveSlot,
      createSlot,
      updateSlot,
      deleteSlot,
    }),
    [
      slots,
      activeSlot,
      loading,
      error,
      refreshSlots,
      selectActiveSlot,
      createSlot,
      updateSlot,
      deleteSlot,
    ]
  );

  return <SlotContext.Provider value={value}>{children}</SlotContext.Provider>;
}

export function useSlots(): SlotContextValue {
  const ctx = useContext(SlotContext);
  if (!ctx) {
    throw new Error("useSlots deve ser usado dentro de SlotProvider.");
  }
  return ctx;
}
