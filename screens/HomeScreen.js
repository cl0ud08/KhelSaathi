import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const navigation = useNavigation();
  const { user, getAuthHeaders } = useAuth();
  
  const [stats, setStats] = useState({
    totalBuddies: 0,
    pendingRequests: 0,
    unreadMessages: 0,
    upcomingGames: 0,
  });
  const [recentBuddies, setRecentBuddies] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      // Fetch user stats and recent data
      const [requestsResponse, buddiesResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/requests?type=incoming&status=pending`, {
          headers: getAuthHeaders(),
        }),
        fetch(`${API_BASE_URL}/users/buddies?limit=5`, {
          headers: getAuthHeaders(),
        }),
      ]);

      if (requestsResponse.ok) {
        const requestsData = await requestsResponse.json();
        setStats(prev => ({
          ...prev,
          pendingRequests: requestsData.data?.requests?.length || 0,
        }));
      }

      if (buddiesResponse.ok) {
        const buddiesData = await buddiesResponse.json();
        setRecentBuddies(buddiesData.data?.buddies || []);
        setStats(prev => ({
          ...prev,
          totalBuddies: buddiesData.data?.pagination?.totalBuddies || 0,
        }));
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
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

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <LinearGradient
          colors={['#1e40af', '#3b82f6']}
          style={styles.headerSection}
        >
          <View style={styles.headerContent}>
            <View style={styles.userInfo}>
              <Text style={styles.greeting}>{getGreeting()},</Text>
              <Text style={styles.userName}>{user?.name || 'User'}</Text>
              <Text style={styles.userSports}>
                {user?.sports?.slice(0, 3).join(' • ') || 'No sports selected'}
                {user?.sports?.length > 3 && ' +' + (user.sports.length - 3)}
              </Text>
            </View>
            
            <View style={styles.profileButton}>
              <TouchableOpacity
                style={styles.profileIcon}
                onPress={() => navigation.navigate('Profile')}
              >
                <Ionicons name="person" size={24} color="#1e40af" />
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('Search')}
          >
            <LinearGradient
              colors={['#10b981', '#059669']}
              style={styles.actionGradient}
            >
              <Ionicons name="search" size={32} color="#ffffff" />
              <Text style={styles.actionText}>Find Buddies</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('Recruit')}
          >
            <LinearGradient
              colors={['#f59e0b', '#d97706']}
              style={styles.actionGradient}
            >
              <Ionicons name="people" size={32} color="#ffffff" />
              <Text style={styles.actionText}>Recruit Players</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => navigation.navigate('Chat')}
          >
            <LinearGradient
              colors={['#8b5cf6', '#7c3aed']}
              style={styles.actionGradient}
            >
              <Ionicons name="chatbubbles" size={32} color="#ffffff" />
              <Text style={styles.actionText}>Chat</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Stats Section */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Your Activity</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <Ionicons name="people" size={24} color="#3b82f6" />
              </View>
              <Text style={styles.statNumber}>{stats.totalBuddies}</Text>
              <Text style={styles.statLabel}>Total Buddies</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <Ionicons name="mail" size={24} color="#f59e0b" />
              </View>
              <Text style={styles.statNumber}>{stats.pendingRequests}</Text>
              <Text style={styles.statLabel}>Pending Requests</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <Ionicons name="chatbubbles" size={24} color="#8b5cf6" />
              </View>
              <Text style={styles.statNumber}>{stats.unreadMessages}</Text>
              <Text style={styles.statLabel}>Unread Messages</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <Ionicons name="calendar" size={24} color="#ef4444" />
              </View>
              <Text style={styles.statNumber}>{stats.upcomingGames}</Text>
              <Text style={styles.statLabel}>Upcoming Games</Text>
            </View>
          </View>
        </View>

        {/* Recent Buddies */}
        <View style={styles.recentSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Buddies</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Search')}>
              <Text style={styles.seeAllText}>See All</Text>
            </TouchableOpacity>
          </View>
          
          {recentBuddies.length > 0 ? (
            <View style={styles.buddiesList}>
              {recentBuddies.slice(0, 3).map((buddy, index) => (
                <TouchableOpacity
                  key={buddy._id || index}
                  style={styles.buddyCard}
                  onPress={() => navigation.navigate('Chat')}
                >
                  <View style={styles.buddyAvatar}>
                    <Ionicons
                      name={getSportIcon(buddy.sports?.[0])}
                      size={20}
                      color="#3b82f6"
                    />
                  </View>
                  <View style={styles.buddyInfo}>
                    <Text style={styles.buddyName}>{buddy.name}</Text>
                    <Text style={styles.buddySports}>
                      {buddy.sports?.slice(0, 2).join(' • ') || 'No sports'}
                    </Text>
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
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={48} color="#9ca3af" />
              <Text style={styles.emptyStateText}>No buddies yet</Text>
              <Text style={styles.emptyStateSubtext}>
                Start searching for sports buddies to connect with
              </Text>
              <TouchableOpacity
                style={styles.emptyStateButton}
                onPress={() => navigation.navigate('Search')}
              >
                <Text style={styles.emptyStateButtonText}>Find Buddies</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Quick Tips */}
        <View style={styles.tipsSection}>
          <Text style={styles.sectionTitle}>Quick Tips</Text>
          <View style={styles.tipCard}>
            <Ionicons name="bulb" size={24} color="#f59e0b" />
            <View style={styles.tipContent}>
              <Text style={styles.tipTitle}>Be Specific</Text>
              <Text style={styles.tipText}>
                When sending recruitment requests, mention the sport, date, and location clearly.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  headerSection: {
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  greeting: {
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 4,
  },
  userName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  userSports: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 20,
  },
  profileButton: {
    marginLeft: 20,
  },
  profileIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    marginTop: -20,
    marginBottom: 30,
  },
  actionCard: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  actionGradient: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    marginTop: 8,
    textAlign: 'center',
  },
  statsSection: {
    paddingHorizontal: 24,
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: (width - 64) / 2 - 8,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  recentSection: {
    paddingHorizontal: 24,
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  seeAllText: {
    fontSize: 16,
    color: '#3b82f6',
    fontWeight: '600',
  },
  buddiesList: {
    gap: 12,
  },
  buddyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  buddyAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  buddyInfo: {
    flex: 1,
  },
  buddyName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  buddySports: {
    fontSize: 14,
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
    fontSize: 12,
    color: '#6b7280',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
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
  tipsSection: {
    paddingHorizontal: 24,
  },
  tipCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  tipContent: {
    flex: 1,
    marginLeft: 16,
  },
  tipTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  tipText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
});
