// Automatisch erzeugt aus supabase/migrations (node tools/db-types.mjs). Nicht von Hand ändern.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      brain_cache: {
        Row: {
          fetched_at: string;
          id: number;
          payload: Json;
        };
        Insert: {
          fetched_at?: string;
          id?: number;
          payload: Json;
        };
        Update: {
          fetched_at?: string;
          id?: number;
          payload?: Json;
        };
        Relationships: [];
      };
      chapters: {
        Row: {
          chronicle_id: string;
          created_at: string;
          id: string;
          number: number;
          title: string;
        };
        Insert: {
          chronicle_id: string;
          created_at?: string;
          id?: string;
          number: number;
          title?: string;
        };
        Update: {
          chronicle_id?: string;
          created_at?: string;
          id?: string;
          number?: number;
          title?: string;
        };
        Relationships: [
          { foreignKeyName: "chapters_chronicle_id_fkey"; columns: ["chronicle_id"]; isOneToOne: false; referencedRelation: "chronicles"; referencedColumns: ["id"] },
        ];
      };
      characters: {
        Row: {
          clan: string;
          created_at: string;
          creation: Json;
          id: string;
          name: string;
          owner_id: string | null;
          sheet: Json;
          sort: number;
          st_feedback: string;
          status: string;
          submitted_at: string | null;
          updated_at: string;
          visible: boolean;
        };
        Insert: {
          clan?: string;
          created_at?: string;
          creation?: Json;
          id?: string;
          name: string;
          owner_id?: string | null;
          sheet?: Json;
          sort?: number;
          st_feedback?: string;
          status?: string;
          submitted_at?: string | null;
          updated_at?: string;
          visible?: boolean;
        };
        Update: {
          clan?: string;
          created_at?: string;
          creation?: Json;
          id?: string;
          name?: string;
          owner_id?: string | null;
          sheet?: Json;
          sort?: number;
          st_feedback?: string;
          status?: string;
          submitted_at?: string | null;
          updated_at?: string;
          visible?: boolean;
        };
        Relationships: [
          { foreignKeyName: "characters_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      chronicles: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          sort: number;
          started_on: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          sort?: number;
          started_on?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          sort?: number;
          started_on?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      client_errors: {
        Row: {
          app_version: string;
          created_at: string;
          id: number;
          kind: string;
          message: string;
          route: string;
          source: string;
          stack: string;
          user_agent: string;
          user_id: string;
        };
        Insert: {
          app_version?: string;
          created_at?: string;
          kind: string;
          message: string;
          route?: string;
          source?: string;
          stack?: string;
          user_agent?: string;
          user_id?: string;
        };
        Update: {
          app_version?: string;
          created_at?: string;
          kind?: string;
          message?: string;
          route?: string;
          source?: string;
          stack?: string;
          user_agent?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      dice_requests: {
        Row: {
          character_id: string | null;
          created_at: string;
          created_by: string;
          difficulty: number;
          id: string;
          label: string;
        };
        Insert: {
          character_id?: string | null;
          created_at?: string;
          created_by?: string;
          difficulty?: number;
          id?: string;
          label: string;
        };
        Update: {
          character_id?: string | null;
          created_at?: string;
          created_by?: string;
          difficulty?: number;
          id?: string;
          label?: string;
        };
        Relationships: [
          { foreignKeyName: "dice_requests_character_id_fkey"; columns: ["character_id"]; isOneToOne: false; referencedRelation: "characters"; referencedColumns: ["id"] },
          { foreignKeyName: "dice_requests_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      dice_rolls: {
        Row: {
          bestial: boolean;
          character_id: string | null;
          created_at: string;
          critical: boolean;
          difficulty: number;
          hunger: number;
          hunger_dice: number[];
          id: string;
          kind: string;
          label: string;
          messy: boolean;
          normal_dice: number[];
          pool: number;
          request_id: string | null;
          successes: number;
          user_id: string;
          who: string;
          win: boolean;
        };
        Insert: {
          bestial?: boolean;
          character_id?: string | null;
          created_at?: string;
          critical?: boolean;
          difficulty?: number;
          hunger?: number;
          hunger_dice?: number[];
          id?: string;
          kind?: string;
          label?: string;
          messy?: boolean;
          normal_dice?: number[];
          pool: number;
          request_id?: string | null;
          successes?: number;
          user_id?: string;
          who?: string;
          win?: boolean;
        };
        Update: {
          bestial?: boolean;
          character_id?: string | null;
          created_at?: string;
          critical?: boolean;
          difficulty?: number;
          hunger?: number;
          hunger_dice?: number[];
          id?: string;
          kind?: string;
          label?: string;
          messy?: boolean;
          normal_dice?: number[];
          pool?: number;
          request_id?: string | null;
          successes?: number;
          user_id?: string;
          who?: string;
          win?: boolean;
        };
        Relationships: [
          { foreignKeyName: "dice_rolls_character_id_fkey"; columns: ["character_id"]; isOneToOne: false; referencedRelation: "characters"; referencedColumns: ["id"] },
          { foreignKeyName: "dice_rolls_request_id_fkey"; columns: ["request_id"]; isOneToOne: false; referencedRelation: "dice_requests"; referencedColumns: ["id"] },
          { foreignKeyName: "dice_rolls_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      document_links: {
        Row: {
          created_at: string;
          created_by: string;
          document_id: string;
          id: string;
          label: string;
          node_key: string;
          scope: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string;
          document_id: string;
          id?: string;
          label?: string;
          node_key: string;
          scope: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          document_id?: string;
          id?: string;
          label?: string;
          node_key?: string;
          scope?: string;
        };
        Relationships: [
          { foreignKeyName: "document_links_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "document_links_document_id_fkey"; columns: ["document_id"]; isOneToOne: false; referencedRelation: "documents"; referencedColumns: ["id"] },
        ];
      };
      documents: {
        Row: {
          content_type: string;
          created_at: string;
          description: string;
          draft: boolean;
          file_name: string;
          folder: string;
          id: string;
          size_bytes: number;
          storage_path: string;
          tags: string[];
          title: string;
          uploader_id: string;
        };
        Insert: {
          content_type?: string;
          created_at?: string;
          description?: string;
          draft?: boolean;
          file_name?: string;
          folder?: string;
          id?: string;
          size_bytes?: number;
          storage_path: string;
          tags?: string[];
          title: string;
          uploader_id?: string;
        };
        Update: {
          content_type?: string;
          created_at?: string;
          description?: string;
          draft?: boolean;
          file_name?: string;
          folder?: string;
          id?: string;
          size_bytes?: number;
          storage_path?: string;
          tags?: string[];
          title?: string;
          uploader_id?: string;
        };
        Relationships: [
          { foreignKeyName: "documents_uploader_id_fkey"; columns: ["uploader_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      keepalive: {
        Row: {
          id: number;
          n: number;
          pinged_at: string;
        };
        Insert: {
          id: number;
          n?: number;
          pinged_at?: string;
        };
        Update: {
          id?: number;
          n?: number;
          pinged_at?: string;
        };
        Relationships: [];
      };
      map_positions: {
        Row: {
          node_key: string;
          scope: string;
          updated_at: string;
          x: number;
          y: number;
        };
        Insert: {
          node_key: string;
          scope: string;
          updated_at?: string;
          x: number;
          y: number;
        };
        Update: {
          node_key?: string;
          scope?: string;
          updated_at?: string;
          x?: number;
          y?: number;
        };
        Relationships: [];
      };
      player_map_edges: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string;
          direction: string;
          from_node: string;
          id: string;
          label: string;
          to_node: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string;
          direction?: string;
          from_node: string;
          id?: string;
          label?: string;
          to_node: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string;
          direction?: string;
          from_node?: string;
          id?: string;
          label?: string;
          to_node?: string;
        };
        Relationships: [
          { foreignKeyName: "player_map_edges_from_node_fkey"; columns: ["from_node"]; isOneToOne: false; referencedRelation: "player_map_nodes"; referencedColumns: ["id"] },
          { foreignKeyName: "player_map_edges_to_node_fkey"; columns: ["to_node"]; isOneToOne: false; referencedRelation: "player_map_nodes"; referencedColumns: ["id"] },
        ];
      };
      player_map_nodes: {
        Row: {
          character_id: string | null;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          is_pc: boolean;
          label: string;
          sect: string;
          tags: string[];
          type: string;
          updated_at: string;
        };
        Insert: {
          character_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          is_pc?: boolean;
          label: string;
          sect?: string;
          tags?: string[];
          type?: string;
          updated_at?: string;
        };
        Update: {
          character_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          is_pc?: boolean;
          label?: string;
          sect?: string;
          tags?: string[];
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "player_map_nodes_character_id_fkey"; columns: ["character_id"]; isOneToOne: false; referencedRelation: "characters"; referencedColumns: ["id"] },
        ];
      };
      private_notes: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          owner_id: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          body?: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
          title?: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "private_notes_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          hidden: boolean;
          id: string;
          player_kind: string;
          role: string;
        };
        Insert: {
          created_at?: string;
          display_name?: string;
          hidden?: boolean;
          id: string;
          player_kind?: string;
          role?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          hidden?: boolean;
          id?: string;
          player_kind?: string;
          role?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          user_agent: string;
          user_id: string;
        };
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          user_agent?: string;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          user_agent?: string;
          user_id?: string;
        };
        Relationships: [
          { foreignKeyName: "push_subscriptions_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      scene_npcs: {
        Row: {
          created_at: string;
          id: string;
          motivation: string;
          name: string;
          notion_id: string;
          scene_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          motivation?: string;
          name: string;
          notion_id?: string;
          scene_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          motivation?: string;
          name?: string;
          notion_id?: string;
          scene_id?: string;
        };
        Relationships: [
          { foreignKeyName: "scene_npcs_scene_id_fkey"; columns: ["scene_id"]; isOneToOne: false; referencedRelation: "scenes"; referencedColumns: ["id"] },
        ];
      };
      scenes: {
        Row: {
          antagonist: string;
          body: string;
          chronicle_id: string | null;
          created_at: string;
          details: string;
          goal: string;
          id: string;
          mood: string;
          outcomes: Json;
          place: string;
          position: number;
          session_number: number | null;
          status: string;
          threads: Json;
          title: string;
          updated_at: string;
        };
        Insert: {
          antagonist?: string;
          body?: string;
          chronicle_id?: string | null;
          created_at?: string;
          details?: string;
          goal?: string;
          id?: string;
          mood?: string;
          outcomes?: Json;
          place?: string;
          position?: number;
          session_number?: number | null;
          status?: string;
          threads?: Json;
          title: string;
          updated_at?: string;
        };
        Update: {
          antagonist?: string;
          body?: string;
          chronicle_id?: string | null;
          created_at?: string;
          details?: string;
          goal?: string;
          id?: string;
          mood?: string;
          outcomes?: Json;
          place?: string;
          position?: number;
          session_number?: number | null;
          status?: string;
          threads?: Json;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "scenes_chronicle_id_fkey"; columns: ["chronicle_id"]; isOneToOne: false; referencedRelation: "chronicles"; referencedColumns: ["id"] },
        ];
      };
      session_attendees: {
        Row: {
          created_at: string;
          session_number: number;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          session_number: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          session_number?: number;
          user_id?: string;
        };
        Relationships: [
          { foreignKeyName: "session_attendees_session_number_fkey"; columns: ["session_number"]; isOneToOne: false; referencedRelation: "sessions"; referencedColumns: ["number"] },
          { foreignKeyName: "session_attendees_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      session_info: {
        Row: {
          chapter_id: string | null;
          chronicle_id: string | null;
          created_at: string;
          ingame_date: string;
          session_number: number;
          summary: string;
          updated_at: string;
        };
        Insert: {
          chapter_id?: string | null;
          chronicle_id?: string | null;
          created_at?: string;
          ingame_date?: string;
          session_number: number;
          summary?: string;
          updated_at?: string;
        };
        Update: {
          chapter_id?: string | null;
          chronicle_id?: string | null;
          created_at?: string;
          ingame_date?: string;
          session_number?: number;
          summary?: string;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "session_info_chapter_id_fkey"; columns: ["chapter_id"]; isOneToOne: false; referencedRelation: "chapters"; referencedColumns: ["id"] },
          { foreignKeyName: "session_info_chronicle_id_fkey"; columns: ["chronicle_id"]; isOneToOne: false; referencedRelation: "chronicles"; referencedColumns: ["id"] },
        ];
      };
      session_notes: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          session_number: number;
          updated_at: string;
        };
        Insert: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          session_number: number;
          updated_at?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          session_number?: number;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "session_notes_author_id_fkey"; columns: ["author_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      session_rsvps: {
        Row: {
          desires: string;
          note: string;
          session_number: number;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          desires?: string;
          note?: string;
          session_number: number;
          status: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          desires?: string;
          note?: string;
          session_number?: number;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          { foreignKeyName: "session_rsvps_session_number_fkey"; columns: ["session_number"]; isOneToOne: false; referencedRelation: "sessions"; referencedColumns: ["number"] },
          { foreignKeyName: "session_rsvps_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      session_st_notes: {
        Row: {
          body: string;
          created_at: string;
          session_number: number;
          updated_at: string;
        };
        Insert: {
          body?: string;
          created_at?: string;
          session_number: number;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          session_number?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      sessions: {
        Row: {
          number: number;
          on_overview: boolean;
          play_date: string | null;
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          number: number;
          on_overview?: boolean;
          play_date?: string | null;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          number?: number;
          on_overview?: boolean;
          play_date?: string | null;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      st_figures: {
        Row: {
          archived_at: string | null;
          category: string;
          clan: string;
          clan_sect: string;
          created_at: string;
          faction: string;
          id: string;
          label: string;
          name: string;
          notes: string;
          rank: string;
          sect: string;
          status: string;
          tags: string[];
          type: string;
          updated_at: string;
        };
        Insert: {
          archived_at?: string | null;
          category?: string;
          clan?: string;
          clan_sect?: string;
          created_at?: string;
          faction?: string;
          id?: string;
          label?: string;
          name: string;
          notes?: string;
          rank?: string;
          sect?: string;
          status?: string;
          tags?: string[];
          type?: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          category?: string;
          clan?: string;
          clan_sect?: string;
          created_at?: string;
          faction?: string;
          id?: string;
          label?: string;
          name?: string;
          notes?: string;
          rank?: string;
          sect?: string;
          status?: string;
          tags?: string[];
          type?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      st_layouts: {
        Row: {
          created_at: string;
          label: string;
          positions: Json;
          title: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          label: string;
          positions?: Json;
          title?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          label?: string;
          positions?: Json;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      st_map_changes: {
        Row: {
          applied_at: string | null;
          before: Json;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          note: string;
          payload: Json;
          status: string;
          target: string | null;
          target_label: string;
          updated_at: string;
        };
        Insert: {
          applied_at?: string | null;
          before?: Json;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          note?: string;
          payload?: Json;
          status?: string;
          target?: string | null;
          target_label?: string;
          updated_at?: string;
        };
        Update: {
          applied_at?: string | null;
          before?: Json;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          note?: string;
          payload?: Json;
          status?: string;
          target?: string | null;
          target_label?: string;
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "st_map_changes_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ];
      };
      st_relations: {
        Row: {
          archived_at: string | null;
          archived_with: string | null;
          created_at: string;
          description: string;
          direction: string;
          from_ids: string[];
          from_texts: string[];
          id: string;
          label: string;
          to_ids: string[];
          to_texts: string[];
          updated_at: string;
        };
        Insert: {
          archived_at?: string | null;
          archived_with?: string | null;
          created_at?: string;
          description?: string;
          direction?: string;
          from_ids?: string[];
          from_texts?: string[];
          id?: string;
          label?: string;
          to_ids?: string[];
          to_texts?: string[];
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          archived_with?: string | null;
          created_at?: string;
          description?: string;
          direction?: string;
          from_ids?: string[];
          from_texts?: string[];
          id?: string;
          label?: string;
          to_ids?: string[];
          to_texts?: string[];
          updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: "st_relations_archived_with_fkey"; columns: ["archived_with"]; isOneToOne: false; referencedRelation: "st_figures"; referencedColumns: ["id"] },
        ];
      };
      st_sync_log: {
        Row: {
          at: string;
          field: string;
          id: number;
          kind: string;
          label: string;
          lost_value: string;
          target: string;
          winner: string;
          won_value: string;
        };
        Insert: {
          at?: string;
          field?: string;
          kind: string;
          label?: string;
          lost_value?: string;
          target: string;
          winner: string;
          won_value?: string;
        };
        Update: {
          at?: string;
          field?: string;
          kind?: string;
          label?: string;
          lost_value?: string;
          target?: string;
          winner?: string;
          won_value?: string;
        };
        Relationships: [];
      };
      st_sync_state: {
        Row: {
          id: number;
          last_at: string;
          summary: Json;
        };
        Insert: {
          id?: number;
          last_at?: string;
          summary?: Json;
        };
        Update: {
          id?: number;
          last_at?: string;
          summary?: Json;
        };
        Relationships: [];
      };
      wiki_categories: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          name: string;
          sort: number;
          st_only: boolean;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name: string;
          sort?: number;
          st_only?: boolean;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          name?: string;
          sort?: number;
          st_only?: boolean;
        };
        Relationships: [];
      };
      wiki_page_versions: {
        Row: {
          body: string;
          id: string;
          page_id: string;
          saved_at: string;
          saved_by: string | null;
          st_only: boolean;
          tags: string[];
          title: string;
        };
        Insert: {
          body?: string;
          id?: string;
          page_id: string;
          saved_at?: string;
          saved_by?: string | null;
          st_only?: boolean;
          tags?: string[];
          title: string;
        };
        Update: {
          body?: string;
          id?: string;
          page_id?: string;
          saved_at?: string;
          saved_by?: string | null;
          st_only?: boolean;
          tags?: string[];
          title?: string;
        };
        Relationships: [
          { foreignKeyName: "wiki_page_versions_page_id_fkey"; columns: ["page_id"]; isOneToOne: false; referencedRelation: "wiki_pages"; referencedColumns: ["id"] },
        ];
      };
      wiki_pages: {
        Row: {
          body: string;
          category_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kanonisch: boolean;
          st_only: boolean;
          tags: string[];
          title: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          body?: string;
          category_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kanonisch?: boolean;
          st_only?: boolean;
          tags?: string[];
          title: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          body?: string;
          category_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kanonisch?: boolean;
          st_only?: boolean;
          tags?: string[];
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          { foreignKeyName: "wiki_pages_category_id_fkey"; columns: ["category_id"]; isOneToOne: false; referencedRelation: "wiki_categories"; referencedColumns: ["id"] },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_member: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_st: { Args: Record<PropertyKey, never>; Returns: boolean };
      ping_write: { Args: Record<PropertyKey, never>; Returns: string };
      push_recipients: { Args: { n: number; except_user: string }; Returns: { id: string; user_id: string; endpoint: string; p256dh: string; auth: string }[] };
      push_subscribe: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_ua?: string }; Returns: undefined };
      restore_backup: { Args: { p_data: Json; p_apply?: boolean }; Returns: Json };
      return_character: { Args: { p_id: string; p_feedback: string }; Returns: undefined };
      search_all: { Args: { q: string; per_group?: number }; Returns: { grp: string; ref: string; ref_num: number; title: string; sub: string; snippet: string; total: number }[] };
      session_visible: { Args: { n: number }; Returns: boolean };
      shown_to_me: { Args: { uid: string }; Returns: boolean };
      st_sync_apply: { Args: { p: Json }; Returns: Json };
      st_sync_export: { Args: Record<PropertyKey, never>; Returns: Json };
      wiki_category_visible: { Args: { cat: string }; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
