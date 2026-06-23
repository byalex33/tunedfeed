import { AppShell } from "@/components/tunedfeed/app-shell";
import { TrainingDashboard } from "@/components/tunedfeed/training-dashboard";
import { fetchTrainingVideos, isYouTubeConfigured } from "@/lib/youtube";
import { trainingVideos } from "@/lib/videos";

export default async function Home() {
  const videos = isYouTubeConfigured()
    ? await fetchTrainingVideos().catch(() => trainingVideos)
    : trainingVideos;

  return (
    <AppShell active="train">
      <TrainingDashboard videos={videos.length > 0 ? videos : trainingVideos} />
    </AppShell>
  );
}
