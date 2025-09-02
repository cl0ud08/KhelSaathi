const express = require('express');
const { body, validationResult } = require('express-validator');
const Request = require('../models/Request');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/requests
// @desc    Send a recruitment request
// @access  Private
router.post('/', [
  auth,
  body('toUser')
    .isMongoId()
    .withMessage('Valid user ID is required'),
  body('sport')
    .isIn([
      'Cricket', 'Football', 'Basketball', 'Tennis', 'Badminton', 
      'Volleyball', 'Hockey', 'Table Tennis', 'Swimming', 'Athletics',
      'Gym', 'Yoga', 'Running', 'Cycling', 'Other'
    ])
    .withMessage('Valid sport is required'),
  body('message')
    .optional()
    .isLength({ max: 200 })
    .withMessage('Message cannot exceed 200 characters'),
  body('scheduledDate')
    .optional()
    .isISO8601()
    .withMessage('Valid date format is required'),
  body('location')
    .optional()
    .trim()
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array(),
        status: 'error'
      });
    }

    const { toUser, sport, message, scheduledDate, location } = req.body;
    const fromUser = req.user._id;

    // Check if user is trying to send request to themselves
    if (fromUser.toString() === toUser) {
      return res.status(400).json({
        message: 'Cannot send request to yourself',
        status: 'error'
      });
    }

    // Check if target user exists
    const targetUser = await User.findById(toUser);
    if (!targetUser) {
      return res.status(404).json({
        message: 'Target user not found',
        status: 'error'
      });
    }

    // Check if target user plays the requested sport
    if (!targetUser.sports.includes(sport)) {
      return res.status(400).json({
        message: 'Target user does not play this sport',
        status: 'error'
      });
    }

    // Check if request already exists
    const existingRequest = await Request.findOne({
      fromUser,
      toUser,
      sport,
      status: 'pending'
    });

    if (existingRequest) {
      return res.status(400).json({
        message: 'Request already sent for this sport',
        status: 'error'
      });
    }

    // Create new request
    const request = new Request({
      fromUser,
      toUser,
      sport,
      message,
      scheduledDate,
      location
    });

    await request.save();

    // Populate user details for response
    await request.populate([
      { path: 'fromUser', select: 'name sports profilePicture' },
      { path: 'toUser', select: 'name sports profilePicture' }
    ]);

    res.status(201).json({
      message: 'Request sent successfully',
      status: 'success',
      data: {
        request
      }
    });

  } catch (error) {
    console.error('Send request error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        message: 'Request already exists',
        status: 'error'
      });
    }

    res.status(500).json({
      message: 'Server error while sending request',
      status: 'error'
    });
  }
});

// @route   GET /api/requests
// @desc    Get user's requests (incoming and outgoing)
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { type = 'all', status, page = 1, limit = 20 } = req.query;
    const userId = req.user._id;

    let query = {};
    let sortQuery = {};

    if (type === 'incoming') {
      query.toUser = userId;
    } else if (type === 'outgoing') {
      query.fromUser = userId;
    } else {
      // 'all' - get both incoming and outgoing
      query.$or = [{ toUser: userId }, { fromUser: userId }];
    }

    if (status) {
      query.status = status;
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get requests with pagination
    const requests = await Request.find(query)
      .populate([
        { path: 'fromUser', select: 'name sports profilePicture' },
        { path: 'toUser', select: 'name sports profilePicture' }
      ])
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Request.countDocuments(query);

    // Separate incoming and outgoing requests
    const incomingRequests = requests.filter(req => req.toUser._id.toString() === userId.toString());
    const outgoingRequests = requests.filter(req => req.fromUser._id.toString() === userId.toString());

    res.json({
      message: 'Requests retrieved successfully',
      status: 'success',
      data: {
        requests: type === 'all' ? { incoming: incomingRequests, outgoing: outgoingRequests } : requests,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalRequests: total,
          hasNextPage: skip + requests.length < total,
          hasPrevPage: parseInt(page) > 1
        }
      }
    });

  } catch (error) {
    console.error('Get requests error:', error);
    res.status(500).json({
      message: 'Server error while fetching requests',
      status: 'error'
    });
  }
});

// @route   PUT /api/requests/:id
// @desc    Update request status (accept/decline)
// @access  Private
router.put('/:id', [
  auth,
  body('status')
    .isIn(['accepted', 'declined', 'cancelled'])
    .withMessage('Valid status is required'),
  body('message')
    .optional()
    .isLength({ max: 200 })
    .withMessage('Message cannot exceed 200 characters')
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array(),
        status: 'error'
      });
    }

    const { status, message } = req.body;
    const requestId = req.params.id;
    const userId = req.user._id;

    // Find request
    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({
        message: 'Request not found',
        status: 'error'
      });
    }

    // Check if user has permission to update this request
    if (request.toUser.toString() !== userId.toString() && request.fromUser.toString() !== userId.toString()) {
      return res.status(403).json({
        message: 'Not authorized to update this request',
        status: 'error'
      });
    }

    // Update request
    request.status = status;
    if (message) {
      request.message = message;
    }

    await request.save();

    // Populate user details for response
    await request.populate([
      { path: 'fromUser', select: 'name sports profilePicture' },
      { path: 'toUser', select: 'name sports profilePicture' }
    ]);

    res.json({
      message: `Request ${status} successfully`,
      status: 'success',
      data: {
        request
      }
    });

  } catch (error) {
    console.error('Update request error:', error);
    res.status(500).json({
      message: 'Server error while updating request',
      status: 'error'
    });
  }
});

// @route   DELETE /api/requests/:id
// @desc    Cancel/delete a request
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  try {
    const requestId = req.params.id;
    const userId = req.user._id;

    // Find request
    const request = await Request.findById(requestId);
    if (!request) {
      return res.status(404).json({
        message: 'Request not found',
        status: 'error'
      });
    }

    // Check if user has permission to delete this request
    if (request.fromUser.toString() !== userId.toString()) {
      return res.status(403).json({
        message: 'Not authorized to delete this request',
        status: 'error'
      });
    }

    // Only allow deletion of pending requests
    if (request.status !== 'pending') {
      return res.status(400).json({
        message: 'Can only delete pending requests',
        status: 'error'
      });
    }

    await Request.findByIdAndDelete(requestId);

    res.json({
      message: 'Request deleted successfully',
      status: 'success'
    });

  } catch (error) {
    console.error('Delete request error:', error);
    res.status(500).json({
      message: 'Server error while deleting request',
      status: 'error'
    });
  }
});

module.exports = router;
