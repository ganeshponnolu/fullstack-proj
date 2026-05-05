const API_URL = 'http://localhost:3000/api';

// ==========================================
// STATE MANAGEMENT & AUTH
// ==========================================
let authToken = localStorage.getItem('tb_token') || null;
let currentUser = JSON.parse(localStorage.getItem('tb_user')) || null;

const setAuth = (token, user) => {
  authToken = token;
  currentUser = user;
  localStorage.setItem('tb_token', token);
  localStorage.setItem('tb_user', JSON.stringify(user));
};

const clearAuth = () => {
  authToken = null;
  currentUser = null;
  localStorage.removeItem('tb_token');
  localStorage.removeItem('tb_user');
};

const fetchWithAuth = async (endpoint, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {})
  };
  
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: { ...headers, ...options.headers }
  });
  
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong');
  }
  return data;
};

// ==========================================
// DOM ELEMENTS
// ==========================================

// Views
const authView = document.getElementById('auth-view');
const appView = document.getElementById('app');
const userView = document.getElementById('user-view');
const adminView = document.getElementById('admin-view');

// Auth Elements
const tabLogin = document.getElementById('tab-login');
const tabSignup = document.getElementById('tab-signup');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const loginError = document.getElementById('login-error');
const signupError = document.getElementById('signup-error');

// Navigation
const navUser = document.getElementById('nav-user');
const navAdmin = document.getElementById('nav-admin');
const navLogout = document.getElementById('nav-logout');
const userGreeting = document.getElementById('user-greeting');

// User View Elements
const userEventsList = document.getElementById('user-events-list');
const userBookingsTable = document.getElementById('user-bookings-table');

// Admin View Elements
const createEventForm = document.getElementById('create-event-form');
const adminBookingsTable = document.getElementById('admin-bookings-table');

// Booking Modal Elements
const bookingModal = document.getElementById('booking-modal');
const bookingForm = document.getElementById('booking-form');
const cancelBookingBtn = document.getElementById('cancel-booking-btn');
const modalEventTitle = document.getElementById('modal-event-title');
const modalEventPrice = document.getElementById('modal-event-price');
const bookEventId = document.getElementById('book-event-id');

// Error utils
const showError = (inputEl, errorId, message) => {
  inputEl.parentElement.classList.add('error');
  document.getElementById(errorId).textContent = message;
};
const clearError = (inputEl, errorId) => {
  inputEl.parentElement.classList.remove('error');
  document.getElementById(errorId).textContent = '';
};

// ==========================================
// AUTHENTICATION LOGIC
// ==========================================
const showApp = () => {
  authView.classList.remove('active');
  appView.style.display = 'block';
  userGreeting.textContent = `Hello, ${currentUser.name}`;
  switchView('user');
};

const showAuth = () => {
  appView.style.display = 'none';
  authView.classList.add('active');
};

// Tabs
tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabSignup.classList.remove('active');
  loginForm.classList.add('active');
  signupForm.classList.remove('active');
  loginError.textContent = '';
});

tabSignup.addEventListener('click', () => {
  tabSignup.classList.add('active');
  tabLogin.classList.remove('active');
  signupForm.classList.add('active');
  loginForm.classList.remove('active');
  signupError.textContent = '';
});

// Forms
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  
  try {
    const data = await fetchWithAuth('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setAuth(data.token, data.user);
    showApp();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

signupForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  signupError.textContent = '';
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;
  
  try {
    const data = await fetchWithAuth('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
    setAuth(data.token, data.user);
    showApp();
  } catch (err) {
    signupError.textContent = err.message;
  }
});

navLogout.addEventListener('click', () => {
  clearAuth();
  showAuth();
});

// ==========================================
// NAVIGATION LOGIC
// ==========================================
const switchView = (view) => {
  if (view === 'user') {
    navUser.classList.add('active');
    navAdmin.classList.remove('active');
    userView.classList.add('active');
    adminView.classList.remove('active');
    loadEvents();
    loadUserBookings();
  } else {
    navAdmin.classList.add('active');
    navUser.classList.remove('active');
    adminView.classList.add('active');
    userView.classList.remove('active');
    loadAdminBookings();
  }
};

navUser.addEventListener('click', () => switchView('user'));
navAdmin.addEventListener('click', () => switchView('admin'));

// ==========================================
// API LOGIC (EVENTS & BOOKINGS)
// ==========================================
let currentEvents = [];

const loadEvents = async () => {
  try {
    currentEvents = await fetchWithAuth('/events');
    renderUserEvents(currentEvents);
  } catch (err) {
    console.error(err);
    if(err.message.includes('token')) clearAuth(); showAuth();
  }
};

const loadUserBookings = async () => {
  try {
    const bookings = await fetchWithAuth('/bookings');
    // Filter bookings for current user locally or ideally backend should filter
    const myBookings = bookings.filter(b => b.userEmail === currentUser.email);
    renderUserBookings(myBookings, currentEvents);
  } catch (err) {
    console.error(err);
  }
};

const loadAdminBookings = async () => {
  try {
    const bookings = await fetchWithAuth('/bookings');
    currentEvents = await fetchWithAuth('/events');
    renderAdminBookings(bookings, currentEvents);
  } catch (err) {
    console.error(err);
  }
};

// ==========================================
// RENDERERS
// ==========================================
const formatDateTime = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

const renderUserEvents = (events) => {
  userEventsList.innerHTML = '';
  
  if (events.length === 0) {
    userEventsList.innerHTML = `<p class="empty-state" style="grid-column: 1 / -1">No events available right now.</p>`;
    return;
  }
  
  events.forEach(event => {
    const card = document.createElement('div');
    card.className = 'event-card';
    const isSoldOut = event.availableTickets <= 0;
    
    card.innerHTML = `
      <h3>${event.name}</h3>
      <p><strong>Dept:</strong> ${event.department}</p>
      <p><strong>Date:</strong> ${formatDateTime(event.date)}</p>
      <p><strong>Venue:</strong> ${event.venue}</p>
      <div class="price-tag">₹${event.price.toFixed(2)}</div>
      <div class="availability" style="color: ${isSoldOut ? 'var(--error-color)' : 'var(--accent-color)'}">
        ${isSoldOut ? 'Sold Out' : `${event.availableTickets} tickets available`}
      </div>
      <button class="btn btn-primary" onclick="window.openBookingModal('${event.id}')" ${isSoldOut ? 'disabled' : ''}>
        ${isSoldOut ? 'Sold Out' : 'Book Now'}
      </button>
    `;
    userEventsList.appendChild(card);
  });
};

const renderUserBookings = (bookings, events) => {
  userBookingsTable.innerHTML = '';
  if (bookings.length === 0) {
    userBookingsTable.innerHTML = `<tr><td colspan="3" class="empty-state">You haven't booked any tickets yet.</td></tr>`;
    return;
  }
  
  bookings.reverse().forEach(b => {
    const event = events.find(e => e.id === b.eventId);
    const eventName = event ? event.name : 'Unknown Event';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${eventName}</strong><br><small style="color: var(--text-muted)">For: ${b.userName}</small></td>
      <td>${b.tickets}</td>
      <td>₹${b.totalCost.toFixed(2)}</td>
    `;
    userBookingsTable.appendChild(tr);
  });
};

const renderAdminBookings = (bookings, events) => {
  adminBookingsTable.innerHTML = '';
  if (bookings.length === 0) {
    adminBookingsTable.innerHTML = `<tr><td colspan="5" class="empty-state">No bookings found.</td></tr>`;
    return;
  }
  
  bookings.reverse().forEach(b => {
    const event = events.find(e => e.id === b.eventId);
    const eventName = event ? event.name : 'Unknown Event';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${b.userName}</td>
      <td>${b.userEmail}</td>
      <td>${eventName}</td>
      <td>${b.tickets}</td>
      <td>₹${b.totalCost.toFixed(2)}</td>
    `;
    adminBookingsTable.appendChild(tr);
  });
};

// ==========================================
// ADMIN LOGIC (Create Event)
// ==========================================
createEventForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const name = document.getElementById('event-name').value.trim();
  const department = document.getElementById('event-dept').value.trim();
  const date = document.getElementById('event-date').value;
  const venue = document.getElementById('event-venue').value.trim();
  const price = document.getElementById('event-price').value;
  const totalTickets = document.getElementById('event-tickets').value;
  
  try {
    await fetchWithAuth('/events', {
      method: 'POST',
      body: JSON.stringify({ name, department, date, venue, price, totalTickets })
    });
    alert('Event created successfully!');
    createEventForm.reset();
    loadAdminBookings(); // Refresh admin view
  } catch (err) {
    alert("Error creating event: " + err.message);
  }
});

// ==========================================
// USER LOGIC (Book Event)
// ==========================================
window.openBookingModal = (eventId) => {
  const event = currentEvents.find(e => e.id === eventId);
  if (!event) return;
  
  bookEventId.value = event.id;
  modalEventTitle.textContent = event.name;
  modalEventPrice.textContent = `Price: ₹${event.price.toFixed(2)} | Available: ${event.availableTickets}`;
  
  bookingForm.reset();
  
  // Pre-fill user data
  document.getElementById('name').value = currentUser.name;
  document.getElementById('email').value = currentUser.email;
  
  clearError(document.getElementById('name'), 'name-error');
  clearError(document.getElementById('email'), 'email-error');
  clearError(document.getElementById('tickets'), 'tickets-error');
  
  bookingModal.classList.add('active');
};

cancelBookingBtn.addEventListener('click', () => {
  bookingModal.classList.remove('active');
});

bookingForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const eventId = bookEventId.value;
  const event = currentEvents.find(e => e.id === eventId);
  if (!event) return;
  
  const nameInput = document.getElementById('name');
  const emailInput = document.getElementById('email');
  const ticketsInput = document.getElementById('tickets');
  
  let isValid = true;
  const nameVal = nameInput.value.trim();
  if (!nameVal) { showError(nameInput, 'name-error', 'Required.'); isValid = false; } else { clearError(nameInput, 'name-error'); }
  
  const emailVal = emailInput.value.trim();
  if (!emailVal) { showError(emailInput, 'email-error', 'Required.'); isValid = false; } else { clearError(emailInput, 'email-error'); }
  
  const ticketsVal = parseInt(ticketsInput.value, 10);
  if (isNaN(ticketsVal) || ticketsVal <= 0) {
    showError(ticketsInput, 'tickets-error', 'Enter a valid number.'); isValid = false;
  } else if (ticketsVal > event.availableTickets) {
    showError(ticketsInput, 'tickets-error', `Only ${event.availableTickets} available.`); isValid = false;
  } else { clearError(ticketsInput, 'tickets-error'); }
  
  if (isValid) {
    try {
      const bkg = await fetchWithAuth('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          eventId,
          tickets: ticketsVal,
          userName: nameVal,
          userEmail: emailVal
        })
      });
      bookingModal.classList.remove('active');
      alert(`Successfully booked ${ticketsVal} ticket(s) for ${event.name}! Total: ₹${bkg.totalCost.toFixed(2)}`);
      loadEvents();
      loadUserBookings();
    } catch (err) {
      alert("Booking failed: " + err.message);
    }
  }
});

// ==========================================
// CHATBOT LOGIC
// ==========================================
const chatToggle = document.getElementById('chat-toggle');
const chatWindow = document.getElementById('chat-window');
const chatClose = document.getElementById('chat-close');
const chatClear = document.getElementById('chat-clear');
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');

let chatHasOpened = false;

const appendMessage = (text, sender) => {
  const msgDiv = document.createElement('div');
  msgDiv.className = `chat-msg ${sender}`;
  msgDiv.textContent = text;
  chatMessages.appendChild(msgDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
};

const showTypingIndicator = () => {
  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  indicator.id = 'typing-indicator';
  indicator.textContent = 'Assistant is typing...';
  chatMessages.appendChild(indicator);
  indicator.style.display = 'block';
  chatMessages.scrollTop = chatMessages.scrollHeight;
};

const hideTypingIndicator = () => {
  const indicator = document.getElementById('typing-indicator');
  if (indicator) indicator.remove();
};

const sendChatMessage = async () => {
  const message = chatInput.value.trim();
  if (!message) return;
  
  appendMessage(message, 'user');
  chatInput.value = '';
  
  showTypingIndicator();
  
  try {
    // Artificial delay to simulate human typing
    await new Promise(resolve => setTimeout(resolve, 800));
    
    // Move chat logic to frontend to bypass server restart issue
    const text = message.toLowerCase();
    let reply = "I'm not sure about that. Try asking about 'login', 'events', 'booking', or 'prices'.";

    if (text.includes('hello') || text.includes('hi ') || text.trim() === 'hi') {
      const userName = currentUser ? currentUser.name : '';
      reply = userName ? `Hello, ${userName}! Welcome to Event Booking. How can I assist you today?` : "Hello! Welcome to Event Booking. How can I assist you today?";
    } else if (text.includes('login') || text.includes('sign up') || text.includes('signup') || text.includes('register')) {
      reply = "To log in or sign up, use the form on the Welcome screen. If you already have an account, enter your credentials. Otherwise, switch to the Sign Up tab to create one!";
    } else if (text.includes('event') || text.includes('available')) {
      reply = "Once logged in, you can browse all available events on your User Portal dashboard. Click any event to see details.";
    } else if (text.includes('book') || text.includes('ticket')) {
      reply = "To book tickets, select an event from your User Portal and click 'Book Now'. Choose the number of tickets and confirm!";
    } else if (text.includes('price') || text.includes('cost')) {
      reply = "Ticket prices vary by event. You can see the price listed directly on the event card in the Browse Events section.";
    } else if (text.includes('logout') || text.includes('sign out')) {
      reply = "To log out, simply click the 'Logout' button located at the top right of the navigation bar.";
    }
    
    hideTypingIndicator();
    appendMessage(reply, 'bot');
  } catch (error) {
    hideTypingIndicator();
    appendMessage('Sorry, I am having trouble connecting to the server right now.', 'bot');
  }
};

chatToggle.addEventListener('click', () => {
  chatWindow.classList.toggle('active');
  if (chatWindow.classList.contains('active') && !chatHasOpened) {
    chatHasOpened = true;
    const greeting = currentUser ? `Hello, ${currentUser.name}! How can I assist you today?` : 'Hello! Welcome to Event Booking. How can I help you today?';
    setTimeout(() => appendMessage(greeting, 'bot'), 300);
  }
});

chatClose.addEventListener('click', () => {
  chatWindow.classList.remove('active');
});

chatClear.addEventListener('click', () => {
  chatMessages.innerHTML = '';
  chatHasOpened = false;
  chatWindow.classList.remove('active');
});

chatSend.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendChatMessage();
});

// ==========================================
// INIT
// ==========================================
if (authToken && currentUser) {
  showApp();
} else {
  showAuth();
}
