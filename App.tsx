import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useState } from 'react';
import { SafeAreaView, View } from 'react-native';
import { useBackLayer } from './src/back';
import { Header, TabBar } from './src/components';
import { makeCustomQuest, type CustomInput } from './src/custom';
import { EMPTY_FILTERS, nextProposalSeed, proposeQuests, type Filters, type SortKey } from './src/match';
import { ChallengeSheet } from './src/screens/ChallengeSheet';
import { DetailScreen } from './src/screens/Detail';
import { ExploreScreen } from './src/screens/Explore';
import { FilmScreen } from './src/screens/FilmScreen';
import { PrepScreen } from './src/screens/PrepScreen';
import { QuestFormScreen } from './src/screens/QuestForm';
import { ResultsScreen } from './src/screens/Results';
import { SavedScreen } from './src/screens/Saved';
import { ShareSheet } from './src/screens/ShareSheet';
import { AppProvider, useApp } from './src/state';

type ViewName = 'prefs' | 'results' | 'saved';
type Editing = { id: string | null };

function newQuestId(): string {
  return `custom-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

// New seed for every round of proposals, so each opening shows other ideas.
function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

function Shell() {
  const { colors, settings, ready, allQuests, saveCustom, deleteCustom, prefs, saved, dismissed } = useApp();
  const [view, setView] = useState<ViewName>('prefs');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>('fit');
  const [seed, setSeed] = useState(newSeed);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [prepOpen, setPrepOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [filmOpen, setFilmOpen] = useState(false);

  const findQuest = useCallback(
    (id: string | null) => (id ? allQuests.find((quest) => quest.id === id) : undefined),
    [allQuests],
  );
  const detailQuest = findQuest(detailId);
  const challengeQuest = findQuest(challengeId);
  const editingQuest = editing?.id ? findQuest(editing.id) : undefined;

  const openDetail = useCallback((id: string) => {
    setPrepOpen(false);
    setShareOpen(false);
    setFilmOpen(false);
    setDetailId(id);
  }, []);
  const closeDetail = useCallback(() => {
    setPrepOpen(false);
    setShareOpen(false);
    setFilmOpen(false);
    setDetailId(null);
  }, []);
  const closeChallenge = useCallback(() => setChallengeId(null), []);
  const closeEditing = useCallback(() => setEditing(null), []);
  const closePrep = useCallback(() => setPrepOpen(false), []);
  const closeShare = useCallback(() => setShareOpen(false), []);
  const openFilm = useCallback(() => {
    setPrepOpen(false);
    setShareOpen(false);
    setFilmOpen(true);
  }, []);
  const closeFilm = useCallback(() => setFilmOpen(false), []);
  const mixIdeas = useCallback(() => {
    const exclude = [...saved, ...dismissed];
    const current = proposeQuests(allQuests, prefs, seed, exclude).map((entry) => entry.quest.id);
    setSeed(nextProposalSeed(allQuests, prefs, exclude, current, newSeed()));
    setSort('fit');
  }, [allQuests, prefs, saved, dismissed, seed]);

  // Only the topmost layer listens. The layer below keeps its history entry and its marker.
  const detailBack = useBackLayer(!!detailId && !editing && !challengeId && !prepOpen && !shareOpen && !filmOpen, closeDetail);
  const prepBack = useBackLayer(!!detailId && prepOpen && !editing && !challengeId && !shareOpen && !filmOpen, closePrep);
  const shareBack = useBackLayer(!!detailId && shareOpen && !editing && !challengeId && !prepOpen && !filmOpen, closeShare);
  const filmBack = useBackLayer(!!detailId && filmOpen && !editing && !challengeId && !prepOpen && !shareOpen, closeFilm);
  const challengeBack = useBackLayer(!!challengeId, closeChallenge);
  const editingBack = useBackLayer(!!editing, closeEditing);

  const startCreate = useCallback(() => setEditing({ id: null }), []);
  const startEdit = useCallback((id: string) => {
    setPrepOpen(false);
    setShareOpen(false);
    setFilmOpen(false);
    setEditing({ id });
  }, []);

  const submitForm = (input: CustomInput) => {
    if (editing?.id) {
      saveCustom(makeCustomQuest(input, editing.id));
      editingBack();
      return;
    }
    const quest = makeCustomQuest(input, newQuestId());
    saveCustom(quest);
    setView('results');
    setFilters(EMPTY_FILTERS);
    setFiltersOpen(false);
    setSort('fit');
    setDetailId(quest.id);
    editingBack();
  };

  const deleteQuest = (id: string) => {
    deleteCustom(id);
    setPrepOpen(false);
    setShareOpen(false);
    setFilmOpen(false);
    detailBack();
  };

  const backAction = editing
    ? editingBack
    : shareOpen
      ? shareBack
      : prepOpen
        ? prepBack
        : filmOpen
          ? filmBack
          : detailQuest
            ? detailBack
            : undefined;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={settings.theme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: colors.bg, opacity: ready ? 1 : 0 }}>
        <Header onBack={backAction} />
        {editing ? (
          <QuestFormScreen quest={editingQuest} onSave={submitForm} />
        ) : detailQuest ? (
          filmOpen ? (
            <FilmScreen key={detailQuest.id} quest={detailQuest} />
          ) : prepOpen ? (
            <PrepScreen key={detailQuest.id} quest={detailQuest} />
          ) : (
            <DetailScreen
              quest={detailQuest}
              onChallenge={() => setChallengeId(detailQuest.id)}
              onPrep={() => setPrepOpen(true)}
              onShare={() => setShareOpen(true)}
              onFilm={openFilm}
              onEdit={detailQuest.custom ? () => startEdit(detailQuest.id) : undefined}
              onDelete={detailQuest.custom ? () => deleteQuest(detailQuest.id) : undefined}
            />
          )
        ) : view === 'prefs' ? (
          <ExploreScreen
            onFind={() => {
              setSeed(newSeed());
              setSort('fit');
              setView('results');
            }}
            onOpen={openDetail}
            onCreate={startCreate}
          />
        ) : view === 'results' ? (
          <ResultsScreen
            onOpen={openDetail}
            onEdit={() => setView('prefs')}
            onCreate={startCreate}
            filters={filters}
            onChangeFilters={setFilters}
            onResetFilters={() => setFilters(EMPTY_FILTERS)}
            filtersOpen={filtersOpen}
            onToggleFilters={() => setFiltersOpen((open) => !open)}
            sort={sort}
            onChangeSort={setSort}
            showMap={showMap}
            onChangeView={setShowMap}
            seed={seed}
            onMix={mixIdeas}
          />
        ) : (
          <SavedScreen onOpen={openDetail} onBrowse={() => setView('prefs')} />
        )}
        {editing || detailQuest ? null : (
          <TabBar
            tab={view === 'saved' ? 'saved' : 'explore'}
            onChange={(tab) => {
              if (tab === 'saved') setView('saved');
              else if (view !== 'results') setView('prefs');
            }}
          />
        )}
      </View>
      {challengeId ? <ChallengeSheet quest={challengeQuest ?? null} onClose={challengeBack} /> : null}
      {detailQuest && shareOpen ? <ShareSheet quest={detailQuest} onClose={shareBack} /> : null}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
