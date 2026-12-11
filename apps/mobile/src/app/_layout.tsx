import { Stack } from "expo-router";
import { ThemeProvider } from "@/theme/theme-provider";
import { AuthProvider } from "@/features/auth/auth-context";

export default function RootLayout() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <Stack
                    screenOptions={{
                        headerShown: false,
                    }}
                />
            </AuthProvider>
        </ThemeProvider>
    );
}
