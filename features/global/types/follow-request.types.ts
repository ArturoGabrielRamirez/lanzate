export interface PendingFollowRequest {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: Date;
  follower: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface FollowRequestRecord {
  id: string;
  followingId: string;
  following: { username: string };
}
