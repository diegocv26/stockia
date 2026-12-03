export const ROLE_LABELS = { admin: 'Administrador', seller: 'Vendedor' };

export const getInitials = (name = '') =>
  name.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('');

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' });

const moneyFormatter = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatUSD = (n) => (n == null ? '—' : `$${moneyFormatter.format(n)}`);
// Listo para la fase 3 (precio en Bs = USD × tasa del día)
export const formatBs = (n) => (n == null ? '—' : `Bs. ${moneyFormatter.format(n)}`);

const rateFormatter = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const formatRate = (n) => (n == null ? '—' : rateFormatter.format(n));

// Fechas en la zona horaria del negocio (America/Caracas), no la del navegador
const dateTimeFormatter = new Intl.DateTimeFormat('es-VE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Caracas',
});
export const formatDateTime = (iso) => (iso ? dateTimeFormatter.format(new Date(iso)) : '—');

/** USD -> Bs con la tasa dada, redondeado a 2 decimales (misma regla que usará el servidor en la fase 4). */
export const usdToBs = (usd, rate) => (usd == null || rate == null ? null : Math.round(usd * rate * 100) / 100);
