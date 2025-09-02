const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/users/profile
// @desc    Get current user profile
// @access  Private
router.get('/profile', auth, async (req, res) => {
  try {
    res.json({
      message: 'Profile retrieved successfully',
      status: 'success',
      data: {
        user: req.user
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      message: 'Server error while fetching profile',
      status: 'error'
    });
  }
});

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', auth, async (req, res) => {
  try {
    const updates = req.body || {};

    // Normalize location
    // Case 1: lat/lng provided -> set GeoJSON
    if (typeof updates.lat === 'number' && typeof updates.lng === 'number') {
      updates.location = { type: 'Point', coordinates: [updates.lng, updates.lat] };
      delete updates.lat; delete updates.lng;
    }

    // Case 2: location provided as string (e.g., "Alwar") -> store as address, do not touch GeoJSON
    if (typeof updates.location === 'string') {
      updates.address = updates.address || updates.location;
      delete updates.location;
    }

    // Case 3: location provided but malformed -> remove to avoid schema/geo errors
    if (updates.location && typeof updates.location === 'object') {
      const obj = updates.location;
      const isGeo = obj.type === 'Point' && Array.isArray(obj.coordinates) && obj.coordinates.length === 2 &&
        typeof obj.coordinates[0] === 'number' && typeof obj.coordinates[1] === 'number';
      if (!isGeo) {
        delete updates.location;
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true })
      .select('-password');

    res.json({
      message: 'Profile updated successfully',
      status: 'success',
      data: { user }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      message: 'Server error while updating profile',
      status: 'error'
    });
  }
});

// @route   GET /api/users/buddies
// @desc    Search for buddies by filters and optional geolocation
// @access  Private
router.get('/buddies', auth, async (req, res) => {
  try {
    const { sport, skillLevel, availability, page = 1, limit = 20 } = req.query;
    const lat = req.query.lat ? parseFloat(req.query.lat) : null;
    const lng = req.query.lng ? parseFloat(req.query.lng) : null;
    // default 25km, allow up to 100km
    const maxDistanceKm = req.query.maxDistance ? Math.min(parseFloat(req.query.maxDistance), 100) : 25;

    // Build search query
    const searchQuery = {
      _id: { $ne: req.user._id }
    };

    if (sport) searchQuery.sports = sport;
    if (skillLevel) searchQuery.skillLevel = skillLevel;
    if (availability) searchQuery.availability = availability;

    let buddies = [];
    let total = 0;

    const projection = 'name sports skillLevel availability location bio profilePicture isOnline lastSeen address';

    if (lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      // Geospatial search using $near (meters)
      const maxMeters = maxDistanceKm * 1000;
      searchQuery.location = {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: maxMeters
        }
      };
      buddies = await User.find(searchQuery)
        .select(projection)
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit));
      total = await User.countDocuments({ ...searchQuery, location: { $exists: true } });
      const toRad = (d) => (d * Math.PI) / 180;
      buddies = buddies.map(u => {
        let distanceKm = null;
        if (u.location && Array.isArray(u.location.coordinates)) {
          const [lng2, lat2] = u.location.coordinates;
          const R = 6371;
          const dLat = toRad(lat2 - lat);
          const dLng = toRad(lng2 - lng);
          const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(toRad(lat)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2) * Math.sin(dLng/2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          distanceKm = Math.round(R * c * 10) / 10;
        }
        return { ...u.toObject(), distanceKm };
      });
    } else {
      const skip = (parseInt(page) - 1) * parseInt(limit);
      buddies = await User.find(searchQuery)
        .select(projection)
        .sort({ name: 1 })
        .skip(skip)
        .limit(parseInt(limit));
      total = await User.countDocuments(searchQuery);
    }

    res.json({
      message: 'Buddies retrieved successfully',
      status: 'success',
      data: {
        buddies,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalBuddies: total,
          hasNextPage: (parseInt(page) * parseInt(limit)) < total,
          hasPrevPage: parseInt(page) > 1
        }
      }
    });

  } catch (error) {
    console.error('Search buddies error:', error);
    res.status(500).json({
      message: 'Server error while searching buddies',
      status: 'error'
    });
  }
});

// @route   GET /api/users/sports
// @desc    Get all available sports
// @access  Public
router.get('/sports', async (req, res) => {
  try {
    const sports = [
      'Cricket', 'Football', 'Basketball', 'Tennis', 'Badminton',
      'Volleyball', 'Hockey', 'Table Tennis', 'Swimming', 'Athletics',
      'Gym', 'Yoga', 'Running', 'Cycling', 'Other'
    ];

    res.json({
      message: 'Sports retrieved successfully',
      status: 'success',
      data: { sports }
    });
  } catch (error) {
    console.error('Get sports error:', error);
    res.status(500).json({
      message: 'Server error while fetching sports',
      status: 'error'
    });
  }
});

// @route   GET /api/users/:id
// @desc    Get user profile by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('name sports skillLevel availability location bio profilePicture isOnline lastSeen address');

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
        status: 'error'
      });
    }

    res.json({
      message: 'User profile retrieved successfully',
      status: 'success',
      data: { user }
    });

  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({
      message: 'Server error while fetching user profile',
      status: 'error'
    });
  }
});

module.exports = router;
