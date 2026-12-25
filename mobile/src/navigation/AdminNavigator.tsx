import React from 'react';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { AdminVerificationsStackParamList } from './AdminStackNavigator';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import ReportsScreen from '../screens/admin/ReportsScreen';
import {
  DashboardStackNavigator,
  UsersStackNavigator,
  VerificationsStackNavigator,
} from './AdminStackNavigator';
import ProfileStackNavigator from './ProfileStackNavigator';
import { colors } from '../theme/colors';
import { roleTabScreenOptions, TabIcon } from './tabBar';

export type AdminTabParamList = {
  Dashboard: undefined;
  Users: undefined;
  Verifications: NavigatorScreenParams<AdminVerificationsStackParamList> | undefined;
  Reports: undefined;
  ProfileTab: undefined;
};

const Tab = createBottomTabNavigator<AdminTabParamList>();

export default function AdminNavigator() {
  return (
    <Tab.Navigator screenOptions={roleTabScreenOptions(colors.roleAdmin)}>
      <Tab.Screen
        name="Dashboard"
        component={DashboardStackNavigator}
        options={{
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ focused, color, size }) => (
            <TabIcon icon="bar-chart-outline" focused={focused} color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Users"
        component={UsersStackNavigator}
        options={{
          tabBarLabel: 'Users',
          tabBarIcon: ({ focused, color, size }) => (
            <TabIcon icon="people-outline" focused={focused} color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Verifications"
        component={VerificationsStackNavigator}
        options={{
          tabBarLabel: 'Verify',
          tabBarIcon: ({ focused, color, size }) => (
            <TabIcon icon="checkmark-done-outline" focused={focused} color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{
          tabBarLabel: 'Reports',
          tabBarIcon: ({ focused, color, size }) => (
            <TabIcon icon="document-text-outline" focused={focused} color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileStackNavigator}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ focused, color, size }) => (
            <TabIcon icon="person-outline" focused={focused} color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
