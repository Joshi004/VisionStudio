import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, fail } from "./client";
import type { components } from "./schema";
import { useLatestTask } from "./tasks";

export type SuiteSummary = components["schemas"]["SuiteSummary"];
export type SuiteDetail = components["schemas"]["SuiteDetail"];
export type CaseRow = components["schemas"]["CaseRow"];
export type CaseDetail = components["schemas"]["CaseDetail"];
export type ExpectedOut = components["schemas"]["ExpectedOut"];
export type LocateOut = components["schemas"]["LocateOut"];
export type SelfTestOut = components["schemas"]["SelfTestOut"];
export type Box = [number, number, number, number];

/** The one importer of the MVP (Demo_lab_mvp_implementation_phases.md §4.14). */
export const CUAD_FAMILY = "legal_contracts";
export const CUAD_IMPORTER = "cuad_v1";
const IMPORT_TASK_KEY = `import:${CUAD_FAMILY}/${CUAD_IMPORTER}`;

export function useSuites() {
  return useQuery({
    queryKey: ["suites"],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/suites");
      if (!data) fail(error, response.status);
      return data;
    },
  });
}

export function useSuite(suiteId: number) {
  return useQuery({
    queryKey: ["suite", suiteId],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/suites/{suite_id}", {
        params: { path: { suite_id: suiteId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    enabled: Number.isInteger(suiteId),
  });
}

export type CaseFilters = {
  bucket?: string;
  item?: string;
  status?: string;
  quick?: boolean;
};

export function useCases(suiteId: number, filters: CaseFilters = {}) {
  return useQuery({
    queryKey: ["cases", suiteId, filters],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/suites/{suite_id}/cases", {
        params: { path: { suite_id: suiteId }, query: filters },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    enabled: Number.isInteger(suiteId),
  });
}

export function useCase(caseId: number) {
  return useQuery({
    queryKey: ["case", caseId],
    queryFn: async () => {
      const { data, error, response } = await api.GET("/api/cases/{case_id}", {
        params: { path: { case_id: caseId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    enabled: Number.isInteger(caseId),
  });
}

/** Where some texts are in a case. They never move, so the answer is kept. */
export function useLocate(caseId: number, texts: string[]) {
  return useQuery({
    queryKey: ["locate", caseId, texts],
    queryFn: async () => {
      const { data, error, response } = await api.POST("/api/cases/{case_id}/locate", {
        params: { path: { case_id: caseId } },
        body: { texts },
      });
      if (!data) fail(error, response.status);
      return data as LocateOut[]; // openapi-fetch widens the boxes from tuples to lists
    },
    enabled: texts.length > 0,
    staleTime: Infinity,
  });
}

/** The latest CUAD import. When it finishes, the test sets are read again. */
export function useImportTask() {
  const queryClient = useQueryClient();
  return useLatestTask("import", IMPORT_TASK_KEY, () => {
    for (const key of ["suites", "suite", "cases", "case", "locate"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  });
}

export function useStartImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST(
        "/api/families/{family_key}/import/{importer_key}",
        { params: { path: { family_key: CUAD_FAMILY, importer_key: CUAD_IMPORTER } } },
      );
      // 409: one is already running; the task panel shows it.
      if (response.status === 409) return null;
      if (!data) fail(error, response.status);
      return data;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["task", IMPORT_TASK_KEY] }),
  });
}

export function useFreeze(suiteId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST("/api/suites/{suite_id}/freeze", {
        params: { path: { suite_id: suiteId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
    onSuccess: (suite) => {
      queryClient.setQueryData(["suite", suiteId], suite);
      void queryClient.invalidateQueries({ queryKey: ["suites"] });
    },
  });
}

/** Proves the judge on the suite's own answers. Free, and nothing is saved. */
export function useSelfTest(suiteId: number) {
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST("/api/suites/{suite_id}/selftest", {
        params: { path: { suite_id: suiteId } },
      });
      if (!data) fail(error, response.status);
      return data;
    },
  });
}

/** A case's page image. Widths are fixed so the backend's cache stays small. */
export const PAGE_WIDTHS = [800, 1200, 1600] as const;

export function pageImageUrl(caseId: number, page: number, width: number): string {
  return `/api/cases/${caseId}/pages/${page}?width=${width}`;
}
