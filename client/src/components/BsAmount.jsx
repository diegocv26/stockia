import { useRate } from '../hooks/useRate.js';
import { formatBs } from '../utils/format.js';

// Muestra el equivalente en Bs de un monto en USD (no renderiza nada si no hay tasa)
export default function BsAmount({ usd, className = 'small text-body-secondary' }) {
  const { toBs } = useRate();
  const bs = toBs(usd);
  if (bs == null) return null;
  return <div className={className}>{formatBs(bs)}</div>;
}
