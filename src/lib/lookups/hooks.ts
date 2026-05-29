/**
 * React Query hooks wrapping the lookup fetchers. Centralized here so caching
 * keys are consistent across all pages — invalidating a single key refreshes
 * every dropdown that depends on it.
 */
import { useQuery } from '@tanstack/react-query';
import {
  listDriversLookup,
  listRoutePlansLookup,
  listRostersLookup,
  listStations,
  type ListRoutePlansParams,
  type ListRostersParams,
} from './api';

const STATIONS_KEY = ['lookup', 'stations'] as const;
const DRIVERS_KEY = ['lookup', 'drivers'] as const;

const FIVE_MINUTES = 5 * 60 * 1000;

export function useStationsLookup() {
  return useQuery({
    queryKey: STATIONS_KEY,
    queryFn: listStations,
    staleTime: FIVE_MINUTES,
  });
}

export function useDriversLookup() {
  return useQuery({
    queryKey: DRIVERS_KEY,
    queryFn: listDriversLookup,
    staleTime: FIVE_MINUTES,
  });
}

export function useRoutePlansLookup(params: ListRoutePlansParams, enabled: boolean = true) {
  return useQuery({
    queryKey: ['lookup', 'route-plans', params],
    queryFn: () => listRoutePlansLookup(params),
    enabled: enabled && (!!params.stationCode || !!params.operationDate),
  });
}

export function useRostersLookup(params: ListRostersParams, enabled: boolean = true) {
  return useQuery({
    queryKey: ['lookup', 'rosters', params],
    queryFn: () => listRostersLookup(params),
    enabled,
  });
}
