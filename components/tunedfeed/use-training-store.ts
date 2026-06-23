"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { RatedVideo } from "@/lib/features";
import {
  addManualPreference,
  blockTagInProfile,
  emptyTasteProfile,
  normalizePreferenceValue,
  removeManualPreference,
  unblockTagInProfile,
  updateProfile,
  type PreferenceKind,
  type Signal,
  type TasteProfile,
} from "@/lib/recommendations";
import type { Video } from "@/lib/videos";

const storageKey = "tunedfeed.training.v1";

export type TrainingState = {
  profile: TasteProfile;
  trainedIds: string[];
  savedIds: string[];
  likedIds: string[];
  dislikedIds: string[];
  skippedIds: string[];
  lastSignal: Signal | null;
  showShorts: boolean;
  blockedTags: string[];
  ratedVideos: RatedVideo[];
};

export function createEmptyTrainingState(): TrainingState {
  return {
    profile: emptyTasteProfile(),
    trainedIds: [],
    savedIds: [],
    likedIds: [],
    dislikedIds: [],
    skippedIds: [],
    lastSignal: null,
    showShorts: true,
    blockedTags: [],
    ratedVideos: [],
  };
}

export function useTrainingStore() {
  const { hasLoaded, state } = useSyncExternalStore(
    subscribeToTrainingStore,
    getClientTrainingSnapshot,
    getServerTrainingSnapshot,
  );

  const signalVideo = useCallback((video: Video, signal: Signal) => {
    setTrainingState((currentState) => applySignal(currentState, video, signal));
  }, []);

  const resetTraining = useCallback(() => {
    setTrainingState(createEmptyTrainingState());
  }, []);

  const toggleShorts = useCallback(() => {
    setTrainingState((state) => ({ ...state, showShorts: !state.showShorts }));
  }, []);

  const addPreference = useCallback((kind: PreferenceKind, value: string) => {
    setTrainingState((currentState) => applyAddPreference(currentState, kind, value));
  }, []);

  const removePreference = useCallback((kind: PreferenceKind, value: string) => {
    setTrainingState((currentState) => applyRemovePreference(currentState, kind, value));
  }, []);

  const blockTag = useCallback((tag: string) => {
    setTrainingState((currentState) => applyBlockTag(currentState, tag));
  }, []);

  const unblockTag = useCallback((tag: string) => {
    setTrainingState((currentState) => applyUnblockTag(currentState, tag));
  }, []);

  return {
    addPreference,
    blockTag,
    hasLoaded,
    removePreference,
    resetTraining,
    signalVideo,
    state,
    toggleShorts,
    unblockTag,
  };
}

type TrainingSnapshot = {
  hasLoaded: boolean;
  state: TrainingState;
};

type TrainingStateUpdate =
  | TrainingState
  | ((currentState: TrainingState) => TrainingState);

const serverTrainingSnapshot: TrainingSnapshot = {
  hasLoaded: false,
  state: createEmptyTrainingState(),
};

let clientTrainingSnapshot: TrainingSnapshot = serverTrainingSnapshot;
const trainingStoreListeners = new Set<() => void>();

function subscribeToTrainingStore(listener: () => void) {
  trainingStoreListeners.add(listener);
  return () => trainingStoreListeners.delete(listener);
}

function getServerTrainingSnapshot() {
  return serverTrainingSnapshot;
}

function getClientTrainingSnapshot() {
  if (!clientTrainingSnapshot.hasLoaded) {
    clientTrainingSnapshot = {
      hasLoaded: true,
      state: readStoredState(),
    };
  }

  return clientTrainingSnapshot;
}

function setTrainingState(update: TrainingStateUpdate) {
  const currentState = getClientTrainingSnapshot().state;
  const nextState = typeof update === "function" ? update(currentState) : update;

  clientTrainingSnapshot = {
    hasLoaded: true,
    state: nextState,
  };

  writeStoredState(nextState);
  trainingStoreListeners.forEach((listener) => listener());
}

function readStoredState(): TrainingState {
  if (typeof window === "undefined") {
    return createEmptyTrainingState();
  }

  try {
    const savedState = window.localStorage.getItem(storageKey);

    if (!savedState) {
      return createEmptyTrainingState();
    }

    return normalizeState(JSON.parse(savedState));
  } catch {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {}

    return createEmptyTrainingState();
  }
}

function writeStoredState(state: TrainingState) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {}
}

const MAX_RATED_VIDEOS = 150;

function applySignal(state: TrainingState, video: Video, signal: Signal): TrainingState {
  // Update or insert the rated video entry (re-rating a video replaces its entry)
  const existing = (state.ratedVideos ?? []).filter((r) => r.video.id !== video.id);
  const ratedVideos = [...existing, { video, signal }].slice(-MAX_RATED_VIDEOS);

  return {
    ...state,
    profile: updateProfile(state.profile, video, signal),
    trainedIds: addUnique(state.trainedIds, video.id),
    savedIds: signal === "save" ? addUnique(state.savedIds, video.id) : state.savedIds,
    likedIds: signal === "like" ? addUnique(state.likedIds, video.id) : state.likedIds,
    dislikedIds:
      signal === "dislike" ? addUnique(state.dislikedIds, video.id) : state.dislikedIds,
    skippedIds: signal === "skip" ? addUnique(state.skippedIds, video.id) : state.skippedIds,
    lastSignal: signal,
    ratedVideos,
  };
}

function applyAddPreference(
  state: TrainingState,
  kind: PreferenceKind,
  rawValue: string,
): TrainingState {
  const value = normalizePreferenceValue(kind, rawValue);

  if (!value) {
    return state;
  }

  return {
    ...state,
    profile: addManualPreference(state.profile, kind, value),
    blockedTags: kind === "tag" ? removeNormalizedTag(state.blockedTags, value) : state.blockedTags,
  };
}

function applyRemovePreference(
  state: TrainingState,
  kind: PreferenceKind,
  rawValue: string,
): TrainingState {
  const value = normalizePreferenceValue(kind, rawValue);

  if (!value) {
    return state;
  }

  return {
    ...state,
    profile: removeManualPreference(state.profile, kind, value),
  };
}

function applyBlockTag(state: TrainingState, rawTag: string): TrainingState {
  const tag = normalizePreferenceValue("tag", rawTag);

  if (!tag) {
    return state;
  }

  return {
    ...state,
    profile: blockTagInProfile(state.profile, tag),
    blockedTags: addUnique(state.blockedTags, tag),
  };
}

function applyUnblockTag(state: TrainingState, rawTag: string): TrainingState {
  const tag = normalizePreferenceValue("tag", rawTag);

  if (!tag) {
    return state;
  }

  return {
    ...state,
    profile: unblockTagInProfile(state.profile, tag),
    blockedTags: removeNormalizedTag(state.blockedTags, tag),
  };
}

function normalizeState(value: Partial<TrainingState>): TrainingState {
  const emptyState = createEmptyTrainingState();

  return {
    profile: value.profile ?? emptyState.profile,
    trainedIds: value.trainedIds ?? emptyState.trainedIds,
    savedIds: value.savedIds ?? emptyState.savedIds,
    likedIds: value.likedIds ?? emptyState.likedIds,
    dislikedIds: value.dislikedIds ?? emptyState.dislikedIds,
    skippedIds: value.skippedIds ?? emptyState.skippedIds,
    lastSignal: value.lastSignal ?? emptyState.lastSignal,
    showShorts: value.showShorts ?? emptyState.showShorts,
    blockedTags: normalizeBlockedTags(value.blockedTags),
    ratedVideos: Array.isArray(value.ratedVideos) ? value.ratedVideos : emptyState.ratedVideos,
  };
}

function normalizeBlockedTags(values?: string[]) {
  if (!Array.isArray(values)) {
    return [];
  }

  return values.reduce<string[]>((tags, rawTag) => {
    const tag = normalizePreferenceValue("tag", String(rawTag));
    return tag ? addUnique(tags, tag) : tags;
  }, []);
}

function removeNormalizedTag(values: string[], tag: string) {
  const normalizedTag = normalizePreferenceValue("tag", tag);
  return values.filter(
    (value) => normalizePreferenceValue("tag", value) !== normalizedTag,
  );
}

function addUnique(values: string[], value: string) {
  return values.includes(value) ? values : [...values, value];
}
