import * as SecureStore from "expo-secure-store";

const REFRESH_TOKEN_KEY = "refresh_token";

export const tokenStorage = {
    async getRefreshToken(): Promise<string | null> {
        return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    },

    async saveRefreshToken(token: string): Promise<void> {
        await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
    },

    async clearRefreshToken(): Promise<void> {
        await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    },
};
