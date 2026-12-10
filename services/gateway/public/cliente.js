const state = {
  token: sessionStorage.getItem('alquiler-token'),
  user: null,
  equipment: [],
  socket: null
};

const loginPanel = document.querySelector('#login-panel');
const dashboard = document.querySelector('#dashboard');
const loginForm = document.querySelector('#login-form');
const authMessage = document.querySelector('#auth-message');
const appMessage = document.querySelector('#app-message');
const equipmentGrid = document.querySelector('#equipment-grid');
const rentalsList = document.querySelector('#rentals-list');
const eventsList = document.querySelector('#events-list');
const rentalForm = document.querySelector('#rental-form');
const startDateInput = document.querySelector('#fecha-inicio');
const endDateInput = document.querySelector('#fecha-fin');
const rentalSubmit = document.querySelector('#rental-submit');
const estimate = document.querySelector('#estimate');
const connectionStatus = document.querySelector('#connection-status');

const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0
});

function showNotice(element, message, kind = 'info') {
  element.textContent = message;
  element.dataset.kind = kind;
}

function clearNotice(element) {
  element.textContent = '';
  delete element.dataset.kind;
}

function clearSession(message = '') {
  if (state.socket) {
    state.socket.disconnect();
    state.socket = null;
  }
  state.token = null;
  state.user = null;
  sessionStorage.removeItem('alquiler-token');
  dashboard.hidden = true;
  loginPanel.hidden = false;
  connectionStatus.textContent = 'Desconectado';
  connectionStatus.dataset.connected = 'false';
  if (message) showNotice(authMessage, message, 'error');
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = new Headers();
  if (state.token) headers.set('Authorization', `Bearer ${state.token}`);

  const options = { method, headers };
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    options.body = JSON.stringify(body);
  }

  const response = await fetch(path, options);
  let data = null;
  if (response.status !== 204) {
    const contentType = response.headers.get('content-type') || '';
    data = contentType.includes('application/json') ? await response.json() : await response.text();
  }

  if (!response.ok) {
    if (response.status === 401 && state.token) {
      clearSession('Tu sesión venció. Inicia sesión de nuevo.');
      throw new Error('Tu sesión venció. Inicia sesión de nuevo.');
    }
    const message = data && typeof data === 'object' && data.error
      ? data.error
      : `No se pudo completar la solicitud (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return data;
}

function localDate(value) {
  const date = new Date();
  date.setDate(date.getDate() + value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function dateAfter(value, days) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function initializeDates() {
  const today = localDate(0);
  startDateInput.min = today;
  startDateInput.value = today;
  endDateInput.min = dateAfter(today, 1);
  endDateInput.value = dateAfter(today, 1);
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Fecha no disponible'
    : date.toLocaleDateString('es-CO', { timeZone: 'UTC' });
}

function emptyState(message) {
  const element = document.createElement('p');
  element.className = 'empty-state';
  element.textContent = message;
  return element;
}

function makeEquipmentCard(equipment) {
  const card = document.createElement('article');
  card.className = 'equipment-card';

  const imageArea = document.createElement('div');
  const placeholder = document.createElement('div');
  placeholder.className = 'image-placeholder';
  placeholder.setAttribute('aria-hidden', 'true');
  placeholder.textContent = '+';
  imageArea.append(placeholder);

  if (typeof equipment.imagenUrl === 'string' && equipment.imagenUrl.startsWith('/uploads/')) {
    const image = document.createElement('img');
    image.className = 'equipment-image';
    image.src = equipment.imagenUrl;
    image.alt = `Imagen de ${equipment.nombre}`;
    image.loading = 'lazy';
    image.addEventListener('error', () => imageArea.replaceChildren(placeholder), { once: true });
    imageArea.replaceChildren(image);
  }

  const info = document.createElement('div');
  info.className = 'equipment-info';

  const title = document.createElement('h3');
  title.textContent = equipment.nombre;

  const description = document.createElement('p');
  description.className = 'equipment-description';
  description.textContent = equipment.descripcion || 'Equipo médico para apoyar el cuidado y la recuperación.';

  const meta = document.createElement('div');
  meta.className = 'equipment-meta';

  const price = document.createElement('span');
  price.className = 'equipment-price';
  price.textContent = `${currency.format(equipment.precioDia)} / día`;

  const stock = document.createElement('span');
  stock.className = 'stock-label';
  stock.textContent = equipment.stock > 0
    ? `${equipment.stock} ${equipment.stock === 1 ? 'unidad disponible' : 'unidades disponibles'}`
    : 'Agotado';
  meta.append(price, stock);

  const quantityLabel = document.createElement('label');
  quantityLabel.className = 'quantity-control';
  quantityLabel.textContent = 'Cantidad';

  const quantity = document.createElement('input');
  quantity.type = 'number';
  quantity.min = '0';
  quantity.max = String(equipment.stock);
  quantity.value = '0';
  quantity.step = '1';
  quantity.dataset.equipmentId = String(equipment.id);
  quantity.setAttribute('aria-label', `Cantidad de ${equipment.nombre}`);
  quantity.disabled = equipment.stock < 1;
  quantity.addEventListener('input', updateEstimate);
  quantityLabel.append(quantity);

  info.append(title, description, meta, quantityLabel);
  card.append(imageArea, info);
  return card;
}

function renderEquipment(equipment) {
  equipmentGrid.replaceChildren();
  if (equipment.length === 0) {
    equipmentGrid.append(emptyState('No hay equipos registrados en el catálogo.'));
    return;
  }
  for (const item of equipment) equipmentGrid.append(makeEquipmentCard(item));
}

function renderRentals(rentals) {
  rentalsList.replaceChildren();
  if (rentals.length === 0) {
    rentalsList.append(emptyState('Aún no tienes alquileres. Elige un equipo para crear tu primera solicitud.'));
    return;
  }

  for (const rental of rentals) {
    const card = document.createElement('article');
    card.className = 'rental-card';

    const content = document.createElement('div');
    const topline = document.createElement('div');
    topline.className = 'rental-topline';

    const title = document.createElement('h3');
    title.className = 'rental-title';
    title.textContent = `Solicitud #${rental.id}`;

    const status = document.createElement('span');
    status.className = 'status-badge';
    status.dataset.status = rental.estado;
    status.textContent = rental.estado;
    topline.append(title, status);

    const dates = document.createElement('p');
    dates.className = 'rental-details';
    dates.textContent = `${formatDate(rental.fechaInicio)} – ${formatDate(rental.fechaFin)}`;

    const items = document.createElement('p');
    items.className = 'rental-items';
    items.textContent = (rental.items || [])
      .map((item) => `${item.cantidad} × ${item.equipo.nombre}`)
      .join(' · ');

    content.append(topline, dates, items);

    const side = document.createElement('div');
    side.className = 'rental-side';
    const total = document.createElement('span');
    total.className = 'rental-total';
    total.textContent = currency.format(rental.total);
    side.append(total);

    if (rental.estado === 'PENDIENTE' || rental.estado === 'ACTIVO') {
      const cancel = document.createElement('button');
      cancel.className = 'button-cancel';
      cancel.type = 'button';
      cancel.textContent = 'Cancelar';
      cancel.setAttribute('aria-label', `Cancelar solicitud ${rental.id}`);
      cancel.addEventListener('click', () => cancelRental(rental.id, cancel));
      side.append(cancel);
    }

    card.append(content, side);
    rentalsList.append(card);
  }
}

function updateEstimate() {
  const quantities = [...equipmentGrid.querySelectorAll('input[data-equipment-id]')];
  const selected = quantities
    .map((input) => ({
      equipment: state.equipment.find((item) => item.id === Number(input.dataset.equipmentId)),
      quantity: Number(input.value)
    }))
    .filter((item) => item.equipment && Number.isInteger(item.quantity) && item.quantity > 0);

  if (selected.length === 0) {
    estimate.textContent = 'Elige cantidades para ver el estimado.';
    return;
  }

  const start = Date.parse(`${startDateInput.value}T00:00:00Z`);
  const end = Date.parse(`${endDateInput.value}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    estimate.textContent = 'Selecciona un rango de fechas válido.';
    return;
  }

  const days = Math.max(1, Math.ceil((end - start) / 86_400_000));
  const total = selected.reduce((sum, item) => {
    return sum + item.equipment.precioDia * item.quantity * days;
  }, 0);
  estimate.textContent = `Estimado para ${days} ${days === 1 ? 'día' : 'días'}: ${currency.format(total)}`;
}

async function loadWorkspaceData() {
  const [equipment, rentals] = await Promise.all([
    request('/api/equipos'),
    request('/api/alquileres')
  ]);
  if (!Array.isArray(equipment) || !Array.isArray(rentals)) {
    throw new Error('La API devolvió datos con un formato inesperado.');
  }
  state.equipment = equipment;
  renderEquipment(equipment);
  renderRentals(rentals);
  updateEstimate();
}

function addEvent(message) {
  const item = document.createElement('li');
  item.textContent = `${new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })} · ${message}`;
  eventsList.prepend(item);
  while (eventsList.children.length > 6) eventsList.lastElementChild.remove();
}

async function refreshAfterRealtimeEvent(message) {
  addEvent(message);
  try {
    await loadWorkspaceData();
  } catch (error) {
    showNotice(appMessage, `Llegó una actualización, pero no se pudo refrescar la pantalla: ${error.message}`, 'error');
  }
}

function connectRealtime() {
  if (state.socket) state.socket.disconnect();
  if (typeof window.io !== 'function') {
    connectionStatus.textContent = 'Actualizaciones en vivo no disponibles';
    connectionStatus.dataset.connected = 'false';
    return;
  }

  state.socket = window.io({ auth: { token: state.token } });
  state.socket.on('connect', () => {
    connectionStatus.textContent = 'Actualizaciones en vivo';
    connectionStatus.dataset.connected = 'true';
    addEvent('Conexión en tiempo real establecida.');
  });
  state.socket.on('disconnect', () => {
    connectionStatus.textContent = 'Sin conexión en tiempo real';
    connectionStatus.dataset.connected = 'false';
  });
  state.socket.on('connect_error', () => {
    connectionStatus.textContent = 'Actualizaciones en vivo no disponibles';
    connectionStatus.dataset.connected = 'false';
  });
  state.socket.on('alquiler:creado', (rental) => {
    void refreshAfterRealtimeEvent(`Nueva solicitud de alquiler #${rental.id}.`);
  });
  state.socket.on('alquiler:actualizado', (rental) => {
    void refreshAfterRealtimeEvent(`La solicitud #${rental.id} cambió a ${rental.estado}.`);
  });
}

async function showDashboard(user) {
  state.user = user;
  loginPanel.hidden = true;
  dashboard.hidden = false;
  document.querySelector('#user-name').textContent = user.nombre;
  document.querySelector('#user-role').textContent = user.rol === 'ADMIN'
    ? 'Administrador · puedes consultar todos los alquileres'
    : 'Cliente · aquí puedes consultar y gestionar tus solicitudes';
  document.querySelector('#rentals-title').textContent = user.rol === 'ADMIN'
    ? 'Alquileres del sistema'
    : 'Mis alquileres';
  clearNotice(authMessage);
  showNotice(appMessage, 'Cargando catálogo y alquileres…');

  try {
    await loadWorkspaceData();
    clearNotice(appMessage);
    connectRealtime();
  } catch (error) {
    showNotice(appMessage, `No se pudo cargar el panel: ${error.message}`, 'error');
  }
}

async function cancelRental(id, button) {
  if (!window.confirm(`¿Quieres cancelar la solicitud #${id}?`)) return;
  button.disabled = true;
  try {
    const rental = await request(`/api/alquileres/${id}`, { method: 'DELETE' });
    showNotice(appMessage, `La solicitud #${rental.id} fue cancelada y el stock quedó disponible.`, 'success');
    try {
      await loadWorkspaceData();
    } catch (error) {
      showNotice(appMessage, `Solicitud cancelada, pero no se pudo actualizar el panel: ${error.message}`, 'error');
    }
  } catch (error) {
    button.disabled = false;
    showNotice(appMessage, error.message, 'error');
  }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showNotice(authMessage, 'Verificando tus datos…');

  try {
    const formData = new FormData(loginForm);
    const result = await request('/api/auth/login', {
      method: 'POST',
      body: {
        email: formData.get('email'),
        password: formData.get('password')
      }
    });
    if (!result.token || !result.usuario) {
      throw new Error('La respuesta de inicio de sesión no contiene una sesión válida.');
    }
    state.token = result.token;
    sessionStorage.setItem('alquiler-token', result.token);
    eventsList.replaceChildren();
    await showDashboard(result.usuario);
  } catch (error) {
    showNotice(authMessage, error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

rentalForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const items = [...equipmentGrid.querySelectorAll('input[data-equipment-id]')]
    .map((input) => ({
      equipoId: Number(input.dataset.equipmentId),
      cantidad: Number(input.value)
    }))
    .filter((item) => item.cantidad > 0);

  if (items.length === 0) {
    showNotice(appMessage, 'Selecciona al menos un equipo y su cantidad.', 'error');
    return;
  }
  if (!startDateInput.value || !endDateInput.value || endDateInput.value <= startDateInput.value) {
    showNotice(appMessage, 'La fecha de devolución debe ser posterior a la fecha de inicio.', 'error');
    return;
  }

  rentalSubmit.disabled = true;
  showNotice(appMessage, 'Enviando solicitud de alquiler…');
  let rental;
  try {
    rental = await request('/api/alquileres', {
      method: 'POST',
      body: {
        fechaInicio: startDateInput.value,
        fechaFin: endDateInput.value,
        items
      }
    });
  } catch (error) {
    showNotice(appMessage, error.message, 'error');
    rentalSubmit.disabled = false;
    return;
  }

  for (const input of equipmentGrid.querySelectorAll('input[data-equipment-id]')) input.value = '0';
  updateEstimate();
  showNotice(appMessage, `Solicitud #${rental.id} creada correctamente.`, 'success');
  try {
    await loadWorkspaceData();
  } catch (error) {
    showNotice(appMessage, `Solicitud #${rental.id} creada, pero no se pudo refrescar el panel: ${error.message}`, 'error');
  } finally {
    rentalSubmit.disabled = false;
  }
});

startDateInput.addEventListener('change', () => {
  if (!startDateInput.value) {
    endDateInput.min = '';
    updateEstimate();
    return;
  }
  const minEndDate = dateAfter(startDateInput.value, 1);
  endDateInput.min = minEndDate;
  if (!endDateInput.value || endDateInput.value < minEndDate) endDateInput.value = minEndDate;
  updateEstimate();
});
endDateInput.addEventListener('change', updateEstimate);

document.querySelector('#logout-button').addEventListener('click', () => {
  clearSession();
  loginForm.reset();
  rentalsList.replaceChildren();
  equipmentGrid.replaceChildren();
  eventsList.replaceChildren();
  clearNotice(appMessage);
  showNotice(authMessage, 'Sesión cerrada.');
});

async function restoreSession() {
  initializeDates();
  updateEstimate();
  if (!state.token) return;

  try {
    const user = await request('/api/auth/me');
    await showDashboard(user);
  } catch (error) {
    if (!state.token) return;
    clearSession(error.message);
  }
}

void restoreSession();
