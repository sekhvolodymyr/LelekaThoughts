import type {
  Profile,
  Post,
  Story,
  Series,
  Thread,
  Follow,
  Notice,
  Conversation,
} from "../types";
import { supabase } from "../api/supabase";
import { listPosts } from "../api/posts";
import { postMedia, validMedia } from "../media";

export type Snapshot = {
  profiles: Profile[];
  posts: Post[];
  stories: Story[];
  series: Series[];
  threads: Thread[];
  follows: Follow[];
  saves: string[];
  notices: Notice[];
  conversations: Conversation[];
  blocks: string[];
  reads: { conversation_id: string; last_read_at: string }[];
};
export const EMPTY: Snapshot = {
  profiles: [],
  posts: [],
  stories: [],
  series: [],
  threads: [],
  follows: [],
  saves: [],
  notices: [],
  conversations: [],
  blocks: [],
  reads: [],
};

export async function loadSnapshot(
  userId: string | null,
  limit: number,
): Promise<{ snapshot: Snapshot; hasMore: boolean }> {
  const queries = [
    supabase.from("profiles").select("*").order("created_at").limit(200),
    listPosts({ limit }),
    supabase
      .from("stories")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(200),
    supabase
      .from("series")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("threads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("follows").select("follower_id,following_id").limit(3000),
  ];
  if (userId)
    queries.push(
      supabase.from("saves").select("post_id"),
      supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("conversations")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("blocks").select("blocked_id"),
      supabase.from("message_reads").select("conversation_id,last_read_at"),
    );
  const responses = await Promise.all(queries);
  for (const r of responses) if (r.error) throw new Error(r.error.message);
  const values = responses.map((r) => r.data || []);
  return {
    snapshot: {
      profiles: values[0] as any,
      posts: values[1].map((p: any) => ({
        ...p,
        media: postMedia(p.media),
      })) as any,
      stories: values[2].filter((s: any) => validMedia(s.media)) as any,
      series: values[3] as any,
      threads: values[4] as any,
      follows: values[5] as any,
      saves: userId ? values[6].map((r: any) => r.post_id) : [],
      notices: (values[7] || []) as any,
      conversations: (values[8] || []) as any,
      blocks: (values[9] || []).map((r: any) => r.blocked_id),
      reads: (values[10] || []) as any,
    },
    hasMore: values[1].length === limit,
  };
}
