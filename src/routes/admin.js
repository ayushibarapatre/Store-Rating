const express = require('express');
const router = express.Router();
const asyncHandler = require('express-async-handler');
const User = require('../models/user');
const Store = require('../models/store');
const Rating = require('../models/rating');
const { protect, authorize } = require('../middleware/auth');

// admin only
router.use(protect);
router.use(authorize('admin'));

// dashboard totals
router.get('/dashboard', asyncHandler(async (req, res) => {
  const totalUsers = await User.countDocuments();
  const totalStores = await Store.countDocuments();
  const totalRatings = await Rating.countDocuments();
  res.json({ totalUsers, totalStores, totalRatings });
}));

// list users with optional filters and sorting
router.get('/users', asyncHandler(async (req, res) => {
  const { q, role, sort = 'createdAt:desc', page = 1, limit = 50 } = req.query;
  const filter = {};
  if (q) {
    filter.$or = [{ name: { $regex: q, $options: 'i' } }, { email: { $regex: q, $options: 'i' } }, { address: { $regex: q, $options: 'i' } }];
  }
  if (role) filter.role = role;

  const [field, order] = sort.split(':');
  const sortObj = { [field]: order === 'asc' ? 1 : -1 };

  const users = await User.find(filter).sort(sortObj).skip((page-1)*limit).limit(parseInt(limit)).select('-passwordHash');
  res.json({ users });
}));

// list stores
router.get('/stores', asyncHandler(async (req, res) => {
  const { q, sort = 'createdAt:desc', page = 1, limit = 50 } = req.query;
  const filter = {};
  if (q) filter.name = { $regex: q, $options: 'i' };

  const [field, order] = sort.split(':');
  const sortObj = { [field]: order === 'asc' ? 1 : -1 };

  const stores = await Store.find(filter).sort(sortObj).skip((page-1)*limit).limit(parseInt(limit));
  // attach avg rating
  const storeIds = stores.map(s => s._id);
  const ratings = await Rating.aggregate([
    { $match: { storeId: { $in: storeIds } } },
    { $group: { _id: '$storeId', avgRating: { $avg: '$rating' } } }
  ]);
  const ratingMap = {};
  ratings.forEach(r => ratingMap[r._id.toString()] = Number(r.avgRating.toFixed(2)));
  const data = stores.map(s => ({ id: s._id, name: s.name, email: s.email, address: s.address, rating: ratingMap[s._id.toString()] || 0 }));
  res.json({ stores: data });
}));

module.exports = router;
