require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');
const User = require('./src/models/user');
const Store = require('./src/models/store');
const bcrypt = require('bcryptjs');

const run = async () => {
  await connectDB();
  // create admin
  const existing = await User.findOne({ email: 'admin@example.com' });
  if (!existing) {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Admin@123', salt); // meets rules (has uppercase & special)
    const admin = await User.create({ name: 'System Administrator Example ABCD', email: 'admin@example.com', passwordHash: hash, address: 'HQ', role: 'admin' });
    console.log('Admin created:', admin.email);
  } else {
    console.log('Admin already exists');
  }

  // sample store
  const s = await Store.findOne({ name: 'Demo Store' });
  if (!s) {
    await Store.create({ name: 'Demo Store', email: 'store@example.com', address: 'Demo Address' });
    console.log('Demo Store created');
  } else {
    console.log('Demo Store exists');
  }

  process.exit(0);
};

run().catch(err => { console.error(err); process.exit(1); });
