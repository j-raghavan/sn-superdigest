import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {COLORS, RADIUS, SPACE} from './theme';

// The keywords a reader has added to a digest, with a box to add another. Each
// keyword is a chip; tapping its ✕ removes it. The input adds on its own button or
// on submit, trimming and ignoring a blank, so the keyboard's return key works too.
// A digest becomes searchable by a keyword it carries even when the word is not in
// its text.
export default function KeywordEditor({
  prefix,
  keywords,
  onAdd,
  onRemove,
}: {
  prefix: string;
  keywords: string[];
  onAdd: (keyword: string) => void;
  onRemove: (keyword: string) => void;
}): React.JSX.Element {
  const [draft, setDraft] = useState('');
  const submit = () => {
    const keyword = draft.trim();
    if (keyword !== '') {
      onAdd(keyword);
    }
    setDraft('');
  };
  return (
    <View style={styles.wrap} testID={`${prefix}-keywords`}>
      {keywords.map(keyword => (
        <Pressable
          key={keyword}
          testID={`${prefix}-keyword-${keyword}`}
          style={styles.chip}
          onPress={() => onRemove(keyword)}>
          <Text style={styles.chipOnText} numberOfLines={1}>
            {keyword} ✕
          </Text>
        </Pressable>
      ))}
      <View style={styles.inputRow}>
        <TextInput
          testID={`${prefix}-keyword-input`}
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submit}
          placeholder="Add keyword"
          placeholderTextColor={COLORS.muted}
        />
        <Pressable testID={`${prefix}-keyword-add`} onPress={submit}>
          <Text style={styles.chipText}>Add</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: SPACE.sm,
  },
  chip: {
    marginRight: SPACE.sm,
    marginBottom: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.ink,
    borderRadius: RADIUS,
    backgroundColor: COLORS.ink,
  },
  chipText: {fontSize: 15, color: COLORS.ink, fontWeight: '600'},
  chipOnText: {fontSize: 15, color: COLORS.paper, fontWeight: '600'},
  inputRow: {flexDirection: 'row', alignItems: 'center', marginBottom: SPACE.sm},
  input: {
    marginRight: SPACE.md,
    minWidth: 160,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    fontSize: 15,
    color: COLORS.ink,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
  },
});
