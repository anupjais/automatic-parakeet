import {
    StyleSheet,
    TextInput,
    View,
    type TextInputProps,
    type StyleProp,
    type TextStyle,
    type ViewStyle,
} from "react-native";

import { AppText } from "./app-text";
import { radius } from "@/theme/radius";
import { spacing } from "@/theme/spacing";
import { useTheme } from "@/theme/theme-provider";

interface AppInputProps extends TextInputProps {
    label?: string;
    error?: string;
    helperText?: string;
    containerStyle?: StyleProp<ViewStyle>;
    inputStyle?: StyleProp<TextStyle>;
}

export function AppInput({
    label,
    error,
    helperText,
    containerStyle,
    inputStyle,
    editable = true,
    ...props
}: AppInputProps) {
    const { theme } = useTheme();

    return (
        <View style={[styles.container, containerStyle]}>
            {label && (
                <AppText variant="label" weight="medium">
                    {label}
                </AppText>
            )}

            <TextInput
                {...props}
                editable={editable}
                placeholderTextColor={theme.colors.textMuted}
                style={[
                    styles.input,
                    {
                        color: theme.colors.text,
                        backgroundColor: theme.colors.surface,
                        borderColor: error
                            ? theme.colors.error
                            : theme.colors.border,
                        opacity: editable ? 1 : 0.6,
                    },
                    inputStyle,
                ]}
            />

            {error ? (
                <AppText variant="caption" color={theme.colors.error}>
                    {error}
                </AppText>
            ) : helperText ? (
                <AppText variant="caption" color={theme.colors.textSecondary}>
                    {helperText}
                </AppText>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        gap: spacing[2],
    },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderRadius: radius.md,
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        fontSize: 16,
    },
});
