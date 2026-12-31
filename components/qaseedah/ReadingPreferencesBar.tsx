import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import TypeIcon from 'lucide-react-native/dist/esm/icons/a-large-small';
import { Chip } from '@/components/ui/Choice';
import { Text } from '@/components/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';

import { Colors, Fonts, Night, Radius, Spacing, Typography } from '@/constants/theme';
import type { LanguageFontScales, LayerVisibility, NightPaletteType, ReadingMode } from './types';

type Props = {
  mode: ReadingMode;
  onModeChange: (mode: ReadingMode) => void;
  layers: LayerVisibility;
  onLayersChange: (layers: LayerVisibility) => void;
  textScale: number;
  onTextScaleChange: (next: number) => void;
  languageScales: LanguageFontScales;
  onLanguageScalesChange: (next: LanguageFontScales) => void;
  nightMode: boolean;
  night: NightPaletteType | null;
};

const LAYER_OPTIONS: { key: keyof LayerVisibility; label: string }[] = [
  { key: 'arabic', label: 'Arabic' },
  { key: 'transliteration', label: 'Transliteration' },
  { key: 'english', label: 'English' },
  { key: 'urdu', label: 'اردو' },
];

const STEP = 0.1;

export function ReadingPreferencesBar({
  layers,
  onLayersChange,
  textScale,
  onTextScaleChange,
  languageScales,
  onLanguageScalesChange,
  nightMode,
  night,
}: Props) {
  const [scalesOpen, setScalesOpen] = React.useState(false);
  const borderColor = night ? Night.borderStrong : Colors.borderStrong;

  const allOn = layers.arabic && layers.transliteration && layers.english && layers.urdu;

  const updateLanguageScale = (key: keyof LanguageFontScales, delta: number) => {
    const nextValue = Math.max(0.7, Math.min(1.8, Number((languageScales[key] + delta).toFixed(2))));
    onLanguageScalesChange({ ...languageScales, [key]: nextValue });
  };

  const renderScale = (label: string, urdu: boolean, value: number, change: (delta: number) => void) => (
    <View key={label} style={[styles.scaleRow, night && { borderTopColor: borderColor }]}>
      <Text style={[styles.scaleLabel, urdu && styles.scaleLabelUrdu, night && { color: Night.text }]}>{label}</Text>
      {([[-STEP, 'remove', 'smaller'], [STEP, 'add', 'larger']] as const).map(([delta, icon, word], index) => (
        <React.Fragment key={word}>
          {index === 1 ? <Text style={[styles.scaleValue, night && { color: Night.text }]}>{`${Math.round(value * 100)}%`}</Text> : null}
          <Pressable
            accessibilityLabel={`${label}, ${word}`}
            accessibilityRole="button"
            onPress={() => change(delta)}
            style={({ pressed }) => [styles.scaleBtn, night && { borderColor, backgroundColor: Night.surfaceAlt }, pressed && { opacity: 0.6 }]}
          >
            <MaterialIcons name={icon} size={22} color={night ? Night.text : Colors.forest} />
          </Pressable>
        </React.Fragment>
      ))}
    </View>
  );

  return (
    <View style={[styles.wrap, night && { backgroundColor: Night.bg, borderBottomColor: Night.border }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        <Chip
          icon={(colour) => <TypeIcon color={colour} size={18} strokeWidth={1.75} />}
          label="Text size"
          night={nightMode}
          onPress={() => setScalesOpen(true)}
        />
        <Chip
          label="All"
          night={nightMode}
          onPress={() => onLayersChange(allOn
            ? { arabic: true, transliteration: false, english: false, urdu: false }
            : { arabic: true, transliteration: true, english: true, urdu: true })}
          selected={allOn}
        />
        {LAYER_OPTIONS.map((item) => (
          <Chip
            key={item.key}
            label={item.label}
            night={nightMode}
            onPress={() => onLayersChange({ ...layers, [item.key]: !layers[item.key] })}
            selected={layers[item.key]}
            urdu={item.key === 'urdu'}
          />
        ))}
      </ScrollView>

      <Modal
        visible={scalesOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setScalesOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setScalesOpen(false)}>
          <Pressable
            style={[
              styles.modalSheet,
              night && { backgroundColor: Night.surface, borderColor },
            ]}
            onPress={(e) => e.stopPropagation?.()}
          >
            <Text accessibilityRole="header" style={[styles.modalTitle, night && { color: Night.text }]}>Text size</Text>
            <ScrollView style={styles.modalScroll}>
              {renderScale('Everything', false, textScale, (delta) => {
                onTextScaleChange(Math.max(0.8, Math.min(1.8, Number((textScale + delta).toFixed(2)))));
              })}
              {LAYER_OPTIONS.map((item) => renderScale(item.label, item.key === 'urdu', languageScales[item.key], (delta) => updateLanguageScale(item.key, delta)))}
            </ScrollView>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setScalesOpen(false)}
              style={styles.modalCloseBtn}
            >
              <Text style={[styles.modalCloseText, { color: '#ffffff' }]}>Done</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: Colors.background, borderBottomWidth: 1, borderBottomColor: Colors.border },
  chipsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  scaleRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.borderStrong },
  scaleLabel: { flex: 1, fontFamily: Fonts.medium, color: Colors.textPrimary, fontSize: 16, lineHeight: 23 },
  scaleLabelUrdu: { fontFamily: 'UrduNastaliq', fontSize: 19, lineHeight: 42, textAlign: 'left' },
  scaleBtn: { width: 48, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface },
  scaleValue: { width: 58, textAlign: 'center', fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22, color: Colors.textPrimary, fontVariant: ['tabular-nums'] },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,22,19,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalSheet: { width: '100%', maxWidth: 440, maxHeight: '86%', gap: 14, padding: 16, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.background },
  modalTitle: { ...Typography.titleLarge, color: Colors.forest },
  modalScroll: { flexGrow: 0 },
  modalCloseBtn: { minHeight: 50, justifyContent: 'center', borderRadius: Radius.md, backgroundColor: Colors.primary },
  modalCloseText: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22, textAlign: 'center' },
});
