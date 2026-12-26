import { ID } from "react-native-appwrite";
import { account } from "./appwrite";

export const register = async (
  email: string,
  password: string,
  name: string,
) => {
  await account.create(ID.unique(), email, password, name);
  return login(email, password);
};

export const login = async (email: string, password: string) => {
  // Clear any leftover session first; Appwrite refuses to create a second one
  try {
    await account.deleteSession("current");
  } catch {
    // No session to clear, which is fine
  }
  return account.createEmailPasswordSession(email, password);
};

export const logout = async () => {
  return account.deleteSession("current");
};

export const getCurrentUser = async () => {
  return account.get();
};

export const forgotPassword = async (email: string) => {
  return account.createRecovery(
    email,
    "https://queued.jordanplant.dev/reset-password",
  );
};

export const resetPassword = async (
  userId: string,
  secret: string,
  password: string,
) => {
  return account.updateRecovery(userId, secret, password);
};

export const updatePrefs = async (prefs: Record<string, any>) => {
  return account.updatePrefs({ prefs });
};
