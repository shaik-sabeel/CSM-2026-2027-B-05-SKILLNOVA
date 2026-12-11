// Shared data loading (TanStack Query). Each hook caches its data, shows the
// same copy to every screen that asks, and reloads after the related change.
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Don't retry "you're not allowed" / "not found"; retry network blips once.
      retry: (count, err) => count < 1 && !(err?.response?.status >= 400 && err?.response?.status < 500),
    },
  },
});

export const keys = {
  me: ['me'],
  checkins: ['checkins'],
  dashboard: ['dashboard'],
  roadmaps: ['roadmaps'],
  cohort: ['counsellor', 'cohort'],
};

// `silent: true`: these screens show their own error box, so no extra toast.
const get = (url) => api.get(url, { silent: true }).then((r) => r.data);

export const useCheckins = (enabled = true) => useQuery({ queryKey: keys.checkins, queryFn: () => get('/checkins'), enabled });
export const useDashboardSummary = () => useQuery({ queryKey: keys.dashboard, queryFn: () => get('/dashboard/summary') });
export const useRoadmaps = () => useQuery({ queryKey: keys.roadmaps, queryFn: () => get('/roadmaps') });
export const useCohort = () => useQuery({ queryKey: keys.cohort, queryFn: () => get('/counsellor/cohort') });

/** Call after saving a check-in, finishing a topic, etc. so every screen shows fresh numbers. */
export function useRefreshStudentData() {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ queryKey: keys.checkins }),
    qc.invalidateQueries({ queryKey: keys.dashboard }),
    qc.invalidateQueries({ queryKey: keys.roadmaps }),
  ]);
}

/** The latest wellbeing band/score, from the student's check-ins. */
export function latestWellbeing(checkins) {
  const last = checkins?.length ? checkins[checkins.length - 1] : null;
  if (!last?.wellbeing_analysis) return { band: 'Unassessed', score: null };
  return { band: last.wellbeing_analysis.band || 'Unassessed', score: last.wellbeing_analysis.wbi_score ?? null };
}
