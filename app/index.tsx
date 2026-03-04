import { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useAuth } from "@/hooks/useAuth";

export default function Index() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator size="large" color="#FF5A00" />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  if (profile?.role === "admin") {
    return <Redirect href="/(admin)" />;
  }

  if (profile?.role === "personal_trainer") {
    return <Redirect href="/(pt)" />;
  }

  return <Redirect href="/(client)" />;
}
