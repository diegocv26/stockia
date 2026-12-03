import { useQuery } from '@tanstack/react-query';
import { ratesApi } from '../api/rates.js';
import { usdToBs } from '../utils/format.js';

export const RATE_QUERY_KEY = ['rate', 'current'];

/**
 * Tasa efectiva de la tienda. Todas las pantallas comparten la misma consulta (misma clave).
 * `poll` solo debe activarlo un componente (el chip del Topbar) para no multiplicar temporizadores.
 */
export function useRate({ poll = false } = {}) {
  const query = useQuery({
    queryKey: RATE_QUERY_KEY,
    queryFn: ratesApi.current,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: poll ? 5 * 60_000 : false,
  });

  const rate = query.data?.rate ?? null;

  return {
    ...query,
    overview: query.data ?? null,
    rate,
    toBs: (usd) => usdToBs(usd, rate?.usdToBs),
  };
}
