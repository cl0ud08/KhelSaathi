import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, API_ENDPOINTS } from '../config/api';
import io from 'socket.io-client';

export default function ChatScreen() {
  const route = useRoute();
  const { chatId, otherUser } = route.params || {};
  const { user, token, getAuthHeaders } = useAuth();

  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [input, setInput] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const socketRef = useRef(null);

  const SOCKET_BASE_URL = useMemo(() => {
    // Derive server base from API_BASE_URL by removing trailing /api
    if (API_BASE_URL.endsWith('/api')) return API_BASE_URL.slice(0, -4);
    return API_BASE_URL;
  }, []);

  const otherUserId = otherUser?._id;

  const fetchMessages = useCallback(async (reset = false) => {
    if (!chatId) return;
    if (!reset && !hasMore) return;

    const targetPage = reset ? 1 : page;
    if (reset) setIsLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CHAT.MESSAGES(chatId)}?page=${targetPage}&limit=30`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load messages');

      const list = data?.data?.messages || [];
      setMessages(prev => reset ? list : [...prev, ...list]);
      setHasMore(list.length >= 30);
      if (reset) setPage(2); else setPage(targetPage + 1);
    } catch (e) {
      console.error('Messages load error:', e);
    } finally {
      if (reset) setIsLoading(false);
    }
  }, [API_BASE_URL, chatId, page, hasMore, getAuthHeaders]);

  useEffect(() => {
    fetchMessages(true);
  }, [chatId]);

  useEffect(() => {
    // Initialize socket
    const socket = io(SOCKET_BASE_URL, {
      transports: ['websocket'],
      auth: { token },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      // Optionally join the specific chat room if backend expects it
      if (chatId) socket.emit('chat:join', { chatId });
    });

    socket.on('chat:new_message', (payload) => {
      if (payload?.chatId === chatId) {
        setMessages(prev => [payload.message, ...prev]);
      }
    });

    return () => {
      if (chatId) socket.emit('chat:leave', { chatId });
      socket.disconnect();
    };
  }, [SOCKET_BASE_URL, token, chatId]);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (!otherUserId && !chatId) return;

    setIsSending(true);
    try {
      const body = chatId
        ? { chatId, message: trimmed }
        : { receiverId: otherUserId, message: trimmed };

      const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.CHAT.SEND_MESSAGE}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to send');

      const newMsg = data?.data?.message;
      if (newMsg) setMessages(prev => [newMsg, ...prev]);
      setInput('');

      // Emit optimistic event if server needs
      if (socketRef.current) {
        socketRef.current.emit('chat:client_sent', { chatId: newMsg?.chatId || chatId });
      }
    } catch (e) {
      console.error('Send message error:', e);
    } finally {
      setIsSending(false);
    }
  };

  const renderItem = ({ item }) => {
    const isMine = item?.sender?._id === user?._id;
    return (
      <View style={[styles.bubbleRow, isMine ? styles.right : styles.left]}>
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
          <Text style={[styles.msgText, isMine && styles.msgTextMine]}>{item?.message}</Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient colors={["#1e40af", "#3b82f6"]} style={styles.header}>
        <Text style={styles.headerTitle}>{otherUser?.name || 'Chat'}</Text>
      </LinearGradient>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#3b82f6" />
        </View>
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(item) => item?._id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          inverted
          onEndReached={() => fetchMessages(false)}
          onEndReachedThreshold={0.2}
        />
      )}

      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          placeholder="Type a message"
          placeholderTextColor="#9ca3af"
          value={input}
          onChangeText={setInput}
          multiline
        />
        <TouchableOpacity
          style={[styles.sendBtn, (isSending || !input.trim()) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={isSending || !input.trim()}
        >
          {isSending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="send" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { paddingTop: 60, paddingBottom: 16, paddingHorizontal: 24 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 12, paddingVertical: 12 },
  bubbleRow: { marginBottom: 10, flexDirection: 'row' },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  bubbleMine: { backgroundColor: '#2563eb', borderTopRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#e5e7eb', borderTopLeftRadius: 4 },
  msgText: { color: '#111827', fontSize: 15 },
  msgTextMine: { color: '#fff' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb', gap: 8 },
  input: { flex: 1, minHeight: 40, maxHeight: 120, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f9fafb', borderRadius: 12, color: '#111827' },
  sendBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { backgroundColor: '#93c5fd' },
});
