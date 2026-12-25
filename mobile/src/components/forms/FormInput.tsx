import React, { forwardRef, useState } from 'react';
import { Platform, View, TextInput, Text, TouchableOpacity, StyleSheet } from 'react-native';
import type { TextInputInstance, TextInputProps, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

interface FormInputProps extends TextInputProps {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  error?: string;
  containerStyle?: ViewStyle;
  isPassword?: boolean;
}

export const FormInput = forwardRef<TextInputInstance, FormInputProps>(
  ({ label, icon, error, containerStyle, isPassword = false, onFocus, onBlur, style, ...rest }, ref) => {
    const [isVisible, setIsVisible] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    return (
      <View style={containerStyle}>
        <Text style={styles.label}>{label}</Text>
        <View
          style={[
            styles.inputWrapper,
            isFocused && styles.inputFocused,
            !!error && styles.inputError,
          ]}
        >
          {icon && <Ionicons name={icon} size={19} color={isFocused ? '#047857' : '#64748B'} />}
          <TextInput
            ref={ref}
            accessibilityLabel={label}
            placeholderTextColor="#64748B"
            keyboardAppearance="light"
            {...rest}
            style={[styles.input, style]}
            secureTextEntry={isPassword && !isVisible}
            onFocus={(event) => {
              setIsFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            autoCapitalize={isPassword ? 'none' : rest.autoCapitalize}
            autoCorrect={isPassword ? false : rest.autoCorrect}
          />
          {isPassword && (
            <TouchableOpacity
              onPress={() => setIsVisible((v) => !v)}
              style={styles.eyeButton}
              accessibilityRole="button"
              accessibilityLabel={(isVisible ? 'Hide ' : 'Show ') + label.toLowerCase()}
            >
              <Ionicons
                name={isVisible ? 'eye-off-outline' : 'eye-outline'}
                size={21}
                color="#475569"
              />
            </TouchableOpacity>
          )}
        </View>
        {!!error && <Text style={styles.errorText}>{error}</Text>}
      </View>
    );
  }
);

FormInput.displayName = 'FormInput';

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: '#1F2937', marginBottom: 7 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingLeft: 14,
  },
  inputFocused: { borderColor: '#059669', backgroundColor: '#F0FDF4' },
  inputError: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  input: {
    flex: 1,
    minWidth: 0,
    // The whole field already has a focus border.
    ...(Platform.OS === 'web' && { outlineStyle: 'solid' as const, outlineWidth: 0 }),
    minHeight: 48,
    fontSize: 15,
    color: '#111827',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  eyeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  errorText: { fontSize: 13, color: '#B91C1C', marginTop: 4, marginLeft: 2 },
});
