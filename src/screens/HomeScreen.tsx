import { StyleSheet, Text, View } from 'react-native';
import colors from '../theme/colors';

function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome</Text>
      <View style={styles.card}>
        <Text style={styles.paragraph}>
          This app is just a little experiment testing out a note-taking app.
          Still early days, so things might be a bit rough around the edges —
          but hey, hopefully it works well enough to actually be useful!
        </Text>
      </View>
      <Text style={styles.hint}>
        Head over to the Editor tab to try it out.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 16,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
    textAlign: 'center',
  },
  hint: {
    marginTop: 16,
    fontSize: 13,
    color: colors.primary,
    textAlign: 'center',
  },
});

export default HomeScreen;
