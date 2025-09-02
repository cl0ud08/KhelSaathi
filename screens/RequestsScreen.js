import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';

export default function RequestsScreen() {
  const navigation = useNavigation();
  const { getAuthHeaders } = useAuth();
  
  const [activeTab, setActiveTab] = useState('incoming');
  const [requests, setRequests] = useState({
    incoming: [],
    outgoing: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/requests?type=all`, {
        headers: getAuthHeaders(),
      });

      if (response.ok) {
        const data = await response.json();
        setRequests({
          incoming: data.data.requests.incoming || [],
          outgoing: data.data.requests.outgoing || [],
        });
      } else {
        throw new Error('Failed to fetch requests');
      }
    } catch (error) {
      console.error('Error fetching requests:', error);
      Alert.alert('Error', 'Failed to fetch requests. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRequests();
    setRefreshing(false);
  };

  const handleRequestAction = (request, action) => {
    setSelectedRequest(request);
    setShowRequestModal(true);
  };

  const updateRequestStatus = async (status) => {
    if (!selectedRequest) return;

    setIsUpdating(true);
    try {
      const response = await fetch(`${API_BASE_URL}/requests/${selectedRequest._id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });

      if (response.ok) {
        // Update local state
        setRequests(prev => ({
          ...prev,
          incoming: prev.incoming.map(req => 
            req._id === selectedRequest._id 
              ? { ...req, status }
              : req
          ),
        }));

        setShowRequestModal(false);
        setSelectedRequest(null);
        
        Alert.alert(
          'Success!',
          `Request ${status} successfully!`,
          [{ text: 'OK' }]
        );
      } else {
        const data = await response.json();
        throw new Error(data.message || 'Failed to update request');
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to update request');
    } finally {
      setIsUpdating(false);
    }
  };

  const deleteRequest = async () => {
    if (!selectedRequest) return;

    Alert.alert(
      'Delete Request',
      'Are you sure you want to delete this request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsUpdating(true);
            try {
              const response = await fetch(`${API_BASE_URL}/requests/${selectedRequest._id}`, {
                method: 'DELETE',
                headers: getAuthHeaders(),
              });

              if (response.ok) {
                // Remove from local state
                setRequests(prev => ({
                  ...prev,
                  outgoing: prev.outgoing.filter(req => req._id !== selectedRequest._id),
                }));

                setShowRequestModal(false);
                setSelectedRequest(null);
                
                Alert.alert('Success!', 'Request deleted successfully!', [{ text: 'OK' }]);
              } else {
                const data = await response.json();
                throw new Error(data.message || 'Failed to delete request');
              }
            } catch (error) {
              Alert.alert('Error', error.message || 'Failed to delete request');
            } finally {
              setIsUpdating(false);
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending':
        return '#f59e0b';
      case 'accepted':
        return '#10b981';
      case 'declined':
        return '#ef4444';
      case 'cancelled':
        return '#6b7280';
      default:
        return '#6b7280';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending':
        return 'time';
      case 'accepted':
        return 'checkmark-circle';
      case 'declined':
        return 'close-circle';
      case 'cancelled':
        return 'close';
      default:
        return 'help-circle';
    }
  };

  const getSportIcon = (sport) => {
    const sportIcons = {
      'Cricket': 'baseball',
      'Football': 'football',
      'Basketball': 'basketball',
      'Tennis': 'tennisball',
      'Badminton': 'tennisball',
      'Volleyball': 'football',
      'Hockey': 'football',
      'Table Tennis': 'tennisball',
      'Swimming': 'water',
      'Athletics': 'fitness',
      'Gym': 'fitness',
      'Yoga': 'fitness',
      'Running': 'fitness',
      'Cycling': 'bicycle',
      'Other': 'football',
    };
    return sportIcons[sport] || 'football';
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const renderRequestCard = ({ item: request, type }) => (
    <TouchableOpacity
      style={styles.requestCard}
      onPress={() => handleRequestAction(request, type)}
      activeOpacity={0.8}
    >
      <View style={styles.requestHeader}>
        <View style={styles.userInfo}>
          <View style={styles.userAvatar}>
            <Ionicons
              name={getSportIcon(request.sport)}
              size={20}
              color="#3b82f6"
            />
          </View>
          
          <View style={styles.userDetails}>
            <Text style={styles.userName}>
              {type === 'incoming' ? request.fromUser.name : request.toUser.name}
            </Text>
            <Text style={styles.sportText}>{request.sport}</Text>
          </View>
        </View>
        
        <View style={styles.statusContainer}>
          <View style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(request.status) }
          ]}>
            <Ionicons
              name={getStatusIcon(request.status)}
              size={14}
              color="#ffffff"
            />
            <Text style={styles.statusText}>{request.status}</Text>
          </View>
        </View>
      </View>
      
      {request.message && (
        <Text style={styles.requestMessage} numberOfLines={2}>
          {request.message}
        </Text>
      )}
      
      <View style={styles.requestMeta}>
        <View style={styles.metaItem}>
          <Ionicons name="calendar" size={14} color="#6b7280" />
          <Text style={styles.metaText}>
            {formatDate(request.createdAt)}
          </Text>
        </View>
        
        {request.location && (
          <View style={styles.metaItem}>
            <Ionicons name="location" size={14} color="#6b7280" />
            <Text style={styles.metaText}>{request.location}</Text>
          </View>
        )}
        
        {request.scheduledDate && (
          <View style={styles.metaItem}>
            <Ionicons name="time" size={14} color="#6b7280" />
            <Text style={styles.metaText}>
              {formatDate(request.scheduledDate)}
            </Text>
          </View>
        )}
      </View>
      
      {type === 'incoming' && request.status === 'pending' && (
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.actionButton, styles.acceptButton]}
            onPress={() => handleRequestAction(request, 'incoming')}
          >
            <Ionicons name="checkmark" size={16} color="#ffffff" />
            <Text style={styles.actionButtonText}>Accept</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.actionButton, styles.declineButton]}
            onPress={() => handleRequestAction(request, 'incoming')}
          >
            <Ionicons name="close" size={16} color="#ffffff" />
            <Text style={styles.actionButtonText}>Decline</Text>
          </TouchableOpacity>
        </View>
      )}
      
      {type === 'outgoing' && request.status === 'pending' && (
        <TouchableOpacity
          style={[styles.actionButton, styles.cancelButton]}
          onPress={() => handleRequestAction(request, 'outgoing')}
        >
          <Ionicons name="close" size={16} color="#ffffff" />
          <Text style={styles.actionButtonText}>Cancel</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  const currentRequests = requests[activeTab] || [];

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient
        colors={['#1e40af', '#3b82f6']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Requests</Text>
          <View style={styles.headerStats}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {requests.incoming.filter(r => r.status === 'pending').length}
              </Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'incoming' && styles.activeTab]}
          onPress={() => setActiveTab('incoming')}
        >
          <Text style={[styles.tabText, activeTab === 'incoming' && styles.activeTabText]}>
            Incoming ({requests.incoming.length})
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'outgoing' && styles.activeTab]}
          onPress={() => setActiveTab('outgoing')}
        >
          <Text style={[styles.tabText, activeTab === 'outgoing' && styles.activeTabText]}>
            Outgoing ({requests.outgoing.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Requests List */}
      <FlatList
        data={currentRequests}
        renderItem={({ item }) => renderRequestCard({ item, type: activeTab })}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {isLoading ? (
              <ActivityIndicator size="large" color="#3b82f6" />
            ) : (
              <>
                <Ionicons name="mail-outline" size={64} color="#9ca3af" />
                <Text style={styles.emptyStateTitle}>
                  No {activeTab} requests
                </Text>
                <Text style={styles.emptyStateText}>
                  {activeTab === 'incoming' 
                    ? 'You haven\'t received any requests yet'
                    : 'You haven\'t sent any requests yet'
                  }
                </Text>
                {activeTab === 'outgoing' && (
                  <TouchableOpacity
                    style={styles.emptyStateButton}
                    onPress={() => navigation.navigate('Recruit')}
                  >
                    <Text style={styles.emptyStateButtonText}>Find Buddies</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        }
      />

      {/* Request Action Modal */}
      <Modal
        visible={showRequestModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowRequestModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {activeTab === 'incoming' ? 'Respond to Request' : 'Request Details'}
              </Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowRequestModal(false)}
              >
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {selectedRequest && (
                <>
                  <View style={styles.modalUserInfo}>
                    <View style={styles.modalUserAvatar}>
                      <Ionicons
                        name={getSportIcon(selectedRequest.sport)}
                        size={32}
                        color="#3b82f6"
                      />
                    </View>
                    
                    <View style={styles.modalUserDetails}>
                      <Text style={styles.modalUserName}>
                        {activeTab === 'incoming' 
                          ? selectedRequest.fromUser.name 
                          : selectedRequest.toUser.name
                        }
                      </Text>
                      <Text style={styles.modalUserSport}>{selectedRequest.sport}</Text>
                      <View style={[
                        styles.modalStatusBadge,
                        { backgroundColor: getStatusColor(selectedRequest.status) }
                      ]}>
                        <Ionicons
                          name={getStatusIcon(selectedRequest.status)}
                          size={16}
                          color="#ffffff"
                        />
                        <Text style={styles.modalStatusText}>
                          {selectedRequest.status}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {selectedRequest.message && (
                    <View style={styles.modalSection}>
                      <Text style={styles.modalSectionTitle}>Message</Text>
                      <Text style={styles.modalMessage}>{selectedRequest.message}</Text>
                    </View>
                  )}

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Details</Text>
                    <View style={styles.modalDetails}>
                      <View style={styles.modalDetailItem}>
                        <Ionicons name="calendar" size={16} color="#6b7280" />
                        <Text style={styles.modalDetailText}>
                          Sent: {formatDate(selectedRequest.createdAt)}
                        </Text>
                      </View>
                      
                      {selectedRequest.location && (
                        <View style={styles.modalDetailItem}>
                          <Ionicons name="location" size={16} color="#6b7280" />
                          <Text style={styles.modalDetailText}>
                            Location: {selectedRequest.location}
                          </Text>
                        </View>
                      )}
                      
                      {selectedRequest.scheduledDate && (
                        <View style={styles.modalDetailItem}>
                          <Ionicons name="time" size={16} color="#6b7280" />
                          <Text style={styles.modalDetailText}>
                            Scheduled: {formatDate(selectedRequest.scheduledDate)}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </>
              )}
            </ScrollView>

            {/* Modal Actions */}
            {activeTab === 'incoming' && selectedRequest?.status === 'pending' && (
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.acceptButton]}
                  onPress={() => updateRequestStatus('accepted')}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="checkmark" size={20} color="#ffffff" />
                      <Text style={styles.modalActionButtonText}>Accept</Text>
                    </>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.declineButton]}
                  onPress={() => updateRequestStatus('declined')}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="close" size={20} color="#ffffff" />
                      <Text style={styles.modalActionButtonText}>Decline</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
            
            {activeTab === 'outgoing' && selectedRequest?.status === 'pending' && (
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.cancelButton]}
                  onPress={deleteRequest}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="trash" size={20} color="#ffffff" />
                      <Text style={styles.modalActionButtonText}>Cancel Request</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerStats: {
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#3b82f6',
  },
  tabText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#3b82f6',
    fontWeight: '600',
  },
  listContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  requestCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  sportText: {
    fontSize: 14,
    color: '#6b7280',
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  statusText: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  requestMessage: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
    marginBottom: 16,
    fontStyle: 'italic',
  },
  requestMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    color: '#6b7280',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  acceptButton: {
    backgroundColor: '#10b981',
  },
  declineButton: {
    backgroundColor: '#ef4444',
  },
  cancelButton: {
    backgroundColor: '#6b7280',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  emptyStateButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyStateButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBody: {
    padding: 24,
  },
  modalUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalUserAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  modalUserDetails: {
    flex: 1,
  },
  modalUserName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  modalUserSport: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 8,
  },
  modalStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  modalStatusText: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  modalSection: {
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  modalMessage: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    backgroundColor: '#f9fafb',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  modalDetails: {
    gap: 12,
  },
  modalDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalDetailText: {
    fontSize: 16,
    color: '#374151',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 24,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  modalActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  modalActionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});
