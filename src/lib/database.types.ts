import type { NoteColor } from "./constants";
import type { AdminOverview } from "./admin.types";
import type { ThemePreference } from "./theme";
import type { ContentFormat, ContentKind } from "./viewer/types";

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  created_at: string;
};
export type Note = {
  id: string;
  owner_id: string;
  title: string;
  content: string;
  content_kind: ContentKind;
  format: ContentFormat;
  original_filename: string | null;
  metadata: Record<string, never>;
  color: NoteColor;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};
export type NoteWithAuthor = Note & { author: Profile | null };
export type Database = {
  public: {
    Tables: {
      user_preferences: {
        Row: { user_id: string; theme: ThemePreference };
        Insert: { user_id: string; theme?: ThemePreference };
        Update: { user_id?: string; theme?: ThemePreference };
        Relationships: [];
      };
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          username: string;
          display_name: string;
          avatar_path?: string | null;
          created_at?: string;
        };
        Update: { username?: string; display_name?: string; avatar_path?: string | null };
        Relationships: [];
      };
      notes: {
        Row: Note;
        Insert: {
          owner_id: string;
          title: string;
          content: string;
          content_kind?: ContentKind;
          format?: ContentFormat;
          original_filename?: string | null;
          metadata?: Record<string, never>;
          color?: NoteColor;
          is_public?: boolean;
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          content?: string;
          content_kind?: ContentKind;
          format?: ContentFormat;
          original_filename?: string | null;
          metadata?: Record<string, never>;
          color?: NoteColor;
          is_public?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "notes_owner_profile_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      ensure_my_profile: { Args: Record<string, never>; Returns: Profile };
      is_admin: { Args: Record<string, never>; Returns: boolean };
      admin_overview: {
        Args: { p_query?: string; p_role?: string; p_page?: number };
        Returns: AdminOverview;
      };
      admin_set_role: {
        Args: { p_user_id: string; p_is_admin: boolean };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
