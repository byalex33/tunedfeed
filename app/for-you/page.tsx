import type { Metadata } from "next";
import { AppShell } from "@/components/tunedfeed/app-shell";
import { RecommendationsDashboard } from "@/components/tunedfeed/recommendations-dashboard";

export const metadata: Metadata = {
  title: "For You",
  description: "A personalized video page ranked from your Tinder-style training signals.",
};

export default function ForYouPage() {
  return (
    <AppShell active="for-you">
      <RecommendationsDashboard />
    </AppShell>
  );
}
