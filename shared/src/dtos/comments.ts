// Use cases 2.23-26 (2.27 is for likes)

export type CommentTargetType = 'STOCK' | 'LIST';

export interface CommentsDTO {
  count: number;
  comments: CommentDTO[]; // Only the parent comments
}

export interface CommentDTO {
  id: string;
  targetType: CommentTargetType;
  targetId: string;
  parentId: string | null;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string | null;
  text: string;
  createdAt: string; // ISO date-time
  edited: boolean;
  likesCount: number;
  liked: boolean;
  replies: CommentDTO[]; // Note: A reply must have replies = []. Only one layer of nesting allowed.
}