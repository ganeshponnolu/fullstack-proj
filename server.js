import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const SECRET_KEY = 'super_secret_demo_key'; // For demo purposes

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Serve frontend files

// Helper functions for data
const readData = (filename) => {
  const filePath = path.join(__dirname, 'data', filename);
  if (!fs.existsSync(filePath)) return [];
  const data = fs.readFileSync(filePath, 'utf-8');
  return data ? JSON.parse(data) : [];
};

const writeData = (filename, data) => {
  const filePath = path.join(__dirname, 'data', filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
};

// Initialize default events if empty
let events = readData('events.json');
if (events.length === 0) {
  events = [
    {
      id: 'evt_1',
      name: 'Annual Tech Symposium',
      department: 'Computer Science',
      date: '2026-10-15T10:00',
      venue: 'Main Auditorium',
      price: 25.00,
      totalTickets: 100,
      availableTickets: 100
    }
  ];
  writeData('events.json', events);
}

// ----------------------------------------------------
// AUTHENTICATION ROUTES
// ----------------------------------------------------
app.post('/api/auth/signup', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const users = readData('users.json');
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ error: 'Email already exists.' });
  }

  const newUser = { id: 'usr_' + Date.now(), name, email, password };
  users.push(newUser);
  writeData('users.json', users);

  const token = jwt.sign({ id: newUser.id, email: newUser.email, name: newUser.name }, SECRET_KEY);
  res.json({ token, user: { name: newUser.name, email: newUser.email } });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const users = readData('users.json');
  
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, SECRET_KEY);
  res.json({ token, user: { name: user.name, email: user.email } });
});

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token.' });
    req.user = user;
    next();
  });
};

// ----------------------------------------------------
// EVENT ROUTES
// ----------------------------------------------------
app.get('/api/events', authenticateToken, (req, res) => {
  const events = readData('events.json');
  res.json(events);
});

app.post('/api/events', authenticateToken, (req, res) => {
  // Demo: Allow anyone with token to create event (Admin feature simulated)
  const { name, department, date, venue, price, totalTickets } = req.body;
  
  if (!name || !department || !date || !venue || price == null || !totalTickets) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const events = readData('events.json');
  const newEvent = {
    id: 'evt_' + Date.now(),
    name,
    department,
    date,
    venue,
    price: parseFloat(price),
    totalTickets: parseInt(totalTickets),
    availableTickets: parseInt(totalTickets)
  };
  
  events.push(newEvent);
  writeData('events.json', events);
  res.status(201).json(newEvent);
});

// ----------------------------------------------------
// BOOKING ROUTES
// ----------------------------------------------------
app.get('/api/bookings', authenticateToken, (req, res) => {
  const bookings = readData('bookings.json');
  res.json(bookings);
});

app.post('/api/bookings', authenticateToken, (req, res) => {
  const { eventId, tickets, userName, userEmail } = req.body;
  
  if (!eventId || !tickets || !userName || !userEmail) {
    return res.status(400).json({ error: 'Missing booking details.' });
  }

  const events = readData('events.json');
  const eventIndex = events.findIndex(e => e.id === eventId);
  
  if (eventIndex === -1) {
    return res.status(404).json({ error: 'Event not found.' });
  }

  const event = events[eventIndex];
  const ticketCount = parseInt(tickets);

  if (ticketCount <= 0 || ticketCount > event.availableTickets) {
    return res.status(400).json({ error: 'Invalid ticket count or not enough available.' });
  }

  // Deduct tickets
  events[eventIndex].availableTickets -= ticketCount;
  writeData('events.json', events);

  // Create booking
  const totalCost = ticketCount * event.price;
  const bookings = readData('bookings.json');
  
  const newBooking = {
    id: 'bkg_' + Date.now(),
    eventId: event.id,
    userId: req.user.id,
    userName,
    userEmail,
    tickets: ticketCount,
    totalCost
  };
  
  bookings.push(newBooking);
  writeData('bookings.json', bookings);

  res.status(201).json(newBooking);
});

// ----------------------------------------------------
// CHATBOT ROUTES
// ----------------------------------------------------
app.post('/api/chat', (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ reply: 'Please send a message.' });

  let userName = '';
  const authHeader = req.headers['authorization'];
  if (authHeader) {
    const token = authHeader.split(' ')[1];
    try {
      const user = jwt.verify(token, SECRET_KEY);
      userName = user.name;
    } catch (e) {
      // Ignore invalid token for chat
    }
  }

  const text = message.toLowerCase();
  let reply = "I'm not sure about that. Try asking about 'login', 'events', 'booking', or 'prices'.";

  if (text.includes('hello') || text.includes('hi ') || text.trim() === 'hi') {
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

  res.json({ reply });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
