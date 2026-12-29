import React, {useMemo, useState} from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {Theme} from '../native/engine';
import {countLabel} from '../domain/relations';
import {COLORS, SPACE} from './theme';

// The themes index: a searchable, scrollable list of every theme, so a large
// collection's themes stay findable by name instead of a tab rail hundreds long.
// Each row opens its theme; the filter narrows by label or keyword as you type.
export default function ThemesList({
  themes,
  onOpen,
  onCreate,
}: {
  themes: Theme[];
  onOpen: (index: number) => void;
  onCreate: (name: string) => void;
}): React.JSX.Element {
  const [filter, setFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState('');
  const query = filter.trim().toLowerCase();
  // Keep each theme's original index so opening a filtered row still maps back
  // to themes[index], which is how a theme page is selected.
  const rows = useMemo(
    () =>
      themes
        .map((theme, index) => ({theme, index}))
        .filter(
          ({theme}) =>
            query === '' ||
            `${theme.label} ${theme.keywords.join(' ')}`
              .toLowerCase()
              .includes(query),
        ),
    [themes, query],
  );

  return (
    <View style={styles.root}>
      <View style={styles.searchRow}>
        <TextInput
          testID="superdigest-theme-filter"
          style={styles.search}
          placeholder="Filter themes"
          placeholderTextColor={COLORS.muted}
          value={filter}
          onChangeText={setFilter}
        />
        {filter !== '' ? (
          <Pressable
            testID="superdigest-theme-filter-clear"
            style={styles.clear}
            onPress={() => setFilter('')}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {creating ? (
        <View style={styles.createRow}>
          <TextInput
            testID="superdigest-theme-new-name"
            style={styles.createInput}
            placeholder="New theme name"
            placeholderTextColor={COLORS.muted}
            value={draft}
            onChangeText={setDraft}
            autoFocus
          />
          <Pressable
            testID="superdigest-theme-new-save"
            style={styles.createAction}
            onPress={() => {
              const name = draft.trim();
              if (name !== '') {
                onCreate(name);
              }
              setDraft('');
              setCreating(false);
            }}>
            <Text style={styles.clearText}>Create</Text>
          </Pressable>
          <Pressable
            testID="superdigest-theme-new-cancel"
            style={styles.createAction}
            onPress={() => {
              setDraft('');
              setCreating(false);
            }}>
            <Text style={styles.clearText}>Cancel</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          testID="superdigest-theme-new"
          style={styles.createButton}
          onPress={() => setCreating(true)}>
          <Text style={styles.createText}>+ New theme</Text>
        </Pressable>
      )}
      <Text style={styles.count}>{countLabel(rows.length, 'theme')}</Text>
      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No themes match that filter.</Text>
        </View>
      ) : (
        <FlatList
          testID="superdigest-themes"
          style={styles.list}
          contentContainerStyle={styles.listContent}
          data={rows}
          keyExtractor={row => row.theme.signature || `theme-${row.index}`}
          initialNumToRender={12}
          windowSize={7}
          removeClippedSubviews={false}
          renderItem={({item}) => (
            <Pressable
              testID={`superdigest-theme-row-${item.index}`}
              style={styles.row}
              onPress={() => onOpen(item.index)}>
              <View style={styles.rowHead}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.theme.label || 'Theme'}
                </Text>
                {item.theme.custom ? (
                  <Text style={styles.custom}>
                    {item.theme.query !== '' ? 'Saved search' : 'Custom'}
                  </Text>
                ) : null}
                {item.theme.pinned ? (
                  <Text style={styles.pinned}>Pinned</Text>
                ) : null}
                <Text style={styles.rowCount}>
                  {countLabel(item.theme.members.length, 'digest')}
                </Text>
              </View>
              {item.theme.summary !== '' ? (
                <Text style={styles.rowSnippet} numberOfLines={2}>
                  {item.theme.summary}
                </Text>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.lg,
  },
  search: {
    flex: 1,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: 8,
    fontSize: 16,
    color: COLORS.ink,
  },
  clear: {marginLeft: SPACE.md, paddingVertical: SPACE.sm},
  clearText: {fontSize: 15, color: COLORS.ink, fontWeight: '600'},
  createButton: {
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  createText: {fontSize: 15, color: COLORS.ink, fontWeight: '600'},
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.md,
  },
  createInput: {
    flex: 1,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: 8,
    fontSize: 16,
    color: COLORS.ink,
  },
  createAction: {marginLeft: SPACE.md, paddingVertical: SPACE.sm},
  custom: {
    marginLeft: SPACE.md,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.ink,
  },
  count: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  list: {flex: 1},
  listContent: {paddingBottom: SPACE.lg},
  row: {
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.md,
    paddingBottom: SPACE.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hair,
  },
  rowHead: {flexDirection: 'row', alignItems: 'baseline'},
  rowTitle: {flex: 1, fontSize: 19, fontWeight: '600', color: COLORS.ink},
  pinned: {
    marginLeft: SPACE.md,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.muted,
  },
  rowCount: {marginLeft: SPACE.md, fontSize: 14, color: COLORS.muted},
  rowSnippet: {
    marginTop: SPACE.xs,
    fontSize: 15,
    color: COLORS.muted,
    fontStyle: 'italic',
  },
  empty: {alignItems: 'center', justifyContent: 'center', padding: SPACE.xl},
  emptyText: {fontSize: 16, color: COLORS.muted},
});
