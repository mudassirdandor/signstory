import React from 'react';

export enum Page {
  LOGIN,
  TOPIC_EXPLORER,
  STORY_VIEW,
  QUIZ,
  DASHBOARD,
  TEACHER_DASHBOARD,
  PROFILE,
}

export interface User {
  id: string;
  name: string;
  email: string;
  role?: 'student' | 'teacher';
  avatar_name?: string;
  // Shared
  school_name?: string;
  contact_number?: string;
  class_code?: string;
  // For teachers
  specialization?: string;
  // For students
  teacher_name?: string; 
  date_of_birth?: string;
  current_class?: string;
  father_name?: string;
  parent_contact_number?: string;
}

export interface UserProfileStats {
    totalXP: number;
    currentLevel: number;
    nextLevelXP: number;
    streakDays: number;
    storiesRead: number;
    badgesUnlocked: number;
}

export interface StoryPageContent {
  paragraph: string; // This will hold the English text by default or currently selected lang
  paragraph_en: string; // Store English explicitly
  paragraph_ur: string; // Store Urdu explicitly
  key_signs: string[]; // Agentic Feature: Linguistic Decomposition
  veo_video_prompt: string; // Agentic Feature: Cinematic Directing (Legacy/Summary)
  veo_video_prompts?: string[]; // New: Array of prompts for multi-part video
  illustration: string; // base64 image string
  illustrationPrompt: string; // Agentic Feature: Visual Agent
  videoUrl?: string; // Optional: URL for single generated sign language video
  videoUrls?: string[]; // Optional: Array of URLs for multi-part videos
}

export interface Story {
  id?: number; // Optional: for stories fetched from DB
  user_id?: string; // Optional: for stories fetched from DB
  title: string;
  title_en: string;
  title_ur: string;
  pages: StoryPageContent[];
  topic: string;
  illustration_style: string; // The style used for illustrations (e.g., 'Storybook')
  created_at?: string; // Optional: for stories fetched from DB
  
  // Agentic Meta-Data
  teacher_tip: string; // Analytics Agent output
  quiz_prompt_context: string; // Quiz Agent context
}

export interface StoryListItem {
  id: number;
  title: string;
  topic: string;
}

export interface Topic {
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
}

export interface Progress {
  id?: number;
  user_id: string;
  story_id: number;
  status: 'in-progress' | 'read';
  quiz_score: number | null;
  quiz_total: number | null;
  completed_at?: string;
  video_watched?: boolean; // New tracking field
}

// For Progress Dashboard
export interface ProgressSummary extends Progress {
  stories: {
    title: string;
    topic: string;
  } | null;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  isUnlocked: boolean;
}

// For Teacher Dashboard
export interface StudentSummary {
    id: string;
    name: string;
    email: string;
    storiesRead: number;
    avgScore: number | null;
}

export interface Classroom {
  id: string;
  name: string;
  class_code: string;
  student_count: number;
  avg_stories_read: number;
  avg_quiz_score: number;
}

export interface ClassroomStory {
    id: number;
    classroom_id: string;
    story_id: number;
    assigned_at: string;
    story_title?: string;
    story_topic?: string;
    due_date?: string | null;
    instructions?: string | null;
}

export interface DetailedProgress {
    student_id: string;
    student_name: string;
    story_id: number;
    story_title: string;
    status: 'in-progress' | 'read' | 'not-started';
    quiz_score: number | null;
    quiz_total: number | null;
    video_watched: boolean;
}