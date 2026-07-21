/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import EditorScreen from './src/screens/EditorScreen';
import HomeScreen from './src/screens/HomeScreen';
import NotesListScreen from './src/screens/NotesListScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import colors from './src/theme/colors';

const Tab = createBottomTabNavigator();
const NotesStack = createNativeStackNavigator();

function NotesStackNavigator() {
  return (
    <NotesStack.Navigator screenOptions={{ headerShown: false }}>
      <NotesStack.Screen name="NotesList" component={NotesListScreen} />
      <NotesStack.Screen name="Editor" component={EditorScreen} />
    </NotesStack.Navigator>
  );
}

type TabIconProps = { focused: boolean; color: string; size: number };

function HomeTabIcon({ focused, color, size }: TabIconProps) {
  return (
    <Ionicons
      name={focused ? 'home' : 'home-outline'}
      color={color}
      size={size}
    />
  );
}

function NotesTabIcon({ focused, color, size }: TabIconProps) {
  return (
    <Ionicons
      name={focused ? 'document-text' : 'document-text-outline'}
      color={color}
      size={size}
    />
  );
}

function ProfileTabIcon({ focused, color, size }: TabIconProps) {
  return (
    <Ionicons
      name={focused ? 'person-circle' : 'person-circle-outline'}
      color={color}
      size={size}
    />
  );
}

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    border: colors.border,
    primary: colors.primary,
    text: colors.text,
  },
};

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <NavigationContainer theme={navigationTheme}>
        <Tab.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTitleStyle: { color: colors.text },
            tabBarStyle: {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
            },
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.textMuted,
          }}
        >
          <Tab.Screen
            name="Home"
            component={HomeScreen}
            options={{ tabBarIcon: HomeTabIcon }}
          />
          <Tab.Screen
            name="Notes"
            component={NotesStackNavigator}
            options={{ headerShown: false, tabBarIcon: NotesTabIcon }}
          />
          <Tab.Screen
            name="Profile"
            component={ProfileScreen}
            options={{ tabBarIcon: ProfileTabIcon }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default App;
