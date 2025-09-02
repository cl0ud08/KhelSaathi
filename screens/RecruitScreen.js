import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';

const SPORTS_OPTIONS = [
  'Cricket', 'Football', 'Basketball', 'Tennis', 'Badminton',
  'Volleyball', 'Hockey', 'Table Tennis', 'Swimming', 'Athletics',
  'Gym', 'Yoga', 'Running', 'Cycling', 'Other'
];

export default function RecruitScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { user, getAuthHeaders } = useAuth();
  
  const [buddies, setBuddies] = useState([]);
  const [filteredBuddies, setFilteredBuddies] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedSport, setSelectedSport] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRecruitModal, setShowRecruitModal] = useState(false);
  const [selectedBuddy, setSelectedBuddy] = useState(null);
  const [recruitForm, setRecruitForm] = useState({
    sport: '',
    message: '',
    scheduledDate: '',
    location: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (route.params?.buddy) {
      handleRecruitBuddy(route.params.buddy);
    } else {
      fetchBuddies();
    }
  }, [route.params]);

  useEffect(() => {
    filterBuddies();
  }, [searchQuery, selectedSport, buddies]);

  const fetchBuddies = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: '1',
        limit: '50',
      });

      if (selectedSport) params.append('sport', selectedSport);

      const response = await fetch(`${API_BASE_URL}/users/buddies?${params}`, {
        headers: getAuthHeaders(),
      });

      if (response.ok) {
        const data = await response.json();
        setBuddies(data.data.buddies || []);
      } else {
        throw new Error('Failed to fetch buddies');
      }
    } catch (error) {
      console.error('Error fetching buddies:', error);
      Alert.alert('Error', 'Failed to fetch buddies. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const filterBuddies = () => {
    let filtered = [...buddies];
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(buddy => 
        buddy.name.toLowerCase().includes(query) ||
        buddy.sports.some(sport => sport.toLowerCase().includes(query))
      );
    }
    
    setFilteredBuddies(filtered);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBuddies();
    setRefreshing(false);
  };

  const handleRecruitBuddy = (buddy) => {
    setSelectedBuddy(buddy);
    setRecruitForm({
      sport: buddy.sports?.[0] || '',
      message: '',
      scheduledDate: '',
      location: '',
    });
    setShowRecruitModal(true);
  };

  const sendRecruitRequest = async () => {
    if (!recruitForm.sport.trim()) {
      Alert.alert('Error', 'Please select a sport');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/requests`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          toUser: selectedBuddy._id,
          sport: recruitForm.sport,
          message: recruitForm.message,
          scheduledDate: recruitForm.scheduledDate || null,
          location: recruitForm.location,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert(
          'Success!',
          'Recruitment request sent successfully!',
          [
            {
              text: 'OK',
              onPress: () => {
                setShowRecruitModal(false);
                setSelectedBuddy(null);
                setRecruitForm({
                  sport: '',
                  message: '',
                  scheduledDate: '',
                  location: '',
                });
              },
            },
          ]
        );
      } else {
        throw new Error(data.message || 'Failed to send request');
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to send recruitment request');
    } finally {
      setIsSubmitting(false);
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

  const renderBuddyCard = ({ item: buddy }) => (
    <TouchableOpacity
      style={styles.buddyCard}
      onPress={() => handleRecruitBuddy(buddy)}
      activeOpacity={0.8}
    >
      <View style={styles.buddyHeader}>
        <View style={styles.buddyAvatar}>
          <Ionicons
            name={getSportIcon(buddy.sports?.[0])}
            size={24}
            color="#3b82f6"
          />
        </View>
        
        <View style={styles.buddyInfo}>
          <Text style={styles.buddyName}>{buddy.name}</Text>
          <View style={styles.buddyMeta}>
            <View style={styles.metaItem}>
              <Ionicons name="star" size={14} color="#f59e0b" />
              <Text style={styles.metaText}>{buddy.skillLevel}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="time" size={14} color="#6b7280" />
              <Text style={styles.metaText}>{buddy.availability}</Text>
            </View>
          </View>
        </View>
        
        <View style={styles.buddyStatus}>
          <View style={[
            styles.statusDot,
            { backgroundColor: buddy.isOnline ? '#10b981' : '#9ca3af' }
          ]} />
          <Text style={styles.statusText}>
            {buddy.isOnline ? 'Online' : 'Offline'}
          </Text>
        </View>
      </View>
      
      <View style={styles.buddySports}>
        {buddy.sports?.map((sport, index) => (
          <View key={index} style={styles.sportChip}>
            <Ionicons
              name={getSportIcon(sport)}
              size={14}
              color="#3b82f6"
            />
            <Text style={styles.sportChipText}>{sport}</Text>
          </View>
        ))}
      </View>
      
      {buddy.bio && (
        <Text style={styles.buddyBio} numberOfLines={2}>
          {buddy.bio}
        </Text>
      )}
      
      <TouchableOpacity
        style={styles.recruitButton}
        onPress={() => handleRecruitBuddy(buddy)}
      >
        <LinearGradient
          colors={['#10b981', '#059669']}
          style={styles.recruitButtonGradient}
        >
          <Ionicons name="person-add" size={16} color="#ffffff" />
          <Text style={styles.recruitButtonText}>Recruit</Text>
        </LinearGradient>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient
        colors={['#1e40af', '#3b82f6']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Recruit Players</Text>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={() => navigation.navigate('Search')}
          >
            <Ionicons name="search" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Search and Filter */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color="#6b7280" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search buddies to recruit..."
            placeholderTextColor="#9ca3af"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSearchQuery('')}
            >
              <Ionicons name="close-circle" size={20} color="#6b7280" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Sport Filter */}
      <View style={styles.sportFilterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sportFilterScroll}
        >
          <TouchableOpacity
            style={[
              styles.sportFilterChip,
              !selectedSport && styles.sportFilterChipSelected
            ]}
            onPress={() => setSelectedSport('')}
          >
            <Text style={[
              styles.sportFilterChipText,
              !selectedSport && styles.sportFilterChipTextSelected
            ]}>
              All Sports
            </Text>
          </TouchableOpacity>
          
          {SPORTS_OPTIONS.map((sport) => (
            <TouchableOpacity
              key={sport}
              style={[
                styles.sportFilterChip,
                selectedSport === sport && styles.sportFilterChipSelected
              ]}
              onPress={() => setSelectedSport(selectedSport === sport ? '' : sport)}
            >
              <Text style={[
                styles.sportFilterChipText,
                selectedSport === sport && styles.sportFilterChipTextSelected
              ]}>
                {sport}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Buddies List */}
      <FlatList
        data={filteredBuddies}
        renderItem={renderBuddyCard}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.resultsCount}>
              {filteredBuddies.length} {filteredBuddies.length === 1 ? 'buddy' : 'buddies'} available
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {isLoading ? (
              <ActivityIndicator size="large" color="#3b82f6" />
            ) : (
              <>
                <Ionicons name="people-outline" size={64} color="#9ca3af" />
                <Text style={styles.emptyStateTitle}>No buddies found</Text>
                <Text style={styles.emptyStateText}>
                  Try adjusting your search criteria or sport filter
                </Text>
                <TouchableOpacity
                  style={styles.emptyStateButton}
                  onPress={() => {
                    setSelectedSport('');
                    setSearchQuery('');
                  }}
                >
                  <Text style={styles.emptyStateButtonText}>Clear Filters</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        }
      />

      {/* Recruit Modal */}
      <Modal
        visible={showRecruitModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowRecruitModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Recruit {selectedBuddy?.name}</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowRecruitModal(false)}
              >
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Sport Selection */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Sport *</Text>
                <View style={styles.sportSelection}>
                  {selectedBuddy?.sports?.map((sport) => (
                    <TouchableOpacity
                      key={sport}
                      style={[
                        styles.sportOption,
                        recruitForm.sport === sport && styles.sportOptionSelected
                      ]}
                      onPress={() => setRecruitForm(prev => ({ ...prev, sport }))}
                    >
                      <Text style={[
                        styles.sportOptionText,
                        recruitForm.sport === sport && styles.sportOptionTextSelected
                      ]}>
                        {sport}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Message */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Message (Optional)</Text>
                <TextInput
                  style={styles.textArea}
                  placeholder="Add a personal message..."
                  placeholderTextColor="#9ca3af"
                  value={recruitForm.message}
                  onChangeText={(text) => setRecruitForm(prev => ({ ...prev, message: text }))}
                  multiline
                  numberOfLines={3}
                  maxLength={200}
                />
              </View>

              {/* Location */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Location (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Where will you play?"
                  placeholderTextColor="#9ca3af"
                  value={recruitForm.location}
                  onChangeText={(text) => setRecruitForm(prev => ({ ...prev, location: text }))}
                />
              </View>

              {/* Date */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Date (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="When do you want to play?"
                  placeholderTextColor="#9ca3af"
                  value={recruitForm.scheduledDate}
                  onChangeText={(text) => setRecruitForm(prev => ({ ...prev, scheduledDate: text }))}
                />
              </View>
            </ScrollView>

            {/* Modal Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowRecruitModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.sendButton, isSubmitting && styles.sendButtonDisabled]}
                onPress={sendRecruitRequest}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.sendButtonText}>Send Request</Text>
                )}
              </TouchableOpacity>
            </View>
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
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1f2937',
    marginLeft: 12,
  },
  clearButton: {
    marginLeft: 8,
  },
  sportFilterContainer: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingVertical: 16,
  },
  sportFilterScroll: {
    paddingHorizontal: 24,
  },
  sportFilterChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  sportFilterChipSelected: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  sportFilterChipText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  sportFilterChipTextSelected: {
    color: '#ffffff',
  },
  listContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  listHeader: {
    paddingVertical: 16,
  },
  resultsCount: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  buddyCard: {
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
  buddyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  buddyAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  buddyInfo: {
    flex: 1,
  },
  buddyName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 6,
  },
  buddyMeta: {
    flexDirection: 'row',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#6b7280',
  },
  buddyStatus: {
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  statusText: {
    fontSize: 10,
    color: '#6b7280',
  },
  buddySports: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  sportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  sportChipText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
  },
  buddyBio: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
    marginBottom: 16,
  },
  recruitButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  recruitButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  recruitButtonText: {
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
  formGroup: {
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  sportSelection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sportOption: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  sportOptionSelected: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  sportOptionText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  sportOptionTextSelected: {
    color: '#ffffff',
  },
  textArea: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#1f2937',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  textInput: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#1f2937',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 24,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  sendButton: {
    flex: 2,
    backgroundColor: '#10b981',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  sendButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});
