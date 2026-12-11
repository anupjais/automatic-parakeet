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

import { login } from "@/features/auth/services/auth-service";
import { tokenStorage } from "@/features/auth/services/token-storage";

import { useAuth } from "@/features/auth/auth-context";
import { spacing } from "@/theme/spacing";

export default function LoginScreen() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);

    const { signIn } = useAuth();

    async function handleLogin() {
        if (!email.trim() || !password) {
            Alert.alert("Missing details", "Enter your email and password.");
            return;
        }

        try {
            setLoading(true);

            const tokens = await login({
                email: email.trim().toLowerCase(),
                password,
            });

            await tokenStorage.saveRefreshToken(tokens.refreshToken);
            signIn(tokens);

            router.replace("/(tabs)");
        } catch (error) {
            Alert.alert(
                "Login failed",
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
                        Welcome back
                    </AppText>

                    <AppText color="#777777">
                        Sign in to continue shopping.
                    </AppText>

                    <View style={styles.form}>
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
                            placeholder="Enter your password"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry
                            autoCapitalize="none"
                            autoComplete="password"
                        />

                        <AppButton
                            title="Sign in"
                            fullWidth
                            loading={loading}
                            onPress={handleLogin}
                        />
                    </View>

                    <View style={styles.footer}>
                        <AppText variant="label" color="#777777">
                            Don't have an account?
                        </AppText>

                        <Link href="/(auth)/register">
                            <AppText variant="label" weight="semibold">
                                Create account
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
