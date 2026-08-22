import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { color, space } from '../src/theme/tokens';
import { Card, Screen, T } from '../src/theme/ui';
import { useApp } from '../src/store/useApp';

export default function RootLayout() {
  const { ready, error, bootstrap } = useApp();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {!ready ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg }}>
            <ActivityIndicator color={color.accent} />
          </View>
        ) : error ? (
          <Screen>
            <Card tone="wrong">
              <T bold>앱을 여는 데 실패했어요</T>
              <T size="caption" tone="muted" style={{ marginTop: space.sm }}>
                {error}
              </T>
            </Card>
          </Screen>
        ) : (
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: color.bg },
              headerShadowVisible: false,
              headerTintColor: color.text,
              contentStyle: { backgroundColor: color.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="session/[subject]" options={{ title: '오늘의 학습', headerBackTitle: '홈' }} />
            <Stack.Screen name="session/done" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
            <Stack.Screen name="review" options={{ title: '검수' }} />
          </Stack>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
