import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Platform,
  TextInput,
} from "react-native";
import { useState } from "react";
import { Calendar } from "lucide-react-native";

// Conditional import: datetimepicker has no web support
let DateTimePicker: any = null;
if (Platform.OS !== "web") {
  DateTimePicker = require("@react-native-community/datetimepicker").default;
}

// ─── Utilities ────────────────────────────────────────────────────────────────

/** Date → "YYYY-MM-DD" */
export function dateToISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "YYYY-MM-DD" → Date (local midnight) */
export function isoToDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Date → "DD/MM/AAAA" for display */
function formatDisplay(d: Date): string {
  const day = String(d.getDate()).padStart(2, "0");
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const y = d.getFullYear();
  return `${day}/${m}/${y}`;
}

/** "DD/MM/AAAA" → Date | null */
function parseWebInput(raw: string): Date | null {
  const parts = raw.trim().split("/");
  if (parts.length !== 3) return null;
  const [d, m, y] = parts.map(Number);
  if (!d || !m || !y || y < 2020) return null;
  return new Date(y, m - 1, d);
}

// ─── Component ────────────────────────────────────────────────────────────────

interface DatePickerInputProps {
  label?: string;
  value: Date | null;
  onChange: (date: Date) => void;
  minimumDate?: Date;
  placeholder?: string;
  error?: string;
}

export function DatePickerInput({
  label,
  value,
  onChange,
  minimumDate,
  placeholder = "Selecionar data",
  error,
}: DatePickerInputProps) {
  const [showIOS, setShowIOS] = useState(false);
  const [showAndroid, setShowAndroid] = useState(false);
  const [webText, setWebText] = useState(value ? formatDisplay(value) : "");

  const displayText = value ? formatDisplay(value) : "";

  // ── Web fallback ──────────────────────────────────────────────────────────
  if (Platform.OS === "web") {
    return (
      <View>
        {label && (
          <Text className="text-text-secondary text-sm font-medium mb-1.5">
            {label}
          </Text>
        )}
        <View
          className={`bg-surface-elevated border rounded-2xl flex-row items-center px-4 gap-3 ${
            error ? "border-red-500" : "border-surface-border"
          }`}
        >
          <Calendar color="#606060" size={16} />
          <TextInput
            className="flex-1 py-3.5 text-text-primary text-base"
            placeholder={placeholder}
            placeholderTextColor="#606060"
            value={webText}
            onChangeText={(v) => {
              setWebText(v);
              const parsed = parseWebInput(v);
              if (parsed) onChange(parsed);
            }}
            keyboardType="number-pad"
          />
        </View>
        <Text className="text-text-muted text-xs mt-1 ml-1">Formato: DD/MM/AAAA</Text>
        {error && <Text className="text-red-400 text-xs mt-1">{error}</Text>}
      </View>
    );
  }

  // ── Android ───────────────────────────────────────────────────────────────
  if (Platform.OS === "android") {
    return (
      <View>
        {label && (
          <Text className="text-text-secondary text-sm font-medium mb-1.5">
            {label}
          </Text>
        )}
        <TouchableOpacity
          onPress={() => setShowAndroid(true)}
          className={`bg-surface-elevated border rounded-2xl flex-row items-center px-4 gap-3 ${
            error ? "border-red-500" : "border-surface-border"
          }`}
        >
          <Calendar color="#606060" size={16} />
          <Text
            className={`flex-1 py-3.5 text-base ${
              displayText ? "text-text-primary" : "text-text-muted"
            }`}
          >
            {displayText || placeholder}
          </Text>
        </TouchableOpacity>
        {error && <Text className="text-red-400 text-xs mt-1">{error}</Text>}
        {showAndroid && DateTimePicker && (
          <DateTimePicker
            value={value ?? new Date()}
            mode="date"
            display="default"
            minimumDate={minimumDate}
            onChange={(_: any, selected?: Date) => {
              setShowAndroid(false);
              if (selected) onChange(selected);
            }}
          />
        )}
      </View>
    );
  }

  // ── iOS ───────────────────────────────────────────────────────────────────
  return (
    <View>
      {label && (
        <Text className="text-text-secondary text-sm font-medium mb-1.5">
          {label}
        </Text>
      )}
      <TouchableOpacity
        onPress={() => setShowIOS(true)}
        className={`bg-surface-elevated border rounded-2xl flex-row items-center px-4 gap-3 ${
          error ? "border-red-500" : "border-surface-border"
        }`}
      >
        <Calendar color="#606060" size={16} />
        <Text
          className={`flex-1 py-3.5 text-base ${
            displayText ? "text-text-primary" : "text-text-muted"
          }`}
        >
          {displayText || placeholder}
        </Text>
      </TouchableOpacity>
      {error && <Text className="text-red-400 text-xs mt-1">{error}</Text>}

      {/* iOS modal picker */}
      <Modal
        visible={showIOS}
        animationType="slide"
        transparent
        onRequestClose={() => setShowIOS(false)}
      >
        <View className="flex-1 justify-end">
          <View className="bg-surface border-t border-surface-border">
            <View className="flex-row justify-between px-5 py-3 border-b border-surface-border">
              <TouchableOpacity onPress={() => setShowIOS(false)}>
                <Text className="text-primary text-base">Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowIOS(false)}>
                <Text className="text-primary font-semibold text-base">OK</Text>
              </TouchableOpacity>
            </View>
            {DateTimePicker && (
              <DateTimePicker
                value={value ?? new Date()}
                mode="date"
                display="spinner"
                minimumDate={minimumDate}
                textColor="#FFFFFF"
                onChange={(_: any, selected?: Date) => {
                  if (selected) onChange(selected);
                }}
                style={{ height: 200 }}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
