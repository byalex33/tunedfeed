import type { Metadata } from "next";
import { AppShell } from "@/components/tunedfeed/app-shell";
import { TrainingDashboard } from "@/components/tunedfeed/training-dashboard";
import { fetchTrainingVideos, isYouTubeConfigured } from "@/lib/youtube";
import { trainingVideos } from "@/lib/videos";

export const metadata: Metadata = {
  title: "Train",
  description: "Swipe, save, skip, and hide videos to train your personal TunedFeed profile.",
};

export default async function TrainPage() {
  const videos = isYouTubeConfigured()
    ? await fetchTrainingVideos().catch(() => trainingVideos)
    : trainingVideos;

  return (
    <AppShell active="train">
      <TrainingDashboard videos={videos.length > 0 ? videos : trainingVideos} />
    </AppShell>
  );
}
