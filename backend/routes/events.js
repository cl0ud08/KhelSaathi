const express = require('express');
const { auth } = require('../middleware/auth');
const Event = require('../models/Event');

const router = express.Router();

// Create event
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, sport, dateTime, address, lat, lng, capacity, visibility } = req.body;
    const event = new Event({
      title,
      description,
      sport,
      dateTime,
      address: address || '',
      createdBy: req.user._id,
      capacity: capacity || 20,
      visibility: visibility || 'public',
      location: (typeof lat === 'number' && typeof lng === 'number')
        ? { type: 'Point', coordinates: [lng, lat] }
        : undefined,
    });
    await event.save();
    res.status(201).json({ status: 'success', data: { event } });
  } catch (e) {
    console.error('Create event error:', e);
    res.status(500).json({ status: 'error', message: 'Failed to create event' });
  }
});

// List events (optionally nearby)
router.get('/', auth, async (req, res) => {
  try {
    const { sport, page = 1, limit = 20 } = req.query;
    const lat = req.query.lat ? parseFloat(req.query.lat) : null;
    const lng = req.query.lng ? parseFloat(req.query.lng) : null;
    const maxDistanceKm = req.query.maxDistance ? Math.min(parseFloat(req.query.maxDistance), 100) : 25;

    const filter = {};
    if (sport) filter.sport = sport;

    let events = [];
    let total = 0;

    if (lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      const maxMeters = maxDistanceKm * 1000;
      filter.location = {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: maxMeters
        }
      };
      events = await Event.find(filter)
        .populate('createdBy', 'name')
        .limit(parseInt(limit))
        .skip((parseInt(page) - 1) * parseInt(limit));
      total = await Event.countDocuments({ ...filter, location: { $exists: true } });
      const toRad = (d) => (d * Math.PI) / 180;
      events = events.map(ev => {
        let distanceKm = null;
        if (ev.location && Array.isArray(ev.location.coordinates)) {
          const [lng2, lat2] = ev.location.coordinates;
          const R = 6371;
          const dLat = toRad(lat2 - lat);
          const dLng = toRad(lng2 - lng);
          const a = Math.sin(dLat/2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2) ** 2;
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          distanceKm = Math.round(R * c * 10) / 10;
        }
        return { ...ev.toObject(), distanceKm };
      });
    } else {
      const skip = (parseInt(page) - 1) * parseInt(limit);
      events = await Event.find(filter)
        .sort({ dateTime: 1 })
        .populate('createdBy', 'name')
        .skip(skip)
        .limit(parseInt(limit));
      total = await Event.countDocuments(filter);
    }

    res.json({
      status: 'success',
      data: {
        events,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          total,
          hasNextPage: (parseInt(page) * parseInt(limit)) < total,
          hasPrevPage: parseInt(page) > 1
        }
      }
    });
  } catch (e) {
    console.error('List events error:', e);
    res.status(500).json({ status: 'error', message: 'Failed to fetch events' });
  }
});

// RSVP join
router.post('/:id/join', auth, async (req, res) => {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ status: 'error', message: 'Event not found' });
    if (ev.attendees.includes(req.user._id)) {
      return res.json({ status: 'success', data: { event: ev } });
    }
    if (ev.attendees.length >= ev.capacity) {
      return res.status(400).json({ status: 'error', message: 'Event is full' });
    }
    ev.attendees.push(req.user._id);
    await ev.save();
    res.json({ status: 'success', data: { event: ev } });
  } catch (e) {
    console.error('Join event error:', e);
    res.status(500).json({ status: 'error', message: 'Failed to join event' });
  }
});

// RSVP leave
router.post('/:id/leave', auth, async (req, res) => {
  try {
    const ev = await Event.findById(req.params.id);
    if (!ev) return res.status(404).json({ status: 'error', message: 'Event not found' });
    ev.attendees = ev.attendees.filter(a => a.toString() !== req.user._id.toString());
    await ev.save();
    res.json({ status: 'success', data: { event: ev } });
  } catch (e) {
    console.error('Leave event error:', e);
    res.status(500).json({ status: 'error', message: 'Failed to leave event' });
  }
});

// My events (created or joined)
router.get('/mine/all', auth, async (req, res) => {
  try {
    const created = await Event.find({ createdBy: req.user._id }).sort({ dateTime: 1 });
    const joined = await Event.find({ attendees: req.user._id }).sort({ dateTime: 1 });
    res.json({ status: 'success', data: { created, joined } });
  } catch (e) {
    console.error('My events error:', e);
    res.status(500).json({ status: 'error', message: 'Failed to fetch my events' });
  }
});

module.exports = router;
