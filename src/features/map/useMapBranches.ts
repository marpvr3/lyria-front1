import { useCallback, useEffect, useState } from "react";

import type {
  Branch,
  BranchAddress,
  EstablishmentDetail,
} from "@/features/restaurants/domain/establishments.types";
import {
  getEstablishmentBySlug,
  listAllEstablishments,
} from "@/features/restaurants/services/establishments.api";

import type { LatLngTuple } from "./leaflet";

export interface MapBranch {
  id: string;
  establishmentId: string;
  establishmentName: string;
  establishmentSlug: string;
  description: string;
  branchName: string;
  address: string;
  neighborhood: string;
  position: LatLngTuple | null;
  restrictions: string[];
  isOpen: boolean;
  statusName: string;
  phone: string | null;
  whatsApp: string | null;
  imageUrl: string | null;
}

function formatAddress(address: BranchAddress | null): string {
  if (!address) return "";

  const street = [address.street, address.number].filter(Boolean).join(" ");
  return [street, address.neighborhood, address.city]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

function primaryImage(branch: Branch): string | null {
  const images = (branch.images ?? []).filter((image) => image.url);
  const primary = images.find((image) => image.isPrimary) ?? images[0];
  return primary?.url ?? null;
}

function toMapBranches(detail: EstablishmentDetail): MapBranch[] {
  const establishmentName = detail.name?.trim() || "Restaurante";

  return (detail.branches ?? []).map((branch) => ({
    id: branch.id,
    establishmentId: detail.id,
    establishmentName,
    establishmentSlug: detail.slug ?? "",
    description: detail.description ?? "",
    branchName: branch.name?.trim() || establishmentName,
    address: formatAddress(branch.address),
    neighborhood: branch.address?.neighborhood?.trim() ?? "",
    position: branch.location
      ? [branch.location.latitude, branch.location.longitude]
      : null,
    restrictions: (branch.restrictions ?? [])
      .map((restriction) => restriction.name?.trim() ?? "")
      .filter((name) => name !== ""),
    isOpen: branch.availability?.isOpen ?? false,
    statusName: branch.availability?.statusName ?? "",
    phone: branch.contact?.phone ?? null,
    whatsApp: branch.contact?.whatsApp ?? null,
    imageUrl: primaryImage(branch) ?? detail.logoUrl ?? null,
  }));
}

interface UseMapBranchesResult {
  branches: MapBranch[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useMapBranches(): UseMapBranchesResult {
  const [branches, setBranches] = useState<MapBranch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };

    async function load() {
      const establishments = await listAllEstablishments({}, options);

      const results = await Promise.allSettled(
        establishments
          .filter((item) => item.slug)
          .map((item) => getEstablishmentBySlug(item.slug ?? "", options)),
      );

      return results.flatMap((result) =>
        result.status === "fulfilled" ? toMapBranches(result.value) : [],
      );
    }

    load()
      .then((items) => {
        setBranches(items);
        setError(null);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("No pudimos cargar los restaurantes del mapa.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => {
    setLoading(true);
    setAttempt((value) => value + 1);
  }, []);

  return { branches, loading, error, reload };
}
