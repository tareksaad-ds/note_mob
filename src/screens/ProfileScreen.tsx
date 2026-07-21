import { ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '../theme/colors';

const USER = {
  name: 'Tarek Saad',
  handle: '@tareksaad',
  bio: 'Building things with React Native. Coffee-powered.',
  initials: 'TS',
};

const STATS = [
  { label: 'Posts', value: '128' },
  { label: 'Followers', value: '2.4k' },
  { label: 'Following', value: '312' },
];

const MENU_ITEMS = ['Edit Profile', 'Settings', 'Notifications', 'Log Out'];

function ProfileScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{USER.initials}</Text>
        </View>
        <Text style={styles.name}>{USER.name}</Text>
        <Text style={styles.handle}>{USER.handle}</Text>
        <Text style={styles.bio}>{USER.bio}</Text>
      </View>

      <View style={styles.statsRow}>
        {STATS.map((stat, index) => (
          <View key={stat.label} style={styles.statItem}>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
            {index < STATS.length - 1 && <View style={styles.statDivider} />}
          </View>
        ))}
      </View>

      <View style={styles.menu}>
        {MENU_ITEMS.map((item, index) => (
          <View
            key={item}
            style={[
              styles.menuItem,
              index === MENU_ITEMS.length - 1 && styles.menuItemLast,
            ]}
          >
            <Text style={styles.menuText}>{item}</Text>
            <Text style={styles.menuChevron}>›</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.background,
  },
  name: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.text,
  },
  handle: {
    fontSize: 14,
    color: colors.primary,
    marginTop: 2,
  },
  bio: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 8,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    marginBottom: 24,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    position: 'absolute',
    right: 0,
    top: '15%',
    height: '70%',
    width: 1,
    backgroundColor: colors.border,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuText: {
    fontSize: 15,
    color: colors.text,
  },
  menuChevron: {
    fontSize: 18,
    color: colors.textMuted,
  },
});

export default ProfileScreen;
