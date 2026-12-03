/* I will implement proper list DTOs soon. DO NOT USE THESE.

export interface ItemDTO { // One row of a list
    id: string;
    description: string;
    dateEntered: string;
    priority: Priority;
    targetDate: string | null;
    completed: boolean;
}

export interface ListDTO { // A whole list, sent only when it is opened for editing
    id: string;
    name: string;
    items: ItemDTO[];
}

export interface ListMetadata { // All the home screen needs to draw one card, never the items themselves
    id: string;
    name: string;
    itemCount: number;
    completedCount: number;
} */