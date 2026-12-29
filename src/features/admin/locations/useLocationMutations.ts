"use client";

import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";
import {
  insertAdminRow,
  updateAdminRow,
  temporaryAdminId,
  useAdminListMutation,
} from "@/lib/admin-list-mutations";
import type { Location } from "./types";

export type CreateLocationPayload = {
  name: string;
  code: string;
  province_id: number;
  district_id: null;
  address: string;
};

export default function useLocationMutations() {
  const mutateLocation = useAdminListMutation<Location>("locations");

  const createLocation = (payload: CreateLocationPayload) => {
    const id = temporaryAdminId();
    const draft: Location = { id, ...payload, is_active: true };
    return mutateLocation(
      id,
      insertAdminRow(draft),
      () => api.post("/admin/locations", payload),
      (response) => {
        const saved = unwrapEntity<Location>(response.data);
        return saved ? insertAdminRow(saved) : undefined;
      },
    );
  };

  const updateLocationAddress = (id: number, payload: Pick<CreateLocationPayload, "province_id" | "district_id" | "address">) =>
    mutateLocation(
      id,
      updateAdminRow(id, (row) => ({ ...row, ...payload })),
      () => api.patch(`/admin/locations/${id}`, payload),
      (response) => {
        const saved = unwrapEntity<Location>(response.data);
        return updateAdminRow(id, (row) => ({ ...row, ...payload, ...saved }));
      },
    );

  return { createLocation, updateLocationAddress };
}
