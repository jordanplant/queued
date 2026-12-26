import Colors from "@/constants/Colors";
import { useAuth } from "@/context/AuthContext";
import { getCurrentUser, login } from "@/lib/auth";
import { router } from "expo-router";
import { useColorScheme } from "nativewind";
import { ComponentRef, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const { setUser } = useAuth();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  const handleLogin = async () => {
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await login(email, password);
      const user = await getCurrentUser();
      setUser(user as any);
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    // Tapping anywhere outside the fields closes the keyboard
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
    <View className="flex-1 bg-background">
      <View className="flex-1 justify-center px-6 pb-8">
        <Text className="text-text text-3xl font-bold mb-2">Welcome back</Text>
        <Text className="text-textSecondary text-sm mb-8">
          Sign in to Queued
        </Text>

        {error ? (
          <Text className="text-red-400 text-sm mb-4">{error}</Text>
        ) : null}

        <TextInput
          className="bg-surface text-text rounded-xl px-4 py-4 mb-3"
          placeholder="Email"
          placeholderTextColor={theme.textSecondary}
          keyboardType="email-address"
          autoCapitalize="none"
          // Tells iOS/Android this is the login's account field, for autofill
          textContentType="username"
          autoComplete="email"
          // Return key says "Next" and jumps to the password
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          className="bg-surface text-text rounded-xl px-4 py-4 mb-3"
          ref={passwordRef}
          placeholder="Password"
          placeholderTextColor={theme.textSecondary}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          // Return key says "Go" and signs in
          returnKeyType="go"
          onSubmitEditing={handleLogin}
          value={password}
          onChangeText={setPassword}
        />

        <TouchableOpacity
          onPress={() => router.push("/(auth)/forgot-password")}
        >
          <Text className="text-textSecondary text-sm text-right">
            Forgot password?
          </Text>
        </TouchableOpacity>

        {/* Buttons sit right under the fields so they stay above the keyboard */}
        <TouchableOpacity
          className="bg-accent rounded-xl py-4 items-center mt-6 mb-4"
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={theme.background} />
          ) : (
            <Text className="text-background font-bold text-base">Sign in</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
          <Text className="text-textSecondary text-sm text-center">
            Don't have an account? <Text className="text-accent">Sign up</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
    </TouchableWithoutFeedback>
  );
}
