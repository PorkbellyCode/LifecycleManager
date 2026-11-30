import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  title: string;
  children: ReactNode;
  saving: boolean;
  saveFailed: boolean;
  onSave: () => void;
  onCancel: () => void;
};

/** 설정 값 고치기 모달의 공통 틀: 큰 제목, 입력칸, 저장(강조 버튼 하나), 취소(링크) */
export function EditorLayout({ title, children, saving, saveFailed, onSave, onCancel }: Props) {
  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8 pt-6">
        <Text accessibilityRole="header" className="text-largeTitle font-bold text-ink">
          {title}
        </Text>
        <View className="mt-4 border-t border-line">{children}</View>
        {saveFailed ? (
          <Text accessibilityRole="alert" className="mt-3 text-caption text-muted">
            저장하지 못했어요
          </Text>
        ) : null}
        <View className="mt-8">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="저장"
            accessibilityState={{ disabled: saving }}
            disabled={saving}
            onPress={onSave}
            className={`h-14 items-center justify-center rounded-2xl bg-primary active:opacity-80 ${
              saving ? 'opacity-40' : ''
            }`}
          >
            <Text className="text-body font-semibold text-onPrimary">저장</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="취소"
            onPress={onCancel}
            className="h-12 items-center justify-center active:opacity-60"
          >
            <Text className="text-body text-primary">취소</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
