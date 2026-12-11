import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "commerce_access_token";

export const tokenStorage = {
    async saveAccessToken(accessToken: string): Promise<void> {
        await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
    },

    async getAccessToken(): Promise<string | null> {
        return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
    },

    async clearAccessToken(): Promise<void> {
        await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    },
};
