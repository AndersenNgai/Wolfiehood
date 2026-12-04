// Use cases 2.23-26 (2.27 is for likes)

export type CommentTargetType = 'STOCK' | 'LIST';

export interface CommentDTO {
  id: number;
  targetType: CommentTargetType;
  targetId: string;
  parentId: number | null;
  authorId: number;
  authorUsername: string;
  authorAvatarUrl: string | null;
  text: string;
  createdAt: string; // ISO date-time
  edited: boolean;
  likesCount: number;
  liked: boolean;
  replies: CommentDTO[];
}