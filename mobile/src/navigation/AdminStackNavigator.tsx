/**
 * AdminStackNavigator.tsx
 *
 * Provides native-stack navigators for the ADMIN role:
 *  • DashboardStackNavigator     — DashboardHome → Categories / RewardRules / Moderation / Settings
 *  • UsersStackNavigator         — UserListScreen → UserDetailScreen
 *  • VerificationsStackNavigator — VerificationQueueScreen → VerificationDetailScreen
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import type { AdminUser, VerificationRequest } from '../services/admin.service';
import DashboardScreen from '../screens/admin/DashboardScreen';
import CategoriesScreen from '../screens/admin/CategoriesScreen';
import RewardRulesScreen from '../screens/admin/RewardRulesScreen';
import ModerationScreen from '../screens/admin/ModerationScreen';
import SettingsScreen from '../screens/admin/SettingsScreen';
import UserListScreen from '../screens/admin/UserListScreen';
import UserDetailScreen from '../screens/admin/UserDetailScreen';
import VerificationQueueScreen from '../screens/admin/VerificationQueueScreen';
import VerificationDetailScreen from '../screens/admin/VerificationDetailScreen';

// ─── Param Lists ──────────────────────────────────────────────────────────────

export type AdminDashboardStackParamList = {
  DashboardHome: undefined;
  Categories: undefined;
  RewardRules: undefined;
  Moderation: undefined;
  Settings: undefined;
};

export type AdminUsersStackParamList = {
  UserList: undefined;
  UserDetail: { user: AdminUser };
};

export type AdminVerificationsStackParamList = {
  VerificationQueue: undefined;
  VerificationDetail: { verification: VerificationRequest };
};

// ─── Dashboard Stack ──────────────────────────────────────────────────────────

const DashboardStack = createNativeStackNavigator<AdminDashboardStackParamList>();

export function DashboardStackNavigator() {
  return (
    <DashboardStack.Navigator
      initialRouteName="DashboardHome"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: 'transparent' },
      }}
    >
      <DashboardStack.Screen name="DashboardHome" component={DashboardScreen} />
      <DashboardStack.Screen name="Categories" component={CategoriesScreen} />
      <DashboardStack.Screen name="RewardRules" component={RewardRulesScreen} />
      <DashboardStack.Screen name="Moderation" component={ModerationScreen} />
      <DashboardStack.Screen name="Settings" component={SettingsScreen} />
    </DashboardStack.Navigator>
  );
}

// ─── Users Stack ──────────────────────────────────────────────────────────────

const UsersStack = createNativeStackNavigator<AdminUsersStackParamList>();

export function UsersStackNavigator() {
  return (
    <UsersStack.Navigator
      initialRouteName="UserList"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: 'transparent' },
      }}
    >
      <UsersStack.Screen name="UserList" component={UserListScreen} />
      <UsersStack.Screen name="UserDetail" component={UserDetailScreen} />
    </UsersStack.Navigator>
  );
}

// ─── Verifications Stack ──────────────────────────────────────────────────────

const VerificationsStack = createNativeStackNavigator<AdminVerificationsStackParamList>();

export function VerificationsStackNavigator() {
  return (
    <VerificationsStack.Navigator
      initialRouteName="VerificationQueue"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: 'transparent' },
      }}
    >
      <VerificationsStack.Screen name="VerificationQueue" component={VerificationQueueScreen} />
      <VerificationsStack.Screen name="VerificationDetail" component={VerificationDetailScreen} />
    </VerificationsStack.Navigator>
  );
}
