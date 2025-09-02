const express = require('express');
const { body, validationResult } = require('express-validator');
const { Message, Chat } = require('../models/Chat');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/chat/message
// @desc    Send a message
// @access  Private
router.post('/message', [
  auth,
  body('receiver')
    .isMongoId()
    .withMessage('Valid receiver ID is required'),
  body('message')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Message must be between 1 and 500 characters'),
  body('messageType')
    .optional()
    .isIn(['text', 'image', 'location'])
    .withMessage('Invalid message type')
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

    const { receiver, message, messageType = 'text' } = req.body;
    const sender = req.user._id;

    // Check if user is trying to send message to themselves
    if (sender.toString() === receiver) {
      return res.status(400).json({
        message: 'Cannot send message to yourself',
        status: 'error'
      });
    }

    // Check if receiver exists
    const receiverUser = await User.findById(receiver);
    if (!receiverUser) {
      return res.status(404).json({
        message: 'Receiver not found',
        status: 'error'
      });
    }

    // Find or create chat between users
    let chat = await Chat.findOne({
      participants: { $all: [sender, receiver] }
    });

    if (!chat) {
      chat = new Chat({
        participants: [sender, receiver]
      });
      await chat.save();
    }

    // Create new message
    const newMessage = new Message({
      sender,
      receiver,
      message,
      messageType
    });

    await newMessage.save();

    // Update chat with last message and unread count
    chat.lastMessage = newMessage._id;
    chat.unreadCount += 1;
    await chat.save();

    // Populate message details for response
    await newMessage.populate([
      { path: 'sender', select: 'name profilePicture' },
      { path: 'receiver', select: 'name profilePicture' }
    ]);

    res.status(201).json({
      message: 'Message sent successfully',
      status: 'success',
      data: {
        message: newMessage
      }
    });

  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      message: 'Server error while sending message',
      status: 'error'
    });
  }
});

// @route   GET /api/chat/conversations
// @desc    Get user's chat conversations
// @access  Private
router.get('/conversations', auth, async (req, res) => {
  try {
    const userId = req.user._id;
    const { page = 1, limit = 20 } = req.query;

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Find chats where user is a participant
    const chats = await Chat.find({
      participants: userId,
      isActive: true
    })
    .populate([
      { path: 'participants', select: 'name profilePicture isOnline lastSeen' },
      { path: 'lastMessage', select: 'message messageType createdAt' }
    ])
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Chat.countDocuments({
      participants: userId,
      isActive: true
    });

    // Format conversations to show other user's info
    const conversations = chats.map(chat => {
      const otherParticipant = chat.participants.find(p => p._id.toString() !== userId.toString());
      return {
        chatId: chat._id,
        otherUser: otherParticipant,
        lastMessage: chat.lastMessage,
        unreadCount: chat.unreadCount,
        updatedAt: chat.updatedAt
      };
    });

    res.json({
      message: 'Conversations retrieved successfully',
      status: 'success',
      data: {
        conversations,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalConversations: total,
          hasNextPage: skip + conversations.length < total,
          hasPrevPage: parseInt(page) > 1
        }
      }
    });

  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({
      message: 'Server error while fetching conversations',
      status: 'error'
    });
  }
});

// @route   GET /api/chat/messages/:chatId
// @desc    Get messages for a specific chat
// @access  Private
router.get('/messages/:chatId', auth, async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user._id;
    const { page = 1, limit = 50 } = req.query;

    // Verify user is part of this chat
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.participants.includes(userId)) {
      return res.status(404).json({
        message: 'Chat not found',
        status: 'error'
      });
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get messages for this chat
    const messages = await Message.find({
      $or: [
        { sender: userId, receiver: { $in: chat.participants.filter(p => p.toString() !== userId.toString()) } },
        { receiver: userId, sender: { $in: chat.participants.filter(p => p.toString() !== userId.toString()) } }
      ]
    })
    .populate([
      { path: 'sender', select: 'name profilePicture' },
      { path: 'receiver', select: 'name profilePicture' }
    ])
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Message.countDocuments({
      $or: [
        { sender: userId, receiver: { $in: chat.participants.filter(p => p.toString() !== userId.toString()) } },
        { receiver: userId, sender: { $in: chat.participants.filter(p => p.toString() !== userId.toString()) } }
      ]
    });

    // Mark messages as read
    await Message.updateMany(
      {
        receiver: userId,
        sender: { $in: chat.participants.filter(p => p.toString() !== userId.toString()) },
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    // Update chat unread count
    chat.unreadCount = 0;
    await chat.save();

    res.json({
      message: 'Messages retrieved successfully',
      status: 'success',
      data: {
        messages: messages.reverse(), // Show oldest first
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalMessages: total,
          hasNextPage: skip + messages.length < total,
          hasPrevPage: parseInt(page) > 1
        }
      }
    });

  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({
      message: 'Server error while fetching messages',
      status: 'error'
    });
  }
});

// @route   PUT /api/chat/messages/:messageId/read
// @desc    Mark a message as read
// @access  Private
router.put('/messages/:messageId/read', auth, async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        message: 'Message not found',
        status: 'error'
      });
    }

    // Check if user is the receiver
    if (message.receiver.toString() !== userId.toString()) {
      return res.status(403).json({
        message: 'Not authorized to mark this message as read',
        status: 'error'
      });
    }

    // Mark as read
    message.isRead = true;
    message.readAt = new Date();
    await message.save();

    res.json({
      message: 'Message marked as read',
      status: 'success'
    });

  } catch (error) {
    console.error('Mark message as read error:', error);
    res.status(500).json({
      message: 'Server error while marking message as read',
      status: 'error'
    });
  }
});

// @route   DELETE /api/chat/conversations/:chatId
// @desc    Delete a chat conversation
// @access  Private
router.delete('/conversations/:chatId', auth, async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user._id;

    const chat = await Chat.findById(chatId);
    if (!chat || !chat.participants.includes(userId)) {
      return res.status(404).json({
        message: 'Chat not found',
        status: 'error'
      });
    }

    // Mark chat as inactive
    chat.isActive = false;
    await chat.save();

    res.json({
      message: 'Chat deleted successfully',
      status: 'success'
    });

  } catch (error) {
    console.error('Delete chat error:', error);
    res.status(500).json({
      message: 'Server error while deleting chat',
      status: 'error'
    });
  }
});

module.exports = router;
