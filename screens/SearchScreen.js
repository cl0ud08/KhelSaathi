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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import * as Location from 'expo-location';

const SPORTS_OPTIONS = [
  'Cricket', 'Football', 'Basketball', 'Tennis', 'Badminton',
  'Volleyball', 'Hockey', 'Table Tennis', 'Swimming', 'Athletics',
  'Gym', 'Yoga', 'Running', 'Cycling', 'Other'
];

const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Professional'];
const AVAILABILITY_OPTIONS = ['Weekdays', 'Weekends', 'Evenings', 'Flexible', 'Custom'];

export default function SearchScreen() {
  const navigation = useNavigation();
  const { getAuthHeaders } = useAuth();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState('');
  const [selectedSkillLevel, setSelectedSkillLevel] = useState('');
  const [selectedAvailability, setSelectedAvailability] = useState('');
  const [buddies, setBuddies] = useState([]);
  const [filteredBuddies, setFilteredBuddies] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [coords, setCoords] = useState(null);
  const [maxDistance, setMaxDistance] = useState(25); // km

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          return; // fallback to non-geo search
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      } catch (e) {
        // ignore and proceed without location
      }
    })();
  }, []);

  useEffect(() => {
    fetchBuddies();
  }, [selectedSport, selectedSkillLevel, selectedAvailability, coords, maxDistance]);

  useEffect(() => {
    filterBuddies();
  }, [searchQuery, buddies]);

  const fetchBuddies = async (page = 1, refresh = false) => {
    if (refresh) {
      setCurrentPage(1);
      setBuddies([]);
    }

    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
      });

      if (selectedSport) params.append('sport', selectedSport);
      if (selectedSkillLevel) params.append('skillLevel', selectedSkillLevel);
      if (selectedAvailability) params.append('availability', selectedAvailability);
      if (coords?.lat && coords?.lng) {
        params.append('lat', String(coords.lat));
        params.append('lng', String(coords.lng));
        params.append('maxDistance', String(maxDistance));
      }

      const response = await fetch(`${API_BASE_URL}/users/buddies?${params}`, {
        headers: getAuthHeaders(),
      });

      if (response.ok) {
        const data = await response.json();
        const newBuddies = data.data.buddies || [];
        if (refresh || page === 1) {
          setBuddies(newBuddies);
        } else {
          setBuddies(prev => [...prev, ...newBuddies]);
        }
        setHasMore(data.data.pagination.hasNextPage);
        setCurrentPage(page);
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
        buddy.sports.some(sport => sport.toLowerCase().includes(query)) ||
        (typeof buddy.location === 'string' && buddy.location.toLowerCase().includes(query)) ||
        (typeof buddy.address === 'string' && buddy.address.toLowerCase().includes(query))
      );
    }
    setFilteredBuddies(filtered);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBuddies(1, true);
    setRefreshing(false);
  };

  const loadMore = () => {
    if (!isLoading && hasMore) {
      fetchBuddies(currentPage + 1);
    }
  };

  const clearFilters = () => {
    setSelectedSport('');
    setSelectedSkillLevel('');
    setSelectedAvailability('');
    setSearchQuery('');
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
      onPress={() => navigation.navigate('Recruit', { buddy })}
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
          {typeof buddy.distanceKm === 'number' ? (
            <View style={styles.distanceBadge}>
              <Ionicons name="navigate" size={12} color="#2563eb" />
              <Text style={styles.distanceText}>{buddy.distanceKm} km</Text>
            </View>
          ) : (
            <>
              <View style={[
                styles.statusDot,
                { backgroundColor: buddy.isOnline ? '#10b981' : '#9ca3af' }
              ]} />
              <Text style={styles.statusText}>
                {buddy.isOnline ? 'Online' : 'Offline'}
              </Text>
            </>
          )}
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
      
      {(typeof buddy.address === 'string' && buddy.address) && (
        <View style={styles.buddyLocation}>
          <Ionicons name="location" size={14} color="#6b7280" />
          <Text style={styles.locationText}>{buddy.address}</Text>
        </View>
      )}
      
      <TouchableOpacity
        style={styles.recruitButton}
        onPress={() => navigation.navigate('Recruit', { buddy })}
      >
        <LinearGradient
          colors={['#3b82f6', '#2563eb']}
          style={styles.recruitButtonGradient}
        >
          <Ionicons name="person-add" size={16} color="#ffffff" />
          <Text style={styles.recruitButtonText}>Recruit</Text>
        </LinearGradient>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderFilterChip = ({ item, type, selectedValue, onSelect }) => (
    <TouchableOpacity
      style={[
        styles.filterChip,
        selectedValue === item && styles.filterChipSelected
      ]}
      onPress={() => onSelect(selectedValue === item ? '' : item)}
    >
      <Text style={[
        styles.filterChipText,
        selectedValue === item && styles.filterChipTextSelected
      ]}>
        {item}
      </Text>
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
          <Text style={styles.headerTitle}>Find Sports Buddies</Text>
          <TouchableOpacity
            style={styles.filterToggle}
            onPress={() => setShowFilters(!showFilters)}
          >
            <Ionicons
              name={showFilters ? 'close' : 'filter'}
              size={24}
              color="#ffffff"
            />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color="#6b7280" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, sport, or location..."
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

        {/* Distance quick filter when GPS available */}
        {coords && (
          <View style={styles.distanceRow}>
            {[5, 10, 25, 50].map(km => (
              <TouchableOpacity
                key={km}
                style={[styles.distanceChip, maxDistance === km && styles.distanceChipActive]}
                onPress={() => setMaxDistance(km)}
              >
                <Text style={[styles.distanceChipText, maxDistance === km && styles.distanceChipTextActive]}>{km} km</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Filters */}
      {showFilters && (
        <View style={styles.filtersContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersScroll}
          >
            {/* Sport Filter */}
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Sport</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsContainer}
              >
                {SPORTS_OPTIONS.map((sport) => (
                  <TouchableOpacity
                    key={sport}
                    style={[
                      styles.filterChip,
                      selectedSport === sport && styles.filterChipSelected
                    ]}
                    onPress={() => setSelectedSport(selectedSport === sport ? '' : sport)}
                  >
                    <Text style={[
                      styles.filterChipText,
                      selectedSport === sport && styles.filterChipTextSelected
                    ]}>
                      {sport}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Skill Level Filter */}
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Skill Level</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsContainer}
              >
                {SKILL_LEVELS.map((level) => (
                  <TouchableOpacity
                    key={level}
                    style={[
                      styles.filterChip,
                      selectedSkillLevel === level && styles.filterChipSelected
                    ]}
                    onPress={() => setSelectedSkillLevel(selectedSkillLevel === level ? '' : level)}
                  >
                    <Text style={[
                      styles.filterChipText,
                      selectedSkillLevel === level && styles.filterChipTextSelected
                    ]}>
                      {level}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Availability Filter */}
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Availability</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsContainer}
              >
                {AVAILABILITY_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.filterChip,
                      selectedAvailability === option && styles.filterChipSelected
                    ]}
                    onPress={() => setSelectedAvailability(selectedAvailability === option ? '' : option)}
                  >
                    <Text style={[
                      styles.filterChipText,
                      selectedAvailability === option && styles.filterChipTextSelected
                    ]}>
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </ScrollView>

          {/* Clear Filters Button */}
          {(selectedSport || selectedSkillLevel || selectedAvailability) && (
            <TouchableOpacity
              style={styles.clearFiltersButton}
              onPress={clearFilters}
            >
              <Ionicons name="refresh" size={16} color="#6b7280" />
              <Text style={styles.clearFiltersText}>Clear Filters</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Buddies List */}
      <FlatList
        data={filteredBuddies}
        renderItem={renderBuddyCard}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.1}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.resultsCount}>
              {filteredBuddies.length} {filteredBuddies.length === 1 ? 'buddy' : 'buddies'} found{coords ? ` within ${maxDistance} km` : ''}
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
                  {coords ? 'Try increasing the distance or changing filters' : 'Enable location to find nearby buddies'}
                </Text>
                <TouchableOpacity
                  style={styles.emptyStateButton}
                  onPress={() => fetchBuddies(1, true)}
                >
                  <Text style={styles.emptyStateButtonText}>Refresh</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        }
        ListFooterComponent={
          hasMore && (
            <View style={styles.loadMoreContainer}>
              <ActivityIndicator size="small" color="#3b82f6" />
              <Text style={styles.loadMoreText}>Loading more...</Text>
            </View>
          )
        }
      />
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
  filterToggle: {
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
  distanceRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  distanceChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#eef2ff',
  },
  distanceChipActive: {
    backgroundColor: '#3b82f6',
  },
  distanceChipText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '600',
  },
  distanceChipTextActive: {
    color: '#ffffff',
  },
  filtersContainer: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingBottom: 16,
  },
  filtersScroll: {
    paddingHorizontal: 24,
  },
  filterSection: {
    marginRight: 32,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  filterChipsContainer: {
    gap: 8,
  },
  filterChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  filterChipSelected: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  filterChipText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
  },
  filterChipTextSelected: {
    color: '#ffffff',
  },
  clearFiltersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f3f4f6',
    borderRadius: 20,
  },
  clearFiltersText: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 6,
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
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#eef2ff',
    borderRadius: 12,
  },
  distanceText: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '600',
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
    marginBottom: 12,
  },
  buddyLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  locationText: {
    fontSize: 12,
    color: '#6b7280',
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
  loadMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadMoreText: {
    fontSize: 14,
    color: '#6b7280',
  },
});
