export interface MasjidEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  category: 'lecture' | 'class' | 'community' | 'special';
  speaker?: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  date: string;
  important: boolean;
}

// Mocked events — replace with real API/backend
export const MOCK_EVENTS: MasjidEvent[] = [];

export function getEventCategoryColor(category: MasjidEvent['category']): string {
  const map = {
    lecture: '#2D6A4F',
    class: '#4FE948',
    community: '#B7935A',
    special: '#C0392B',
  };
  return map[category];
}

export function getEventCategoryLabel(category: MasjidEvent['category']): string {
  const map = {
    lecture: 'Lecture',
    class: 'Class',
    community: 'Community',
    special: 'Special',
  };
  return map[category];
}
