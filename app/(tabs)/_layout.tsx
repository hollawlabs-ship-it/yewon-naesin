import React from 'react';
import { Text } from 'react-native';
import { Tabs } from 'expo-router';
import { color, font, space } from '../../src/theme/tokens';

/** 아이콘 폰트를 따로 넣지 않는다. 이모지 한 글자로 충분하다. */
const icon = (glyph: string) =>
  function TabIcon({ color: c }: { color: string }) {
    return <Text style={{ fontSize: 20, color: c }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: color.bg },
        headerShadowVisible: false,
        headerTitleStyle: { color: color.text },
        sceneStyle: { backgroundColor: color.bg },
        tabBarActiveTintColor: color.accent,
        tabBarInactiveTintColor: color.textFaint,
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.line, height: 84, paddingTop: space.sm },
        tabBarLabelStyle: { ...font.micro, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '오늘', tabBarIcon: icon('📘') }} />
      <Tabs.Screen name="capture" options={{ title: '캡처', tabBarIcon: icon('📷') }} />
      <Tabs.Screen name="analysis" options={{ title: '분석', tabBarIcon: icon('📊') }} />
      <Tabs.Screen name="settings" options={{ title: '설정', tabBarIcon: icon('⚙️') }} />
    </Tabs>
  );
}
