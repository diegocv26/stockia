import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Col, Row, Spinner } from 'react-bootstrap';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-toastify';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PageHeader from '../../components/PageHeader.jsx';
import FormField from '../../components/FormField.jsx';
import Pager from '../../components/Pager.jsx';
import { ratesApi } from '../../api/rates.js';
import { useRate } from '../../hooks/useRate.js';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatRate } from '../../utils/format.js';

const PAGE_SIZE = 10;
const RATE_PATTERN = /^\d{1,7}([.,]\d{1,4})?$/;
const SOURCE_LABELS = { manual: 'Manual', 'dolarapi-oficial': 'Oficial (automática)' };
const sourceLabel = (s) => SOURCE_LABELS[s] ?? s;
const parseRate = (s) => Number(s.trim().replace(',', '.'));

const shortDate = new Intl.DateTimeFormat('es-VE', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Caracas',
});
const pctFormatter = new Intl.NumberFormat('es-VE', { signDisplay: 'exceptZero', maximumFractionDigits: 2 });

// La tasa manual solo se valida si el modo es "manual"
const schema = z
  .object({ mode: z.enum(['auto', 'manual']), manualRate: z.string().trim() })
  .superRefine((v, ctx) => {
    if (v.mode !== 'manual') return;
    const issue = (message) => ctx.addIssue({ code: 'custom', path: ['manualRate'], message });
    if (!v.manualRate) return issue('Indica la tasa manual');
    if (!RATE_PATTERN.test(v.manualRate)) return issue('Escribe un número válido (máx. 4 decimales)');
    if (parseRate(v.manualRate) <= 0) issue('La tasa debe ser mayor que 0');
  });

export default function Settings() {
  const qc = useQueryClient();
  const { overview, rate, isLoading, isError, error, refetch } = useRate();
  const [page, setPage] = useState(1);

  // OJO: si la tasa automática no está disponible (503), el formulario debe seguir usable para poder definir una manual.
  const { register, handleSubmit, control, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(schema),
    values: overview
      ? { mode: overview.mode, manualRate: overview.manualRate != null ? String(overview.manualRate) : '' }
      : { mode: 'auto', manualRate: '' },
  });

  const mode = useWatch({ control, name: 'mode' });
  const manualInput = useWatch({ control, name: 'manualRate' }) ?? '';

  const autoRate = overview?.autoRate ?? null;
  const manualValue = mode === 'manual' && RATE_PATTERN.test(manualInput.trim()) ? parseRate(manualInput) : null;
  const diffPct = manualValue && autoRate ? ((manualValue - autoRate.usdToBs) / autoRate.usdToBs) * 100 : null;

  // ---- historial
  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ['rate', 'history', 'table', page],
    queryFn: () => ratesApi.history({ page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const { data: chartSource } = useQuery({
    queryKey: ['rate', 'history', 'chart'],
    queryFn: () => ratesApi.history({ page: 1, limit: 30 }),
  });

  const points = [...(chartSource?.rates ?? [])].reverse().map((r) => ({
    label: shortDate.format(new Date(r.fetchedAt)),
    usdToBs: r.usdToBs,
  }));

  // ---- mutaciones (invalidar ['rate'] refresca chip, inventario e historial a la vez)
  const saveMut = useMutation({
    mutationFn: (v) =>
      ratesApi.saveSettings(v.mode === 'manual' ? { mode: 'manual', manualRate: parseRate(v.manualRate) } : { mode: 'auto' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rate'] });
      toast.success('Configuración de tasa guardada');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const refreshMut = useMutation({
    mutationFn: ratesApi.refresh,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['rate'] });
      if (data.refreshed) toast.success('Tasa actualizada');
      else toast.info('La tasa ya se consultó hace menos de un minuto');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <>
      <PageHeader title="Configuración" subtitle="Tasa del dólar y su historial" />

      {isLoading ? (
        <div className="text-center py-5">
          <Spinner />
        </div>
      ) : (
        <>
          {isError && !overview && (
            <Alert variant="warning" className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span>
                {getErrorMessage(error)} Mientras tanto puedes definir una tasa manual aquí abajo.
              </span>
              <Button size="sm" variant="outline-warning" onClick={() => refetch()}>
                Reintentar
              </Button>
            </Alert>
          )}

          {rate?.stale && (
            <Alert variant="warning">
              No se pudo consultar la tasa oficial. Se está usando la última conocida ({formatDateTime(rate.fetchedAt)}).
            </Alert>
          )}

          <Row className="g-3 mb-3">
            {rate && (
              <Col lg={5}>
                <Card className="h-100">
                  <Card.Body className="d-flex flex-column">
                    <div className="text-body-secondary small mb-1">Tasa aplicada en tu tienda</div>
                    <div className="display-6 fw-semibold">Bs. {formatRate(rate.usdToBs)}</div>
                    <div className="text-body-secondary small mb-3">
                      por 1 USD · {sourceLabel(rate.source)}
                      {rate.fetchedAt && <> · {formatDateTime(rate.fetchedAt)}</>}
                    </div>

                    {autoRate && overview.mode === 'manual' && (
                      <div className="small mb-3">
                        Tasa automática de referencia: <strong>Bs. {formatRate(autoRate.usdToBs)}</strong>{' '}
                        <span className="text-body-secondary">({formatDateTime(autoRate.fetchedAt)})</span>
                      </div>
                    )}

                    <div className="mt-auto">
                      <Button variant="outline-primary" onClick={() => refreshMut.mutate()} disabled={refreshMut.isPending}>
                        {refreshMut.isPending ? <Spinner size="sm" className="me-2" /> : <i className="bi bi-arrow-repeat me-2" />}
                        Actualizar tasa automática
                      </Button>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            )}

            <Col lg={rate ? 7 : 12}>
              <Card className="h-100">
                <Card.Body>
                  <Card.Title as="h6" className="mb-3">
                    Modo de tasa
                  </Card.Title>

                  <form onSubmit={handleSubmit((v) => saveMut.mutate(v))} noValidate>
                    <div className="form-check mb-2">
                      <input className="form-check-input" type="radio" id="mode-auto" value="auto" {...register('mode')} />
                      <label className="form-check-label" htmlFor="mode-auto">
                        Automática
                        <div className="small text-body-secondary">Se consulta la tasa oficial y se actualiza sola.</div>
                      </label>
                    </div>

                    <div className="form-check mb-3">
                      <input className="form-check-input" type="radio" id="mode-manual" value="manual" {...register('mode')} />
                      <label className="form-check-label" htmlFor="mode-manual">
                        Manual
                        <div className="small text-body-secondary">Tú defines la tasa que usarán los precios y las ventas.</div>
                      </label>
                    </div>

                    {mode === 'manual' && (
                      <div className="ms-4 mb-3" style={{ maxWidth: 320 }}>
                        <FormField id="manual-rate" label="Tasa manual (Bs por 1 USD)" error={errors.manualRate?.message} className="mb-2">
                          <input
                            id="manual-rate"
                            inputMode="decimal"
                            placeholder="0,00"
                            className={`form-control${errors.manualRate ? ' is-invalid' : ''}`}
                            {...register('manualRate')}
                          />
                        </FormField>
                        {diffPct != null && (
                          <div className={`small ${Math.abs(diffPct) > 15 ? 'text-warning' : 'text-body-secondary'}`}>
                            Diferencia con la tasa automática: {pctFormatter.format(diffPct)} %
                            {Math.abs(diffPct) > 15 && ' · revisa que no haya un error de digitación'}
                          </div>
                        )}
                      </div>
                    )}

                    <Button type="submit" variant="primary" disabled={saveMut.isPending || !isDirty}>
                      {saveMut.isPending && <Spinner size="sm" className="me-2" />}
                      Guardar
                    </Button>
                  </form>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Card>
            <Card.Body>
              <Card.Title as="h6" className="mb-3">
                Historial de la tasa automática
              </Card.Title>

              {points.length >= 2 ? (
                <div className="mb-4" style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--bs-border-color)" />
                      <XAxis dataKey="label" tick={{ fill: 'var(--bs-secondary-color)', fontSize: 12 }} minTickGap={32} />
                      <YAxis
                        domain={['auto', 'auto']}
                        width={72}
                        tick={{ fill: 'var(--bs-secondary-color)', fontSize: 12 }}
                        tickFormatter={(v) => formatRate(v)}
                      />
                      <Tooltip
                        formatter={(v) => [`Bs. ${formatRate(v)}`, 'Tasa']}
                        contentStyle={{ background: 'var(--bs-body-bg)', border: '1px solid var(--bs-border-color)', borderRadius: 8 }}
                        labelStyle={{ color: 'var(--bs-body-color)' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="usdToBs"
                        stroke="var(--bs-primary)"
                        strokeWidth={2}
                        dot={points.length <= 12}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-body-secondary small">Aún no hay suficientes registros para dibujar el gráfico.</p>
              )}

              {historyLoading ? (
                <div className="text-center py-3">
                  <Spinner size="sm" />
                </div>
              ) : history?.rates.length ? (
                <>
                  <div className="table-responsive">
                    <table className="table st-table align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Fecha y hora</th>
                          <th className="text-end">Bs por 1 USD</th>
                          <th>Fuente</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.rates.map((r) => (
                          <tr key={r.id}>
                            <td>{formatDateTime(r.fetchedAt)}</td>
                            <td className="text-end fw-semibold">{formatRate(r.usdToBs)}</td>
                            <td>
                              <span className="badge text-bg-secondary">{sourceLabel(r.source)}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
                    <small className="text-body-secondary">{history.pagination.total} registros</small>
                    <Pager page={history.pagination.page} totalPages={history.pagination.totalPages} onChange={setPage} />
                  </div>
                </>
              ) : (
                <p className="text-body-secondary mb-0">Aún no hay registros.</p>
              )}
            </Card.Body>
          </Card>
        </>
      )}
    </>
  );
}
