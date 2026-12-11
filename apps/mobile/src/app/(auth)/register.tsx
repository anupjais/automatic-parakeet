import { useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    View,
} from "react-native";
import { Link, router } from "expo-router";

import { Screen } from "@/components/layout/screen";
import { AppText } from "@/components/ui/app-text";
import { AppInput } from "@/components/ui/app-input";
import { AppButton } from "@/components/ui/app-button";

import { register } from "@/features/auth/services/auth-service";
import { spacing } from "@/theme/spacing";

export default function RegisterScreen() {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleRegister() {
        if (!name.trim() || !email.trim() || !password) {
            Alert.alert("Missing details", "Please complete all fields.");
            return;
        }

        if (name.trim().length < 2) {
            Alert.alert(
                "Invalid name",
                "Name must contain at least 2 characters.",
            );
            return;
        }

        if (password.length < 8) {
            Alert.alert(
                "Weak password",
                "Password must contain at least 8 characters.",
            );
            return;
        }

        if (password !== confirmPassword) {
            Alert.alert("Password mismatch", "Your passwords do not match.");
            return;
        }

        try {
            setLoading(true);

            const result = await register({
                name: name.trim(),
                email: email.trim().toLowerCase(),
                password,
            });

            Alert.alert("Account created", result.message, [
                {
                    text: "Continue to sign in",
                    onPress: () => router.replace("/(auth)/login"),
                },
            ]);
        } catch (error) {
            Alert.alert(
                "Registration failed",
                error instanceof Error ? error.message : "Please try again.",
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <Screen>
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={styles.container}
            >
                <View style={styles.content}>
                    <AppText variant="heading" weight="bold">
                        Create account
                    </AppText>

                    <AppText color="#777777">
                        Join us and start shopping.
                    </AppText>

                    <View style={styles.form}>
                        <AppInput
                            label="Full name"
                            placeholder="Your name"
                            value={name}
                            onChangeText={setName}
                            autoCapitalize="words"
                            autoComplete="name"
                        />

                        <AppInput
                            label="Email address"
                            placeholder="you@example.com"
                            value={email}
                            onChangeText={setEmail}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoComplete="email"
                        />

                        <AppInput
                            label="Password"
                            placeholder="Minimum 8 characters"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                            autoCapitalize="none"
                            autoComplete="new-password"
                        />

                        <AppInput
                            label="Confirm password"
                            placeholder="Re-enter your password"
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            secureTextEntry
                            autoCapitalize="none"
                            autoComplete="new-password"
                        />

                        <AppButton
                            title="Create account"
                            fullWidth
                            loading={loading}
                            onPress={handleRegister}
                        />
                    </View>

                    <View style={styles.footer}>
                        <AppText variant="label" color="#777777">
                            Already have an account?
                        </AppText>

                        <Link href="/(auth)/login">
                            <AppText variant="label" weight="semibold">
                                Sign in
                            </AppText>
                        </Link>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        padding: spacing[5],
    },
    content: {
        gap: spacing[3],
    },
    form: {
        gap: spacing[4],
        marginTop: spacing[5],
    },
    footer: {
        flexDirection: "row",
        justifyContent: "center",
        gap: spacing[2],
        marginTop: spacing[5],
    },
});
