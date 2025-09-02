const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
  fromUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  toUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sport: {
    type: String,
    required: true,
    enum: [
      'Cricket', 'Football', 'Basketball', 'Tennis', 'Badminton', 
      'Volleyball', 'Hockey', 'Table Tennis', 'Swimming', 'Athletics',
      'Gym', 'Yoga', 'Running', 'Cycling', 'Other'
    ]
  },
  message: {
    type: String,
    maxlength: [200, 'Message cannot exceed 200 characters'],
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined', 'cancelled'],
    default: 'pending'
  },
  scheduledDate: {
    type: Date,
    default: null
  },
  location: {
    type: String,
    default: ''
  },
  isRead: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Index for efficient queries
requestSchema.index({ fromUser: 1, toUser: 1, sport: 1 });
requestSchema.index({ toUser: 1, status: 1 });
requestSchema.index({ fromUser: 1, status: 1 });

// Prevent duplicate requests
requestSchema.index({ fromUser: 1, toUser: 1, sport: 1, status: 'pending' }, { unique: true });

module.exports = mongoose.model('Request', requestSchema);
