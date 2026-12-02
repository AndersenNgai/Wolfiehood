export interface UserDTO {
    id: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    isSharingPortfolio: boolean;
}