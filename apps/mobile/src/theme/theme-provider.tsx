import {
    createContext,
    useContext,
    useMemo,
    useState,
    type PropsWithChildren,
} from "react";
import { useColorScheme } from "react-native";

import { darkTheme } from "./dark-theme";
import { lightTheme } from "./light-theme";

type ThemeMode = "light" | "dark" | "system";

const themes = {
    light: lightTheme,
    dark: darkTheme,
};

type Theme = typeof lightTheme | typeof darkTheme;

interface ThemeContextValue {
    theme: Theme;
    mode: ThemeMode;
    setMode: (mode: ThemeMode) => void;
    isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: PropsWithChildren) {
    const systemColorScheme = useColorScheme();
    const [mode, setMode] = useState<ThemeMode>("system");

    const isDark =
        mode === "system" ? systemColorScheme === "dark" : mode === "dark";

    const theme = useMemo(
        () => (isDark ? themes.dark : themes.light),
        [isDark],
    );

    const value = useMemo(
        () => ({
            theme,
            mode,
            setMode,
            isDark,
        }),
        [theme, mode, isDark],
    );

    return (
        <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
    );
}

export function useTheme(): ThemeContextValue {
    const context = useContext(ThemeContext);

    if (!context) {
        throw new Error("useTheme must be used within a ThemeProvider");
    }

    return context;
}
