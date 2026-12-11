import QueuePill from "@/components/QueuePill";
import QueueSheet from "@/components/QueueSheet";
import { useColorScheme } from "@/components/useColorScheme";
import Colors from "@/constants/Colors";
import { useAuth } from "@/context/AuthContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, Tabs } from "expo-router";
import { BottomTabBar } from "expo-router/tabs";
import React, { useState } from "react";
import { ActivityIndicator, ColorValue, View } from "react-native";

function TabBarIcon(props: {
  name: React.ComponentProps<typeof Ionicons>["name"];
  color: ColorValue;
}) {
  return <Ionicons size={24} style={{ marginBottom: -3 }} {...props} />;
}

export default function TabLayout() {
  const { user, loading } = useAuth();
  const colorScheme = useColorScheme();
  const [queueSheetOpen, setQueueSheetOpen] = useState(false);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0D0F14",
        }}
      >
        <ActivityIndicator color="#00E5FF" />
      </View>
    );
  }

  if (!user) return <Redirect href="/(auth)/login" />;

  return (
    <Tabs
      tabBar={(props) => (
        <View
          style={{
            backgroundColor:
              colorScheme === "dark"
                ? Colors.dark.background
                : Colors.light.background,
          }}
        >
          <QueuePill onPress={() => setQueueSheetOpen(true)} />
          <BottomTabBar {...props} />
          <QueueSheet
            visible={queueSheetOpen}
            onClose={() => setQueueSheetOpen(false)}
          />
        </View>
      )}
      screenOptions={{
        tabBarActiveTintColor:
          colorScheme === "dark" ? Colors.dark.tint : Colors.light.tint,
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Today",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name="home-outline" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="waittimes"
        options={{
          title: "Wait Times",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name="time-outline" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="snacks"
        options={{
          title: "Snacks",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name="fast-food-outline" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="itinerary"
        options={{
          title: "Itinerary",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name="calendar-outline" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name="person-outline" color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
