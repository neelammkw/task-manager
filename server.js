// server.js - main entry
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || '';

// In-memory fallback for quick testing when Mongo not provided
const inMemory = { tasks: [], users: [] };

// Try connect to MongoDB and load models; otherwise we will create simple in-memory handlers
let dbConnected = false;
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    dbConnected = true;
    console.log('MongoDB connected');
    // require models to register schemas
    require('./models/Task');
    require('./models/User');
  })
  .catch(err => {
    console.warn('MongoDB connect failed or MONGO_URI not set - running with in-memory fallback.');
  });

// Simple middleware to forward to in-memory handlers if DB not connected for tasks & auth
// Mount routes with conditionals
const authRoutes = require('./routes/auth');
const tasksRoutes = require('./routes/tasks');

// If DB connected, regular routes work; otherwise we will create quick in-memory endpoints here
app.use('/api/auth', authRoutes);

if (dbConnected) {
  app.use('/api/tasks', tasksRoutes);
} else {
  // Basic in-memory tasks endpoints (not protected)
  app.get('/api/tasks', (req, res) => res.json(inMemory.tasks));
  app.post('/api/tasks', (req, res) => {
    const { title, description } = req.body;
    if (!title) return res.status(400).json({ message: 'Title required' });
    const newTask = { _id: String(Date.now()), title, description: description||'', status: 'Pending', createdAt: new Date().toISOString() };
    inMemory.tasks.unshift(newTask);
    res.status(201).json(newTask);
  });
  app.put('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    const { title, description, status } = req.body;
    const idx = inMemory.tasks.findIndex(t => t._id === id);
    if (idx === -1) return res.status(404).json({ message: 'Task not found' });
    inMemory.tasks[idx] = { ...inMemory.tasks[idx], title: title ?? inMemory.tasks[idx].title, description: description ?? inMemory.tasks[idx].description, status: status ?? inMemory.tasks[idx].status };
    res.json(inMemory.tasks[idx]);
  });
  app.delete('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    const idx = inMemory.tasks.findIndex(t => t._id === id);
    if (idx === -1) return res.status(404).json({ message: 'Task not found' });
    inMemory.tasks.splice(idx,1);
    res.json({ message: 'Deleted' });
  });
}

app.listen(PORT, () => console.log('Server started on port', PORT));
