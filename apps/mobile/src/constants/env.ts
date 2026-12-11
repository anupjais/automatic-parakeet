const apiUrl = process.env.EXPO_PUBLIC_API_URL;

if (!apiUrl) {
    throw new Error(
        "EXPO_PUBLIC_API_URL is not configured. Add it to the mobile app environment.",
    );
}

export const env = {
    API_BASE_URL: apiUrl.replace(/\/+$/, ""),
} as const;
