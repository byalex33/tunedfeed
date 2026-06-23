"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  favoriteEntries,
  normalizePreferenceValue,
  type PreferenceKind,
  type TasteProfile,
} from "@/lib/recommendations";
import type { Video } from "@/lib/videos";
import { cn } from "@/lib/utils";

type PreferenceManagerProps = {
  blockedTags: string[];
  onAddPreference: (kind: PreferenceKind, value: string) => void;
  onBlockTag: (tag: string) => void;
  onRemovePreference: (kind: PreferenceKind, value: string) => void;
  onUnblockTag: (tag: string) => void;
  profile: TasteProfile;
  videos: Video[];
};

export function PreferenceManager({
  blockedTags,
  onAddPreference,
  onBlockTag,
  onRemovePreference,
  onUnblockTag,
  profile,
  videos,
}: PreferenceManagerProps) {
  const [categoryInput, setCategoryInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [blockedTagInput, setBlockedTagInput] = useState("");

  const favoriteCategories = useMemo(
    () => favoriteEntries(profile.categories, 6),
    [profile.categories],
  );
  const favoriteTags = useMemo(() => favoriteEntries(profile.tags, 8), [profile.tags]);

  const categorySuggestions = useMemo(
    () => commonVideoValues(
      videos.map((video) => video.category),
      "category",
      favoriteCategories,
      6,
    ),
    [favoriteCategories, videos],
  );

  const tagSuggestions = useMemo(
    () => commonVideoValues(
      videos.flatMap((video) => video.tags),
      "tag",
      [...favoriteTags, ...blockedTags],
      10,
    ),
    [blockedTags, favoriteTags, videos],
  );

  function submitPreference(kind: PreferenceKind, value: string) {
    const normalizedValue = normalizePreferenceValue(kind, value);

    if (!normalizedValue) {
      return;
    }

    onAddPreference(kind, normalizedValue);

    if (kind === "category") {
      setCategoryInput("");
    } else {
      setTagInput("");
    }
  }

  function submitBlockedTag(value: string) {
    const normalizedValue = normalizePreferenceValue("tag", value);

    if (!normalizedValue) {
      return;
    }

    onBlockTag(normalizedValue);
    setBlockedTagInput("");
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.25em] text-primary/85">
              Manual tuning
            </p>
            <h2 className="mt-1 text-2xl font-black tracking-[-0.04em]">Steer the feed</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Boost topics you want more of or block tags that should never leak into the deck.
            </p>
          </div>
          <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-black text-primary">
            Control
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <PreferenceSection
          description="Boost categories you want the algorithm to search for and rank higher."
          empty="No manual category boosts yet."
          input={categoryInput}
          inputLabel="Add liked category"
          items={favoriteCategories}
          kind="category"
          onInputChange={setCategoryInput}
          onRemove={(category) => onRemovePreference("category", category)}
          onSubmit={submitPreference}
          placeholder="Coding, Travel, Technology"
          title="Liked categories"
        />

        {categorySuggestions.length > 0 ? (
          <SuggestionGroup
            items={categorySuggestions}
            label="Quick add categories"
            onSelect={(category) => onAddPreference("category", category)}
            prefix="+"
          />
        ) : null}

        <PreferenceSection
          description="Add topics, formats, or keywords that should show up more often."
          empty="No favorite tags yet."
          input={tagInput}
          inputLabel="Add liked tag"
          items={favoriteTags}
          kind="tag"
          onInputChange={setTagInput}
          onRemove={(tag) => onRemovePreference("tag", tag)}
          onSubmit={submitPreference}
          placeholder="css, cooking, essays"
          title="Liked tags"
        />

        {tagSuggestions.length > 0 ? (
          <SuggestionGroup
            items={tagSuggestions}
            label="Quick tune tags"
            onHide={onBlockTag}
            onSelect={(tag) => onAddPreference("tag", tag)}
            prefix="+#"
          />
        ) : null}

        <div className="rounded-[1.35rem] border border-destructive/25 bg-[linear-gradient(145deg,rgba(255,0,0,0.08),rgba(255,255,255,0.025))] p-4">
          <div className="mb-3">
            <h3 className="font-black tracking-[-0.02em] text-destructive-foreground">Hidden tags</h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Videos with these tags disappear from training and recommendations.
            </p>
          </div>
          <form
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              submitBlockedTag(blockedTagInput);
            }}
          >
            <input
              aria-label="Hide tag"
              className={inputClassName}
              onChange={(event) => setBlockedTagInput(event.target.value)}
              placeholder="shorts, spoilers, politics"
              value={blockedTagInput}
            />
            <Button className="h-10 px-4" type="submit" variant="destructive">
              Hide
            </Button>
          </form>
          <ChipList
            empty="No hidden tags."
            items={blockedTags}
            kind="tag"
            onRemove={onUnblockTag}
            removeLabel={(tag) => `Show videos tagged ${tag} again`}
            tone="danger"
          />
        </div>
      </CardContent>
    </Card>
  );
}

function PreferenceSection({
  description,
  empty,
  input,
  inputLabel,
  items,
  kind,
  onInputChange,
  onRemove,
  onSubmit,
  placeholder,
  title,
}: {
  description: string;
  empty: string;
  input: string;
  inputLabel: string;
  items: string[];
  kind: PreferenceKind;
  onInputChange: (value: string) => void;
  onRemove: (value: string) => void;
  onSubmit: (kind: PreferenceKind, value: string) => void;
  placeholder: string;
  title: string;
}) {
  return (
    <div className="rounded-[1.35rem] border border-white/10 bg-black/20 p-4">
      <div className="mb-3">
        <h3 className="font-black tracking-[-0.02em]">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      <form
        className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(kind, input);
        }}
      >
        <input
          aria-label={inputLabel}
          className={inputClassName}
          onChange={(event) => onInputChange(event.target.value)}
          placeholder={placeholder}
          value={input}
        />
        <Button className="h-10 px-4" type="submit">
          Add
        </Button>
      </form>
      <ChipList
        empty={empty}
        items={items}
        kind={kind}
        onRemove={onRemove}
        removeLabel={(item) => `Remove ${item} from liked ${kind}s`}
      />
    </div>
  );
}

function SuggestionGroup({
  items,
  label,
  onHide,
  onSelect,
  prefix,
}: {
  items: string[];
  label: string;
  onHide?: (item: string) => void;
  onSelect: (item: string) => void;
  prefix: string;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-black uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <span
            key={item}
            className="inline-flex overflow-hidden rounded-full border border-white/10 bg-white/[0.045] text-xs font-bold text-muted-foreground"
          >
            <button
              className="px-3 py-1.5 transition-colors hover:bg-primary/10 hover:text-primary"
              onClick={() => onSelect(item)}
              type="button"
            >
              {prefix}
              {item}
            </button>
            {onHide ? (
              <button
                aria-label={`Hide videos tagged ${item}`}
                className="border-l border-white/10 px-2.5 py-1.5 text-destructive transition-colors hover:bg-destructive/10"
                onClick={() => onHide(item)}
                type="button"
              >
                Hide
              </button>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function ChipList({
  empty,
  items,
  kind,
  onRemove,
  removeLabel,
  tone = "default",
}: {
  empty: string;
  items: string[];
  kind: PreferenceKind;
  onRemove: (value: string) => void;
  removeLabel: (value: string) => string;
  tone?: "default" | "danger";
}) {
  return items.length > 0 ? (
    <div className="mt-3 flex flex-wrap gap-2">
      {items.map((item) => (
        <Badge
          key={item}
          className={cn(
            "gap-2 pr-1.5",
            tone === "danger"
              ? "border-destructive/30 bg-destructive/10 text-destructive-foreground"
              : "border-primary/20 bg-primary/10 text-primary",
          )}
        >
          <span>
            {kind === "tag" ? "#" : ""}
            {item}
          </span>
          <button
            aria-label={removeLabel(item)}
            className="grid size-5 place-items-center rounded-full bg-black/35 text-[13px] leading-none transition-colors hover:bg-black/60"
            onClick={() => onRemove(item)}
            type="button"
          >
            ×
          </button>
        </Badge>
      ))}
    </div>
  ) : (
    <p className="mt-3 rounded-[1.1rem] border border-dashed border-white/10 bg-black/15 p-3 text-sm text-muted-foreground">
      {empty}
    </p>
  );
}

function commonVideoValues(
  values: string[],
  kind: PreferenceKind,
  excludedValues: string[],
  limit: number,
) {
  const excluded = new Set(
    excludedValues.map((value) => normalizePreferenceValue(kind, value)),
  );
  const counts = new Map<string, number>();

  for (const value of values) {
    const normalizedValue = normalizePreferenceValue(kind, value);

    if (!normalizedValue || excluded.has(normalizedValue)) {
      continue;
    }

    counts.set(normalizedValue, (counts.get(normalizedValue) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([value]) => value);
}

const inputClassName =
  "h-10 min-w-0 rounded-full border border-white/10 bg-black/30 px-4 text-sm text-white outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/50 focus:ring-2 focus:ring-primary/20";
