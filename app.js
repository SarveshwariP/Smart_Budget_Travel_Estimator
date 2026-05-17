// ===== STATE =====
const state = {
  currentUser: null,
  users: JSON.parse(localStorage.getItem('sbe_users') || '[]'),
  trips: JSON.parse(localStorage.getItem('sbe_trips') || '[]'),
  currentPlan: null,
  pendingCancelId: null,
};

// ===== PRICING DATA =====
const TRANSPORT_PRICES = {
  bus:    { budget: 300,  mid: 500,   luxury: 800   },
  train:  { budget: 600,  mid: 1200,  luxury: 2500  },
  flight: { budget: 3500, mid: 6000,  luxury: 12000 },
  car:    { budget: 1500, mid: 2500,  luxury: 5000  },
  bike:   { budget: 200,  mid: 400,   luxury: 700   },
};

const HOTEL_DATA = {
  budget: [
    { name: 'Comfort Inn', type: 'Budget Hotel', price: 800 },
    { name: 'City Lodge', type: 'Hostel', price: 500 },
    { name: 'Backpacker\'s Den', type: 'Dormitory', price: 350 },
  ],
  mid: [
    { name: 'Grand Stay Hotel', type: '3-Star Hotel', price: 2500 },
    { name: 'Urban Suites', type: 'Boutique Hotel', price: 3200 },
    { name: 'Comfort Plus', type: 'Business Hotel', price: 2800 },
  ],
  luxury: [
    { name: 'The Royal Palace', type: '5-Star Hotel', price: 12000 },
    { name: 'Prestige Towers', type: 'Luxury Suite', price: 18000 },
    { name: 'Elite Residences', type: 'Premium Resort', price: 22000 },
  ],
};

const RESTAURANT_DATA = {
  budget: [
    { name: 'Desi Dhaba', type: 'Local Eatery', price: 150 },
    { name: 'Street Bites', type: 'Street Food', price: 80 },
    { name: 'Thali House', type: 'Veg Restaurant', price: 120 },
  ],
  mid: [
    { name: 'Spice Garden', type: 'Multi-Cuisine', price: 500 },
    { name: 'The Bistro', type: 'Continental', price: 650 },
    { name: 'Flavours', type: 'Indian Cuisine', price: 450 },
  ],
  luxury: [
    { name: 'The Gourmet Table', type: 'Fine Dining', price: 2500 },
    { name: 'Sky Lounge', type: 'Rooftop Restaurant', price: 3500 },
    { name: 'Prestige Kitchen', type: 'Chef\'s Table', price: 4000 },
  ],
};

const FOOD_COST_PER_DAY = { budget: 300, mid: 800, luxury: 2500 };
const MISC_COST_PER_DAY = { budget: 200, mid: 500, luxury: 1500 };
const SIGHTSEEING_PER_DAY = { budget: 150, mid: 400, luxury: 1200 };

const TRANSPORT_LABELS = {
  bus: '🚌 Bus', train: '🚆 Train', flight: '✈️ Flight', car: '🚗 Car', bike: '🏍️ Bike'
};

// ===== UTILS =====
function saveUsers() { localStorage.setItem('sbe_users', JSON.stringify(state.users)); }
function saveTrips() { localStorage.setItem('sbe_trips', JSON.stringify(state.trips)); }

function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');
  window.scrollTo(0, 0);
}

function showModal(modalId) {
  document.getElementById('modal-' + modalId).classList.remove('hidden');
}

function hideModal(modalId) {
  document.getElementById('modal-' + modalId).classList.add('hidden');
}

function showToast(msg, duration = 3000) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), duration);
}

function formatCurrency(n) {
  return '₹' + n.toLocaleString('en-IN');
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// ===== AUTH =====
function login(email, password) {
  const user = state.users.find(u => u.email === email && u.password === password);
  if (!user) return false;
  state.currentUser = user;
  return true;
}

function signup(name, email, password) {
  if (state.users.find(u => u.email === email)) return false;
  const user = { id: generateId(), name, email, password };
  state.users.push(user);
  saveUsers();
  state.currentUser = user;
  return true;
}

function logout() {
  state.currentUser = null;
  state.currentPlan = null;
  showPage('auth');
  updateAuthUI();
}

function requireAuth() {
  if (!state.currentUser) {
    showModal('login-required');
    return false;
  }
  return true;
}

function updateAuthUI() {
  const name = state.currentUser ? state.currentUser.name : '';
  document.getElementById('nav-username').textContent = name;
  document.getElementById('nav-username-plan').textContent = name;
  document.getElementById('nav-username-results').textContent = name;
  document.getElementById('nav-username-trips').textContent = name;
  document.getElementById('hero-username').textContent = name.split(' ')[0];
}

// ===== DASHBOARD =====
function updateDashboard() {
  const userTrips = state.trips.filter(t => t.userId === state.currentUser?.id && t.status !== 'cancelled');
  const cities = [...new Set(userTrips.map(t => t.destination))];
  const totalSpent = userTrips.reduce((sum, t) => sum + t.totalCost, 0);

  document.getElementById('stat-trips').textContent = userTrips.length;
  document.getElementById('stat-cities').textContent = cities.length;
  document.getElementById('stat-spent').textContent = formatCurrency(totalSpent);

  // Recent trips (last 3)
  const recent = [...userTrips].reverse().slice(0, 3);
  const container = document.getElementById('recent-trips-list');

  if (recent.length === 0) {
    container.innerHTML = `<div class="empty-state"><span>🌍</span><p>No trips yet. Start planning!</p></div>`;
    return;
  }

  container.innerHTML = recent.map(t => `
    <div class="recent-trip-item">
      <div class="trip-info">
        <span class="trip-dest">📍 ${t.destination}</span>
        <span class="trip-meta">${t.days} days · ${t.people} people · ${TRANSPORT_LABELS[t.transport]}</span>
      </div>
      <div style="display:flex;align-items:center;gap:1rem;">
        <span style="font-weight:700;color:var(--primary)">${formatCurrency(t.totalCost)}</span>
        <span class="badge badge-${t.status}">${t.status}</span>
      </div>
    </div>
  `).join('');
}

// ===== TRIP ESTIMATION =====
function estimateBudget(destination, days, people, budgetLevel, transport) {
  const transportCostPerPerson = TRANSPORT_PRICES[transport][budgetLevel];
  const hotelCostPerNight = HOTEL_DATA[budgetLevel][0].price;
  const foodCostPerDay = FOOD_COST_PER_DAY[budgetLevel];
  const miscCostPerDay = MISC_COST_PER_DAY[budgetLevel];
  const sightseeingPerDay = SIGHTSEEING_PER_DAY[budgetLevel];

  const transportTotal = transportCostPerPerson * people * 2; // round trip
  const hotelTotal = hotelCostPerNight * days * Math.ceil(people / 2);
  const foodTotal = foodCostPerDay * days * people;
  const miscTotal = miscCostPerDay * days * people;
  const sightseeingTotal = sightseeingPerDay * days * people;
  const grandTotal = transportTotal + hotelTotal + foodTotal + miscTotal + sightseeingTotal;

  return {
    transportTotal,
    hotelTotal,
    foodTotal,
    miscTotal,
    sightseeingTotal,
    grandTotal,
    hotels: HOTEL_DATA[budgetLevel],
    restaurants: RESTAURANT_DATA[budgetLevel],
  };
}

// ===== RESULTS PAGE =====
function showResults(planData) {
  const { destination, days, people, budgetLevel, transport } = planData;
  const estimate = estimateBudget(destination, days, people, budgetLevel, transport);
  state.currentPlan = { ...planData, ...estimate };

  // Summary
  document.getElementById('results-subtitle').textContent =
    `${destination} · ${days} days · ${people} people · ${TRANSPORT_LABELS[transport]}`;
  document.getElementById('res-destination').textContent = destination;
  document.getElementById('res-days').textContent = days + ' days';
  document.getElementById('res-people').textContent = people + ' people';
  document.getElementById('res-transport').textContent = TRANSPORT_LABELS[transport];
  document.getElementById('res-total').textContent = formatCurrency(estimate.grandTotal);

  // Hotels
  document.getElementById('hotels-list').innerHTML = estimate.hotels.map(h => `
    <div class="hotel-item">
      <div>
        <div class="item-name">🏨 ${h.name}</div>
        <div class="item-detail">${h.type} · per night</div>
      </div>
      <span class="item-price">${formatCurrency(h.price)}/night</span>
    </div>
  `).join('');

  // Restaurants
  document.getElementById('restaurants-list').innerHTML = estimate.restaurants.map(r => `
    <div class="restaurant-item">
      <div>
        <div class="item-name">🍽️ ${r.name}</div>
        <div class="item-detail">${r.type} · per person/meal</div>
      </div>
      <span class="item-price">${formatCurrency(r.price)}/meal</span>
    </div>
  `).join('');

  // Cost Breakdown
  const budgetLabel = { budget: '🟢 Budget', mid: '🟡 Mid-Range', luxury: '🔴 Luxury' }[budgetLevel];
  document.getElementById('cost-breakdown-list').innerHTML = `
    <div class="cost-row">
      <span class="cost-row-label">${TRANSPORT_LABELS[transport]} Transport (${people} × 2 way)</span>
      <span class="cost-row-value">${formatCurrency(estimate.transportTotal)}</span>
    </div>
    <div class="cost-row">
      <span class="cost-row-label">🏨 Hotel (${days} nights · ${budgetLabel})</span>
      <span class="cost-row-value">${formatCurrency(estimate.hotelTotal)}</span>
    </div>
    <div class="cost-row">
      <span class="cost-row-label">🍽️ Food & Dining (${days} days × ${people} people)</span>
      <span class="cost-row-value">${formatCurrency(estimate.foodTotal)}</span>
    </div>
    <div class="cost-row">
      <span class="cost-row-label">🎡 Sightseeing & Activities</span>
      <span class="cost-row-value">${formatCurrency(estimate.sightseeingTotal)}</span>
    </div>
    <div class="cost-row">
      <span class="cost-row-label">🛍️ Miscellaneous & Shopping</span>
      <span class="cost-row-value">${formatCurrency(estimate.miscTotal)}</span>
    </div>
  `;

  document.getElementById('cost-grand-total').textContent = formatCurrency(estimate.grandTotal);

  showPage('results');
}

// ===== MY TRIPS =====
function renderTrips() {
  const userTrips = state.trips
    .filter(t => t.userId === state.currentUser?.id)
    .reverse();

  const container = document.getElementById('trips-list');

  if (userTrips.length === 0) {
    container.innerHTML = `<div class="empty-state"><span>🌍</span><p>No trips booked yet. Start planning!</p></div>`;
    return;
  }

  container.innerHTML = userTrips.map(t => `
    <div class="trip-card">
      <div class="trip-card-header">
        <div>
          <div class="trip-card-title">📍 ${t.destination}</div>
          <div class="trip-card-date">Booked on ${new Date(t.bookedAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}</div>
        </div>
        <span class="badge badge-${t.status}">${t.status}</span>
      </div>
      <div class="trip-card-details">
        <div class="trip-detail-item">
          <span class="trip-detail-label">Duration</span>
          <span class="trip-detail-value">📅 ${t.days} days</span>
        </div>
        <div class="trip-detail-item">
          <span class="trip-detail-label">People</span>
          <span class="trip-detail-value">👥 ${t.people}</span>
        </div>
        <div class="trip-detail-item">
          <span class="trip-detail-label">Transport</span>
          <span class="trip-detail-value">${TRANSPORT_LABELS[t.transport]}</span>
        </div>
        <div class="trip-detail-item">
          <span class="trip-detail-label">Budget</span>
          <span class="trip-detail-value">${{ budget:'🟢 Economy', mid:'🟡 Mid-Range', luxury:'🔴 Luxury' }[t.budgetLevel]}</span>
        </div>
      </div>
      <div class="trip-card-footer">
        <span class="trip-total">Total: ${formatCurrency(t.totalCost)}</span>
        ${t.status === 'confirmed' ? `<button class="btn btn-danger btn-sm" onclick="initCancelTrip('${t.id}')">Cancel Trip</button>` : ''}
      </div>
    </div>
  `).join('');
}

function initCancelTrip(tripId) {
  const trip = state.trips.find(t => t.id === tripId);
  if (!trip) return;
  state.pendingCancelId = tripId;
  document.getElementById('modal-cancel-text').textContent =
    `Are you sure you want to cancel your trip to ${trip.destination}? This cannot be undone.`;
  showModal('cancel-booking');
}

function confirmCancelTrip() {
  const trip = state.trips.find(t => t.id === state.pendingCancelId);
  if (trip) {
    trip.status = 'cancelled';
    saveTrips();
    renderTrips();
    updateDashboard();
    showToast('✅ Trip cancelled successfully.');
  }
  state.pendingCancelId = null;
  hideModal('cancel-booking');
}

// ===== NAVIGATION =====
function navigateTo(page) {
  if (!requireAuth()) return;

  if (page === 'dashboard') {
    updateDashboard();
    showPage('dashboard');
  } else if (page === 'plan') {
    showPage('plan');
  } else if (page === 'trips') {
    renderTrips();
    showPage('trips');
  }
}

// ===== EVENT LISTENERS =====

// Auth tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab + '-form').classList.add('active');
  });
});

// Login form
document.getElementById('login-form').addEventListener('submit', e => {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');

  if (!email || !password) {
    errEl.textContent = 'Please fill in all fields.';
    errEl.classList.remove('hidden');
    return;
  }

  if (login(email, password)) {
    errEl.classList.add('hidden');
    updateAuthUI();
    updateDashboard();
    showPage('dashboard');
    showToast('👋 Welcome back, ' + state.currentUser.name.split(' ')[0] + '!');
  } else {
    errEl.textContent = 'Invalid email or password. Try signing up first!';
    errEl.classList.remove('hidden');
  }
});

// Signup form
document.getElementById('signup-form').addEventListener('submit', e => {
  e.preventDefault();
  const name = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const errEl = document.getElementById('signup-error');

  if (!name || !email || !password) {
    errEl.textContent = 'Please fill in all fields.';
    errEl.classList.remove('hidden');
    return;
  }

  if (password.length < 4) {
    errEl.textContent = 'Password must be at least 4 characters.';
    errEl.classList.remove('hidden');
    return;
  }

  if (signup(name, email, password)) {
    errEl.classList.add('hidden');
    updateAuthUI();
    updateDashboard();
    showPage('dashboard');
    showToast('🎉 Account created! Welcome, ' + name.split(' ')[0] + '!');
  } else {
    errEl.textContent = 'Email already registered. Please login.';
    errEl.classList.remove('hidden');
  }
});

// Nav buttons (all pages)
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    navigateTo(btn.dataset.page);
  });
});

// Logout buttons
['logout-btn', 'logout-btn-plan', 'logout-btn-results', 'logout-btn-trips'].forEach(id => {
  document.getElementById(id).addEventListener('click', () => showModal('logout'));
});

// Hero plan button
document.getElementById('hero-plan-btn').addEventListener('click', () => navigateTo('plan'));

// Quick actions
document.getElementById('qa-plan').addEventListener('click', () => navigateTo('plan'));
document.getElementById('qa-trips').addEventListener('click', () => navigateTo('trips'));
document.getElementById('qa-budget').addEventListener('click', () => showModal('budget-tips'));

// Trips page plan button
document.getElementById('trips-plan-btn').addEventListener('click', () => navigateTo('plan'));

// Plan form
document.getElementById('plan-form').addEventListener('submit', e => {
  e.preventDefault();
  const destination = document.getElementById('destination').value.trim();
  const days = parseInt(document.getElementById('days').value);
  const people = parseInt(document.getElementById('people').value);
  const budgetLevel = document.getElementById('budget-level').value;
  const transportEl = document.querySelector('input[name="transport"]:checked');
  const errEl = document.getElementById('plan-error');

  if (!destination || !days || !people || !budgetLevel || !transportEl) {
    errEl.textContent = 'Please fill in all fields and select a transport mode.';
    errEl.classList.remove('hidden');
    return;
  }

  if (days < 1 || days > 30) {
    errEl.textContent = 'Days must be between 1 and 30.';
    errEl.classList.remove('hidden');
    return;
  }

  if (people < 1 || people > 20) {
    errEl.textContent = 'People must be between 1 and 20.';
    errEl.classList.remove('hidden');
    return;
  }

  errEl.classList.add('hidden');
  showResults({ destination, days, people, budgetLevel, transport: transportEl.value });
});

// Plan another trip buttons
document.getElementById('plan-another-btn').addEventListener('click', () => showModal('plan-another'));
document.getElementById('plan-another-btn2').addEventListener('click', () => showModal('plan-another'));

// Confirm booking button
document.getElementById('confirm-book-btn').addEventListener('click', () => {
  if (!state.currentPlan) return;
  const { destination, days, people, grandTotal } = state.currentPlan;
  document.getElementById('modal-confirm-text').textContent =
    `Book a ${days}-day trip to ${destination} for ${people} people? Estimated cost: ${formatCurrency(grandTotal)}.`;
  showModal('confirm-booking');
});

// ===== MODAL ACTIONS =====

// Login required modal
document.getElementById('modal-login-go').addEventListener('click', () => {
  hideModal('login-required');
  showPage('auth');
});

// Confirm booking
document.getElementById('modal-confirm-cancel').addEventListener('click', () => hideModal('confirm-booking'));
document.getElementById('modal-confirm-ok').addEventListener('click', () => {
  if (!state.currentPlan) return;
  const trip = {
    id: generateId(),
    userId: state.currentUser.id,
    destination: state.currentPlan.destination,
    days: state.currentPlan.days,
    people: state.currentPlan.people,
    budgetLevel: state.currentPlan.budgetLevel,
    transport: state.currentPlan.transport,
    totalCost: state.currentPlan.grandTotal,
    status: 'confirmed',
    bookedAt: new Date().toISOString(),
  };
  state.trips.push(trip);
  saveTrips();
  state.currentPlan = null;
  hideModal('confirm-booking');
  updateDashboard();
  renderTrips();
  showPage('trips');
  showToast('🎉 Trip booked successfully!');
});

// Cancel booking
document.getElementById('modal-cancel-no').addEventListener('click', () => hideModal('cancel-booking'));
document.getElementById('modal-cancel-yes').addEventListener('click', confirmCancelTrip);

// Plan another
document.getElementById('modal-plan-no').addEventListener('click', () => hideModal('plan-another'));
document.getElementById('modal-plan-yes').addEventListener('click', () => {
  hideModal('plan-another');
  state.currentPlan = null;
  document.getElementById('plan-form').reset();
  showPage('plan');
});

// Logout
document.getElementById('modal-logout-no').addEventListener('click', () => hideModal('logout'));
document.getElementById('modal-logout-yes').addEventListener('click', () => {
  hideModal('logout');
  logout();
  showToast('👋 Logged out successfully.');
});

// Budget tips
document.getElementById('modal-tips-close').addEventListener('click', () => hideModal('budget-tips'));

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) {
      overlay.classList.add('hidden');
    }
  });
});

// ===== INIT =====
// Show auth page on load (no auto-login for demo)
showPage('auth');
