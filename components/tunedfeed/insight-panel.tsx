import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { favoriteEntries, type Signal, type TasteProfile } from "@/lib/recommendations";

export function InsightPanel({
  profile,
  trainedCount,
  totalCount,
}: {
  profile: TasteProfile;
  trainedCount: number;
  totalCount: number;
}) {
  const categories = favoriteEntries(profile.categories);
  const tags = favoriteEntries(profile.tags, 5);
  const progress = totalCount === 0 ? 0 : (trainedCount / totalCount) * 100;

  return (
    <Card>
      <CardHeader>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-primary/85">
          Neural profile
        </p>
        <h2 className="text-2xl font-black tracking-[-0.04em]">Learning in real time</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Every reaction changes the weight of categories, creators, and tags.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-bold text-white">Training coverage</span>
            <span className="font-mono text-xs text-muted-foreground">
              {trainedCount}/{totalCount}
            </span>
          </div>
          <Progress value={progress} />
        </div>

        <SignalStats profile={profile} />

        <PreferenceGroup title="Top categories" items={categories} empty="No category signals yet" />
        <PreferenceGroup title="Favorite tags" items={tags} empty="Tags appear after likes and saves" />
      </CardContent>
    </Card>
  );
}

function SignalStats({ profile }: { profile: TasteProfile }) {
  const stats: Array<{ label: string; signal: Signal; value: number }> = [
    { label: "Liked", signal: "like", value: profile.signals.like },
    { label: "Saved", signal: "save", value: profile.signals.save },
    { label: "Skipped", signal: "skip", value: profile.signals.skip },
    { label: "Noped", signal: "dislike", value: profile.signals.dislike },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {stats.map((stat) => (
        <div key={stat.signal} className="rounded-[1.25rem] border border-white/10 bg-black/25 p-4">
          <p className="text-3xl font-black tracking-[-0.05em] text-white">{stat.value}</p>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
            {stat.label}
          </p>
        </div>
      ))}
    </div>
  );
}

function PreferenceGroup({
  title,
  items,
  empty,
}: {
  title: string;
  items: string[];
  empty: string;
}) {
  return (
    <div>
      <h3 className="mb-3 font-black tracking-[-0.02em]">{title}</h3>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <Badge key={item} className="border-primary/20 bg-primary/10 text-primary">
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/20 p-4 text-sm text-muted-foreground">
          {empty}
        </p>
      )}
    </div>
  );
}
