const express = require('express');
const router = express.Router();
const asyncHandler = require('express-async-handler');
const Store = require('../models/store');
const Rating = require('../models/rating');
const User = require('../models/user');
const { protect, authorize } = require('../middleware/auth');

// Create store (admin)
router.post('/', protect, authorize('admin'), asyncHandler(async (req, res) => {
  const { name, email, address, ownerId } = req.body;
  if (!name) return res.status(400).json({ message: 'Store name required' });
  const store = await Store.create({ name, email, address, ownerId });
  res.status(201).json(store);
}));

// List stores with search, address filter, sorting, pagination
router.get('/', protect, asyncHandler(async (req, res) => {
  // query params: q (name), address, sort (field:asc/desc), page, limit
  const { q, address, sort = 'createdAt:desc', page = 1, limit = 20 } = req.query;
  const filter = {};
  if (q) filter.name = { $regex: q, $options: 'i' };
  if (address) filter.address = { $regex: address, $options: 'i' };

  // build sort
  const [field, order] = sort.split(':');
  const sortObj = { [field]: order === 'asc' ? 1 : -1 };

  const skip = (Math.max(1, parseInt(page)) - 1) * Math.max(1, parseInt(limit));
  const stores = await Store.find(filter).sort(sortObj).skip(skip).limit(parseInt(limit));

  // For each store compute avg rating and user's rating (if user)
  const storeIds = stores.map(s => s._id);
  const ratings = await Rating.aggregate([
    { $match: { storeId: { $in: storeIds } } },
    { $group: { _id: '$storeId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);

  const ratingMap = {};
  ratings.forEach(r => ratingMap[r._id.toString()] = { avgRating: Number(r.avgRating.toFixed(2)), count: r.count });

  // find user's ratings for these stores
  const userRatings = await Rating.find({ storeId: { $in: storeIds }, userId: req.user._id }).select('storeId rating');

  const userRatingMap = {};
  userRatings.forEach(ur => userRatingMap[ur.storeId.toString()] = ur.rating);

  const result = stores.map(s => {
    const meta = ratingMap[s._id.toString()] || { avgRating: 0, count: 0 };
    return {
      id: s._id,
      name: s.name,
      email: s.email,
      address: s.address,
      overallRating: meta.avgRating,
      ratingsCount: meta.count,
      userRating: userRatingMap[s._id.toString()] || null
    };
  });

  res.json({ data: result, page: parseInt(page) });
}));

// Get store details with avg rating and list of ratings (public to authenticated)
router.get('/:id', protect, asyncHandler(async (req, res) => {
  const store = await Store.findById(req.params.id);
  if (!store) return res.status(404).json({ message: 'Store not found' });

  const agg = await Rating.aggregate([
    { $match: { storeId: store._id } },
    { $group: { _id: '$storeId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);

  const meta = agg[0] ? { avgRating: Number(agg[0].avgRating.toFixed(2)), count: agg[0].count } : { avgRating: 0, count: 0 };
  const userRating = await Rating.findOne({ storeId: store._id, userId: req.user._id });

  res.json({ store, overallRating: meta.avgRating, ratingsCount: meta.count, userRating: userRating ? userRating.rating : null });
}));

// Submit or update rating (normal user)
router.post('/:id/rate', protect, asyncHandler(async (req, res) => {
  const storeId = req.params.id;
  const { rating, comment } = req.body;
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ message: 'Rating must be 1 to 5' });

  const store = await Store.findById(storeId);
  if (!store) return res.status(404).json({ message: 'Store not found' });

  // upsert rating (unique userId+storeId enforced by index)
  const opts = { upsert: true, new: true, setDefaultsOnInsert: true };
  const updated = await Rating.findOneAndUpdate(
    { userId: req.user._id, storeId },
    { rating, comment },
    opts
  );

  // return updated avg
  const agg = await Rating.aggregate([
    { $match: { storeId: store._id } },
    { $group: { _id: '$storeId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  const meta = agg[0] ? { avgRating: Number(agg[0].avgRating.toFixed(2)), count: agg[0].count } : { avgRating: rating, count: 1 };
  res.json({ message: 'Rating saved', rating: updated, overallRating: meta.avgRating, ratingsCount: meta.count });
}));

// For store owners: list users who rated their store (owner only)
router.get('/:id/ratings', protect, asyncHandler(async (req, res) => {
  const store = await Store.findById(req.params.id);
  if (!store) return res.status(404).json({ message: 'Store not found' });

  // only owner or admin can view
  if (req.user.role !== 'admin' && (!store.ownerId || store.ownerId.toString() !== req.user._id.toString())) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const ratings = await Rating.find({ storeId: store._id }).populate('userId', 'name email address');
  const avg = await Rating.aggregate([
    { $match: { storeId: store._id } },
    { $group: { _id: '$storeId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  res.json({ store: { id: store._id, name: store.name }, ratings, overallRating: avg[0] ? Number(avg[0].avgRating.toFixed(2)) : 0 });
}));

module.exports = router;
