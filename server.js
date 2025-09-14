require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./src/config/db');
const authRoutes = require('./src/routes/auth');
const storeRoutes = require('./src/routes/stores');
const adminRoutes = require('./src/routes/admin');

const app = express();
app.use(cors());
app.use(express.json());

// connect to mongo
connectDB();

// routes
app.use('/api/auth', authRoutes);
app.use('/api/stores', storeRoutes);
app.use('/api/admin', adminRoutes);

app.get('/', (req, res) => res.send('Store Rating Backend is running'));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
