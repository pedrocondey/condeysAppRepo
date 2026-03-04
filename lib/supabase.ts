import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import Constants from "expo-constants";
import type { Database } from "@/types/database";

// Supabase credentials — set via EXPO_PUBLIC_ env vars
const supabaseUrl =
  Constants.expoConfig?.extra?.supabaseUrl ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  "";

const supabaseAnonKey =
  Constants.expoConfig?.extra?.supabaseAnonKey ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "";

// localStorage is only available in the browser (not during SSR in Node.js)
const isBrowser = typeof window !== "undefined" && typeof localStorage !== "undefined";

// SecureStore on native, localStorage on web browser (null-safe for SSR)
const storage =
  Platform.OS === "web"
    ? {
        getItem: (key: string) =>
          Promise.resolve(isBrowser ? localStorage.getItem(key) : null),
        setItem: (key: string, value: string) => {
          if (isBrowser) localStorage.setItem(key, value);
        },
        removeItem: (key: string) => {
          if (isBrowser) localStorage.removeItem(key);
        },
      }
    : {
        getItem: (key: string) => SecureStore.getItemAsync(key),
        setItem: (key: string, value: string) => {
          SecureStore.setItemAsync(key, value);
        },
        removeItem: (key: string) => {
          SecureStore.deleteItemAsync(key);
        },
      };

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
