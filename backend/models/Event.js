const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },
  sport: {
    type: String,
    enum: [
      'Cricket', 'Football', 'Basketball', 'Tennis', 'Badminton',
      'Volleyball', 'Hockey', 'Table Tennis', 'Swimming', 'Athletics',
      'Gym', 'Yoga', 'Running', 'Cycling', 'Other'
    ],
    required: true
  },
  dateTime: {
    type: Date,
    required: true
  },
  // Optional textual address for display
  address: {
    type: String,
    trim: true,
    default: ''
  },
  // GeoJSON location for map and proximity search
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      default: [0, 0]
    }
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  attendees: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  capacity: {
    type: Number,
    default: 20,
    min: 1,
    max: 200
  },
  visibility: {
    type: String,
    enum: ['public', 'private'],
    default: 'public'
  }
}, { timestamps: true });

// Indexes
eventSchema.index({ location: '2dsphere' });
eventSchema.index({ sport: 1, dateTime: 1 });

module.exports = mongoose.model('Event', eventSchema);
