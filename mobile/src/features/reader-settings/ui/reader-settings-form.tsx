import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  MAX_FONT_SCALE,
  Segmented,
  Slider,
  SPACING,
  useTheme,
} from '@/shared/ui';

import { FONT_SIZE_STEP, lineHeightFor, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../lib/font-size';
import { readerPalette } from '../lib/reader-palette';
import { BRIGHTNESS_RANGE, WARMTH_RANGE } from '../lib/screen-tint';
import { useReaderSettingsStore } from '../model/reader-settings-store';
import { ReaderTint } from './reader-tint';

const PREVIEW_TEXT = '“He had one notebook for his favorite words.”';

const THEME_OPTIONS = [
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
] as const;

type SliderCardProps = {
  title: string;
  minLabel: string;
  maxLabel: string;
  children: ReactNode;
};

function SliderCard({ title, minLabel, maxLabel, children }: SliderCardProps) {
  return (
    <Card>
      <AppText variant="title">{title}</AppText>
      {children}
      <View style={styles.bounds}>
        <AppText variant="caption" tone="muted">
          {minLabel}
        </AppText>
        <AppText variant="caption" tone="muted">
          {maxLabel}
        </AppText>
      </View>
    </Card>
  );
}

export function ReaderSettingsForm() {
  const { colors, radii, typography } = useTheme();
  const fontSize = useReaderSettingsStore((state) => state.fontSize);
  const theme = useReaderSettingsStore((state) => state.theme);
  const palette = readerPalette(theme);
  const brightness = useReaderSettingsStore((state) => state.brightness);
  const warmth = useReaderSettingsStore((state) => state.warmth);
  const setFontSize = useReaderSettingsStore((state) => state.setFontSize);
  const setTheme = useReaderSettingsStore((state) => state.setTheme);
  const setBrightness = useReaderSettingsStore((state) => state.setBrightness);
  const setWarmth = useReaderSettingsStore((state) => state.setWarmth);
  const resetSettings = useReaderSettingsStore((state) => state.resetSettings);

  return (
    <>
      <AppText variant="heading">Комфортно твоим глазам</AppText>
      <AppText variant="caption" tone="muted">
        Настройки применяются только к чтению.
      </AppText>
      <SliderCard
        title={`Размер шрифта · ${String(fontSize)}`}
        minLabel={`A · ${String(MIN_FONT_SIZE)}`}
        maxLabel={`A · ${String(MAX_FONT_SIZE)}`}
      >
        <Slider
          label="Размер шрифта"
          value={fontSize}
          min={MIN_FONT_SIZE}
          max={MAX_FONT_SIZE}
          step={FONT_SIZE_STEP}
          onChange={setFontSize}
        />
      </SliderCard>
      <SliderCard title="Яркость" minLabel="Темнее" maxLabel="Светлее">
        <Slider label="Яркость" value={brightness} {...BRIGHTNESS_RANGE} onChange={setBrightness} />
      </SliderCard>
      <SliderCard title="Температура" minLabel="Нейтральнее" maxLabel="Теплее">
        <Slider label="Температура" value={warmth} {...WARMTH_RANGE} onChange={setWarmth} />
      </SliderCard>
      <Segmented title="Тема чтения" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
      <View
        style={[
          styles.preview,
          {
            backgroundColor: palette.background,
            borderColor: colors.border,
            borderRadius: radii.r16,
          },
        ]}
      >
        <View style={styles.previewContent}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[typography.micro, { color: palette.muted }]}
          >
            ПРЕДПРОСМОТР
          </Text>
          <Text
            allowFontScaling={false}
            style={[
              typography.reader,
              { color: palette.text, fontSize, lineHeight: lineHeightFor(fontSize) },
            ]}
          >
            {PREVIEW_TEXT}
          </Text>
        </View>
        <ReaderTint brightness={brightness} warmth={warmth} />
      </View>
      <AppText variant="caption" tone="muted">
        Изменения применяются сразу.
      </AppText>
      <Button label="Вернуть стандартные" variant="secondary" onPress={resetSettings} />
    </>
  );
}

const styles = StyleSheet.create({
  bounds: { flexDirection: 'row', justifyContent: 'space-between' },
  preview: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  previewContent: { padding: SPACING.md, gap: SPACING.sm },
});
