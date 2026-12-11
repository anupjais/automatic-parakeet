import { Stack } from "expo-router";

export default function AccountLayout() {
    return (
        <Stack>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="orders" options={{ title: "My Orders" }} />
            <Stack.Screen name="cart" options={{ title: "My Cart" }} />
            <Stack.Screen
                name="products"
                options={{ title: "Browse Products" }}
            />
        </Stack>
    );
}
