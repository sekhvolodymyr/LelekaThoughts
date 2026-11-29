import { type Story } from "@/lib/leleka/types";
import { type Navigate } from "@/components/leleka/post-card";
import type { ComposeOptions } from "@/components/leleka/composer";

export type PageProps = {
  navigate: Navigate;
  compose: (o: ComposeOptions) => void;
  openStories: (s: Story[]) => void;
};
