import { Link } from 'react-router-dom';
import { OverlayTrigger, Tooltip } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext.jsx';
import { useRate } from '../hooks/useRate.js';
import { formatDateTime, formatRate } from '../utils/format.js';

const CHIP_CLASS =
  'd-inline-flex align-items-center gap-2 border rounded-pill px-3 py-1 small bg-body-tertiary text-body text-decoration-none text-nowrap';

export default function RateChip() {
  const { user } = useAuth();
  const { rate, isLoading } = useRate({ poll: true });

  let content;
  let tip;

  if (rate) {
    const manual = rate.source === 'manual';
    content = (
      <>
        <i className="bi bi-currency-exchange text-primary" />
        <span className="text-body-secondary d-none d-sm-inline">Tasa</span>
        <strong className="fw-semibold">Bs. {formatRate(rate.usdToBs)}</strong>
        {manual && <span className="badge text-bg-secondary">manual</span>}
        {rate.stale && <i className="bi bi-exclamation-triangle-fill text-warning" />}
      </>
    );
    tip = manual
      ? 'Tasa manual de la tienda'
      : `Tasa oficial · actualizada ${formatDateTime(rate.fetchedAt)}${rate.stale ? ' · DESACTUALIZADA' : ''}`;
  } else if (isLoading) {
    content = (
      <>
        <span className="spinner-border spinner-border-sm" aria-hidden="true" />
        <span>Tasa…</span>
      </>
    );
    tip = 'Consultando la tasa del día';
  } else {
    content = (
      <>
        <i className="bi bi-exclamation-circle text-danger" />
        <span>Sin tasa</span>
      </>
    );
    tip = 'No hay tasa disponible. Un administrador puede definirla en Configuración.';
  }

  const chip =
    user?.role === 'admin' ? (
      <Link to="/app/configuracion" className={CHIP_CLASS}>
        {content}
      </Link>
    ) : (
      <span className={CHIP_CLASS}>{content}</span>
    );

  return (
    <OverlayTrigger placement="bottom" overlay={<Tooltip id="rate-chip-tip">{tip}</Tooltip>}>
      {chip}
    </OverlayTrigger>
  );
}
