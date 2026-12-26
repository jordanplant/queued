import Colors from "@/constants/Colors";
import { useAuth } from "@/context/AuthContext";
import { getCurrentUser, register } from "@/lib/auth";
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

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const { setUser } = useAuth();
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

  const handleRegister = async () => {
    if (!name || !email || !password) {
      setError("Please fill in all fields");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await register(email, password, name);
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
        <Text className="text-text text-3xl font-bold mb-2">
          Create account
        </Text>
        <Text className="text-textSecondary text-sm mb-8">
          Start planning your trip
        </Text>

        {error ? (
          <Text className="text-red-400 text-sm mb-4">{error}</Text>
        ) : null}

        <TextInput
          className="bg-surface text-text rounded-xl px-4 py-4 mb-3"
          placeholder="Name"
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailRef.current?.focus()}
          value={name}
          onChangeText={setName}
        />

        <TextInput
          className="bg-surface text-text rounded-xl px-4 py-4 mb-3"
          ref={emailRef}
          placeholder="Email"
          placeholderTextColor={theme.textSecondary}
          keyboardType="email-address"
          autoCapitalize="none"
          textContentType="username"
          autoComplete="email"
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
          // "newPassword" lets iOS suggest a strong password and save it
          textContentType="newPassword"
          autoComplete="new-password"
          returnKeyType="go"
          onSubmitEditing={handleRegister}
          value={password}
          onChangeText={setPassword}
        />
      </View>

      <View className="px-6 pb-12">
        <TouchableOpacity
          className="bg-accent rounded-xl py-4 items-center mb-4"
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={theme.background} />
          ) : (
            <Text className="text-background font-bold text-base">
              Create account
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.back()}>
          <Text className="text-textSecondary text-sm text-center">
            Already have an account?{" "}
            <Text className="text-accent">Sign in</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
    </TouchableWithoutFeedback>
  );
}
