import type { ReactNode } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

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
import { useSystemBrightness } from '../model/use-system-brightness';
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
  const systemBrightness = useSystemBrightness(brightness === null);
  const shownBrightness = brightness ?? systemBrightness;
  const warmth = useReaderSettingsStore((state) => state.warmth);
  const setFontSize = useReaderSettingsStore((state) => state.setFontSize);
  const setTheme = useReaderSettingsStore((state) => state.setTheme);
  const setBrightness = useReaderSettingsStore((state) => state.setBrightness);
  const setWarmth = useReaderSettingsStore((state) => state.setWarmth);
  const keepAwake = useReaderSettingsStore((state) => state.keepAwake);
  const setKeepAwake = useReaderSettingsStore((state) => state.setKeepAwake);
  const edgeGestures = useReaderSettingsStore((state) => state.edgeGestures);
  const setEdgeGestures = useReaderSettingsStore((state) => state.setEdgeGestures);
  const resetSettings = useReaderSettingsStore((state) => state.resetSettings);

  return (
    <View style={styles.formGap}>
      <AppText variant="heading">Комфортно твоим глазам</AppText>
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
      {shownBrightness === null ? null : (
        <SliderCard title="Яркость" minLabel="Темнее" maxLabel="Светлее">
          <Slider
            label="Яркость"
            value={shownBrightness}
            {...BRIGHTNESS_RANGE}
            onChange={setBrightness}
          />
        </SliderCard>
      )}
      <SliderCard title="Температура" minLabel="Нейтральнее" maxLabel="Теплее">
        <Slider label="Температура" value={warmth} {...WARMTH_RANGE} onChange={setWarmth} />
      </SliderCard>
      <Card>
        <View style={styles.switchRow}>
          <View style={styles.switchLabel}>
            <AppText variant="title">Не отключать экран при чтении</AppText>
          </View>
          <Switch
            accessibilityLabel="Не отключать экран при чтении"
            value={keepAwake}
            onValueChange={setKeepAwake}
            trackColor={{ false: colors.disabled, true: colors.primary }}
          />
        </View>
      </Card>
      <Card>
        <View style={styles.switchRow}>
          <View style={styles.switchLabel}>
            <AppText variant="title">Жесты по краям</AppText>
            <AppText tone="muted">Правый край экрана меняет яркость</AppText>
          </View>
          <Switch
            accessibilityLabel="Жесты по краям"
            value={edgeGestures}
            onValueChange={setEdgeGestures}
            trackColor={{ false: colors.disabled, true: colors.primary }}
          />
        </View>
      </Card>
      <Segmented title="Тема чтения" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
      <View
        style={[
          styles.preview,
          {
            backgroundColor: palette.background,
            borderColor: colors.border,
            borderRadius: radii.r16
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
        <ReaderTint warmth={warmth} />
      </View>
      <Button label="Вернуть стандартные" variant="secondary" onPress={resetSettings} />
    </View>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  switchLabel: { flex: 1 },
  bounds: { flexDirection: 'row', justifyContent: 'space-between' },
  preview: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  previewContent: { padding: SPACING.md, gap: SPACING.sm },
  formGap: { gap: SPACING.sm },
});
