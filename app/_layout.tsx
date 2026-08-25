import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { color, space } from '../src/theme/tokens';
import { Card, Screen, T } from '../src/theme/ui';
import { useApp } from '../src/store/useApp';

export default function RootLayout() {
  const { ready, error, settings, bootstrap } = useApp();
  const segments = useSegments();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // 과목을 아직 안 골랐으면 인트로가 첫 화면이다.
  // 이미 인트로에 있을 때 또 보내면 라우터가 무한 루프를 돈다.
  useEffect(() => {
    if (!ready || error) return;
    if (settings.activeSubject) return;
    if (segments[0] === 'intro') return;
    router.replace('/intro');
  }, [ready, error, settings.activeSubject, segments]);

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
            <Stack.Screen name="intro" options={{ headerShown: false }} />
            <Stack.Screen name="session/[subject]" options={{ title: '오늘의 학습', headerBackTitle: '홈' }} />
            <Stack.Screen name="session/done" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
            <Stack.Screen name="review" options={{ title: '검수' }} />
            <Stack.Screen name="upload" options={{ title: '문제집 올리기', headerBackTitle: '홈' }} />
          </Stack>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
