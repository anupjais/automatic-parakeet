import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";

import type { AuthTokens, AuthUser } from "./types";
import { refreshSession, logout } from "./services/auth-service";
import { tokenStorage } from "./services/token-storage";

interface AuthContextValue {
    user: AuthUser | null;
    accessToken: string | null;
    isLoading: boolean;
    signIn: (tokens: AuthTokens) => void;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    function signIn(tokens: AuthTokens) {
        setAccessToken(tokens.accessToken);
        setUser(tokens.user);
    }

    async function signOut() {
        const refreshToken = await tokenStorage.getRefreshToken();

        try {
            if (refreshToken) {
                await logout(refreshToken);
            }
        } finally {
            await tokenStorage.clearRefreshToken();
            setAccessToken(null);
            setUser(null);
        }
    }

    useEffect(() => {
        let mounted = true;

        async function restoreSession() {
            try {
                const refreshToken = await tokenStorage.getRefreshToken();

                if (!refreshToken) return;

                const tokens = await refreshSession(refreshToken);

                if (!mounted) return;

                await tokenStorage.saveRefreshToken(tokens.refreshToken);
                setAccessToken(tokens.accessToken);
                setUser(tokens.user);
            } catch {
                await tokenStorage.clearRefreshToken();
            } finally {
                if (mounted) setIsLoading(false);
            }
        }

        void restoreSession();

        return () => {
            mounted = false;
        };
    }, []);

    return (
        <AuthContext.Provider
            value={{ user, accessToken, isLoading, signIn, signOut }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }

    return context;
}
