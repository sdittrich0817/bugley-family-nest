export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          id: string
          kind: string
          offscreen: boolean
          position: number
          session_id: string
          step: string
          strand: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          offscreen?: boolean
          position?: number
          session_id: string
          step?: string
          strand: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          offscreen?: boolean
          position?: number
          session_id?: string
          step?: string
          strand?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_versions: {
        Row: {
          activity_id: string
          age_band: string
          choices: NonNullable<Json>
          id: string
          instructions: string
          kid_title: string
          minutes: number
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          age_band: string
          choices?: NonNullable<Json>
          id?: string
          instructions: string
          kid_title: string
          minutes?: number
        }
        Update: {
          activity_id?: string
          age_band?: string
          choices?: NonNullable<Json>
          id?: string
          instructions?: string
          kid_title?: string
          minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "activity_versions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_alerts: {
        Row: {
          created_at: string
          id: string
          message: string
          parent_id: string | null
          resolved: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          parent_id?: string | null
          resolved?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          parent_id?: string | null
          resolved?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "admin_alerts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_operation_events: {
        Row: {
          created_at: string
          event: NonNullable<Json>
          id: string
          run_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: NonNullable<Json>
          id?: string
          run_id: string
        }
        Update: {
          created_at?: string
          event?: NonNullable<Json>
          id?: string
          run_id?: string
        }
        Relationships: []
      }
      ai_spend_alerts: {
        Row: {
          cap: number
          created_at: string
          id: string
          kind: string
          period: string
          scope: string
          used: number
        }
        ComputedFields: never
        Insert: {
          cap: number
          created_at?: string
          id?: string
          kind: string
          period: string
          scope?: string
          used: number
        }
        Update: {
          cap?: number
          created_at?: string
          id?: string
          kind?: string
          period?: string
          scope?: string
          used?: number
        }
        Relationships: []
      }
      ai_spend_ledger: {
        Row: {
          actual_credits: number | null
          actual_usd: number | null
          ai_calls: number
          block_reason: string | null
          child_id: string | null
          created_at: string
          credits_source: string | null
          draw_calls: number
          draws: boolean
          id: string
          op_key: string | null
          op_kind: string
          parent_id: string | null
          reconciled_at: string | null
          reconciled_by: string | null
          reconciliation_reason: string | null
          reserved_credits: number
          reserved_usd: number
          retries: number
          settled_at: string | null
          status: string
          succeeded: boolean | null
          test_session: string | null
          usd_source: string | null
        }
        ComputedFields: never
        Insert: {
          actual_credits?: number | null
          actual_usd?: number | null
          ai_calls?: number
          block_reason?: string | null
          child_id?: string | null
          created_at?: string
          credits_source?: string | null
          draw_calls?: number
          draws?: boolean
          id?: string
          op_key?: string | null
          op_kind: string
          parent_id?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_reason?: string | null
          reserved_credits?: number
          reserved_usd?: number
          retries?: number
          settled_at?: string | null
          status: string
          succeeded?: boolean | null
          test_session?: string | null
          usd_source?: string | null
        }
        Update: {
          actual_credits?: number | null
          actual_usd?: number | null
          ai_calls?: number
          block_reason?: string | null
          child_id?: string | null
          created_at?: string
          credits_source?: string | null
          draw_calls?: number
          draws?: boolean
          id?: string
          op_key?: string | null
          op_kind?: string
          parent_id?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_reason?: string | null
          reserved_credits?: number
          reserved_usd?: number
          retries?: number
          settled_at?: string | null
          status?: string
          succeeded?: boolean | null
          test_session?: string | null
          usd_source?: string | null
        }
        Relationships: []
      }
      ai_spend_settings: {
        Row: {
          alert_ratio: number
          family_monthly_credits: number | null
          family_monthly_usd: number | null
          id: number
          pause_all: boolean
          pause_drawing: boolean
          per_op_max_credits: number | null
          per_op_max_usd: number | null
          platform_daily_credits: number | null
          platform_daily_usd: number | null
          platform_monthly_credits: number | null
          platform_monthly_usd: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          alert_ratio?: number
          family_monthly_credits?: number | null
          family_monthly_usd?: number | null
          id?: number
          pause_all?: boolean
          pause_drawing?: boolean
          per_op_max_credits?: number | null
          per_op_max_usd?: number | null
          platform_daily_credits?: number | null
          platform_daily_usd?: number | null
          platform_monthly_credits?: number | null
          platform_monthly_usd?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          alert_ratio?: number
          family_monthly_credits?: number | null
          family_monthly_usd?: number | null
          id?: number
          pause_all?: boolean
          pause_drawing?: boolean
          per_op_max_credits?: number | null
          per_op_max_usd?: number | null
          platform_daily_credits?: number | null
          platform_daily_usd?: number | null
          platform_monthly_credits?: number | null
          platform_monthly_usd?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ai_spend_test_sessions: {
        Row: {
          cap_usd: number
          closed: boolean
          created_at: string
          credit_usd_rate: number | null
          key: string
        }
        ComputedFields: never
        Insert: {
          cap_usd: number
          closed?: boolean
          created_at?: string
          credit_usd_rate?: number | null
          key: string
        }
        Update: {
          cap_usd?: number
          closed?: boolean
          created_at?: string
          credit_usd_rate?: number | null
          key?: string
        }
        Relationships: []
      }
      art_styles: {
        Row: {
          active: boolean
          description: string
          key: string
          name: string
          position: number
          recipe: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          description?: string
          key: string
          name: string
          position?: number
          recipe?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          description?: string
          key?: string
          name?: string
          position?: number
          recipe?: string
          updated_at?: string
        }
        Relationships: []
      }
      bug_avatar_attempts: {
        Row: {
          child_id: string
          cost: number
          created_at: string
          image_path: string | null
          op: string
          status: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          cost: number
          created_at?: string
          image_path?: string | null
          op: string
          status?: string
        }
        Update: {
          child_id?: string
          cost?: number
          created_at?: string
          image_path?: string | null
          op?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "bug_avatar_attempts_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      bugdex: {
        Row: {
          child_id: string
          discovered_at: string
          parent_id: string
          sticker_key: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          discovered_at?: string
          parent_id: string
          sticker_key: string
        }
        Update: {
          child_id?: string
          discovered_at?: string
          parent_id?: string
          sticker_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "bugdex_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_activity_progress: {
        Row: {
          activity_id: string
          child_id: string
          completed_at: string
          parent_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          child_id: string
          completed_at?: string
          parent_id: string
        }
        Update: {
          activity_id?: string
          child_id?: string
          completed_at?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_activity_progress_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_activity_progress_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_activity_progress_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      child_badges: {
        Row: {
          child_id: string
          earned_at: string
          parent_id: string
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          earned_at?: string
          parent_id: string
          unit_id: string
        }
        Update: {
          child_id?: string
          earned_at?: string
          parent_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_badges_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_badges_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_badges_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      child_controls: {
        Row: {
          child_id: string
          daily_minutes: number | null
          parent_id: string
          read_aloud: boolean
          remember_login: string
          spelling_help: boolean
          studio_games: boolean
          studio_stories: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          daily_minutes?: number | null
          parent_id: string
          read_aloud?: boolean
          remember_login?: string
          spelling_help?: boolean
          studio_games?: boolean
          studio_stories?: boolean
          updated_at?: string
        }
        Update: {
          child_id?: string
          daily_minutes?: number | null
          parent_id?: string
          read_aloud?: boolean
          remember_login?: string
          spelling_help?: boolean
          studio_games?: boolean
          studio_stories?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_controls_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: true
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_controls_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      child_glow: {
        Row: {
          bonus_balance: number
          child_id: string
          daily_balance: number
          parent_id: string
          refill_date: string | null
        }
        ComputedFields: never
        Insert: {
          bonus_balance?: number
          child_id: string
          daily_balance?: number
          parent_id: string
          refill_date?: string | null
        }
        Update: {
          bonus_balance?: number
          child_id?: string
          daily_balance?: number
          parent_id?: string
          refill_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "child_glow_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: true
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_glow_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      child_onboarding: {
        Row: {
          child_id: string
          choice: string | null
          completed_at: string | null
          parent_id: string
          shown_at: string | null
          skipped_at: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          child_id: string
          choice?: string | null
          completed_at?: string | null
          parent_id: string
          shown_at?: string | null
          skipped_at?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          child_id?: string
          choice?: string | null
          completed_at?: string | null
          parent_id?: string
          shown_at?: string | null
          skipped_at?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "child_onboarding_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: true
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_onboarding_events: {
        Row: {
          child_id: string
          created_at: string
          id: string
          kind: string
          parent_id: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          id?: string
          kind: string
          parent_id: string
        }
        Update: {
          child_id?: string
          created_at?: string
          id?: string
          kind?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_onboarding_events_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      child_session_progress: {
        Row: {
          child_id: string
          completed_at: string
          parent_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          completed_at?: string
          parent_id: string
          session_id: string
        }
        Update: {
          child_id?: string
          completed_at?: string
          parent_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_session_progress_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_session_progress_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_session_progress_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      children: {
        Row: {
          age: number
          age_band: string | null
          avatar: string
          bug: Json | null
          bugley_stage: string | null
          created_at: string
          credential_hash: string
          credential_salt: string
          id: string
          login_kind: string
          nickname: string
          parent_id: string
        }
        ComputedFields: never
        Insert: {
          age: number
          age_band?: never
          avatar: string
          bug?: Json | null
          bugley_stage?: never
          created_at?: string
          credential_hash: string
          credential_salt: string
          id?: string
          login_kind: string
          nickname: string
          parent_id: string
        }
        Update: {
          age?: number
          age_band?: never
          avatar?: string
          bug?: Json | null
          bugley_stage?: never
          created_at?: string
          credential_hash?: string
          credential_salt?: string
          id?: string
          login_kind?: string
          nickname?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "children_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dash_remixes: {
        Row: {
          child_id: string
          config: NonNullable<Json>
          created_at: string
          hero_id: string | null
          id: string
          parent_id: string
          shared: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          config: NonNullable<Json>
          created_at?: string
          hero_id?: string | null
          id?: string
          parent_id: string
          shared?: boolean
          title: string
        }
        Update: {
          child_id?: string
          config?: NonNullable<Json>
          created_at?: string
          hero_id?: string | null
          id?: string
          parent_id?: string
          shared?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "dash_remixes_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_requests: {
        Row: {
          age_range: string
          city_state: string
          created_at: string
          email: string
          families_count: number
          group_name: string
          id: string
          leader_name: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          age_range: string
          city_state: string
          created_at?: string
          email: string
          families_count: number
          group_name: string
          id?: string
          leader_name: string
          notes?: string | null
        }
        Update: {
          age_range?: string
          city_state?: string
          created_at?: string
          email?: string
          families_count?: number
          group_name?: string
          id?: string
          leader_name?: string
          notes?: string | null
        }
        Relationships: []
      }
      drift_checks: {
        Row: {
          attempt: number
          checker_available: boolean
          child_id: string
          created_at: string
          creation_id: string | null
          delivered: boolean
          id: string
          model: string
          model_version: string | null
          notes: string
          parent_id: string
          passed: boolean
          request_id: string | null
          score: number
          style_key: string
        }
        ComputedFields: never
        Insert: {
          attempt: number
          checker_available?: boolean
          child_id: string
          created_at?: string
          creation_id?: string | null
          delivered?: boolean
          id?: string
          model: string
          model_version?: string | null
          notes?: string
          parent_id: string
          passed: boolean
          request_id?: string | null
          score?: number
          style_key: string
        }
        Update: {
          attempt?: number
          checker_available?: boolean
          child_id?: string
          created_at?: string
          creation_id?: string | null
          delivered?: boolean
          id?: string
          model?: string
          model_version?: string | null
          notes?: string
          parent_id?: string
          passed?: boolean
          request_id?: string | null
          score?: number
          style_key?: string
        }
        Relationships: []
      }
      family_ai_news: {
        Row: {
          family_guidance: string
          id: string
          published_at: string | null
          publisher: string
          response: string
          source_date: string
          source_reviewed: boolean
          source_url: string
          status: string
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          family_guidance?: string
          id?: string
          published_at?: string | null
          publisher: string
          response?: string
          source_date: string
          source_reviewed?: boolean
          source_url: string
          status?: string
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          family_guidance?: string
          id?: string
          published_at?: string | null
          publisher?: string
          response?: string
          source_date?: string
          source_reviewed?: boolean
          source_url?: string
          status?: string
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      family_glow_settings: {
        Row: {
          alerted_month: string | null
          monthly_ceiling: number | null
          parent_id: string
          plan: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alerted_month?: string | null
          monthly_ceiling?: number | null
          parent_id: string
          plan?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          alerted_month?: string | null
          monthly_ceiling?: number | null
          parent_id?: string
          plan?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_glow_settings_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      game_badges: {
        Row: {
          badge: string
          child_id: string
          earned_at: string
          game: string
          id: string
          parent_id: string
        }
        ComputedFields: never
        Insert: {
          badge: string
          child_id: string
          earned_at?: string
          game: string
          id?: string
          parent_id: string
        }
        Update: {
          badge?: string
          child_id?: string
          earned_at?: string
          game?: string
          id?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_badges_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      game_content: {
        Row: {
          active: boolean
          bands: string[]
          created_at: string
          data: NonNullable<Json>
          game: string
          id: string
          image_path: string | null
          level: number
          position: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bands?: string[]
          created_at?: string
          data?: NonNullable<Json>
          game: string
          id?: string
          image_path?: string | null
          level?: number
          position?: number
        }
        Update: {
          active?: boolean
          bands?: string[]
          created_at?: string
          data?: NonNullable<Json>
          game?: string
          id?: string
          image_path?: string | null
          level?: number
          position?: number
        }
        Relationships: []
      }
      game_progress: {
        Row: {
          child_id: string
          game: string
          parent_id: string
          sparks: number
          unlocked: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          game: string
          parent_id: string
          sparks?: number
          unlocked?: number
          updated_at?: string
        }
        Update: {
          child_id?: string
          game?: string
          parent_id?: string
          sparks?: number
          unlocked?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_progress_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      game_rounds: {
        Row: {
          answers: NonNullable<Json>
          bonus: number
          child_id: string
          finished_at: string | null
          game: string
          id: string
          items: string[]
          level: number
          parent_id: string
          score: number | null
          started_at: string
          total: number
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          bonus?: number
          child_id: string
          finished_at?: string | null
          game: string
          id?: string
          items: string[]
          level: number
          parent_id: string
          score?: number | null
          started_at?: string
          total: number
        }
        Update: {
          answers?: NonNullable<Json>
          bonus?: number
          child_id?: string
          finished_at?: string | null
          game?: string
          id?: string
          items?: string[]
          level?: number
          parent_id?: string
          score?: number | null
          started_at?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_rounds_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      game_stickers: {
        Row: {
          active: boolean
          created_at: string
          creature: boolean
          id: string
          image_path: string
          key: string
          name: string
          owner_parent: string | null
          power: string
          rare: boolean
          synonyms: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          creature?: boolean
          id?: string
          image_path: string
          key: string
          name: string
          owner_parent?: string | null
          power?: string
          rare?: boolean
          synonyms?: string[]
        }
        Update: {
          active?: boolean
          created_at?: string
          creature?: boolean
          id?: string
          image_path?: string
          key?: string
          name?: string
          owner_parent?: string | null
          power?: string
          rare?: boolean
          synonyms?: string[]
        }
        Relationships: []
      }
      glow_ledger: {
        Row: {
          amount: number
          child_id: string
          created_at: string
          id: string
          kind: string
          parent_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          child_id: string
          created_at?: string
          id?: string
          kind: string
          parent_id: string
          reason?: string
        }
        Update: {
          amount?: number
          child_id?: string
          created_at?: string
          id?: string
          kind?: string
          parent_id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "glow_ledger_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "glow_ledger_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      glow_ops: {
        Row: {
          child_id: string
          created_at: string
          op: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          op: string
          result: NonNullable<Json>
        }
        Update: {
          child_id?: string
          created_at?: string
          op?: string
          result?: NonNullable<Json>
        }
        Relationships: []
      }
      hero_portrait_provenance: {
        Row: {
          child_id: string
          created_at: string
          model: NonNullable<Json>
          parent_id: string
          path: string
          style_key: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          model: NonNullable<Json>
          parent_id: string
          path: string
          style_key: string
        }
        Update: {
          child_id?: string
          created_at?: string
          model?: NonNullable<Json>
          parent_id?: string
          path?: string
          style_key?: string
        }
        Relationships: []
      }
      image_models: {
        Row: {
          mode: string
          model: string
          settings: NonNullable<Json>
          supports_reference: boolean
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          mode: string
          model?: string
          settings?: NonNullable<Json>
          supports_reference?: boolean
          updated_at?: string
          version?: string
        }
        Update: {
          mode?: string
          model?: string
          settings?: NonNullable<Json>
          supports_reference?: boolean
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      kid_auth_attempts: {
        Row: {
          attempts: number
          key: string
          window_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          key: string
          window_at?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_at?: string
        }
        Relationships: []
      }
      kid_daily_usage: {
        Row: {
          child_id: string
          day: string
          last_tick: string
          parent_id: string
          seconds: number
        }
        ComputedFields: never
        Insert: {
          child_id: string
          day: string
          last_tick?: string
          parent_id: string
          seconds?: number
        }
        Update: {
          child_id?: string
          day?: string
          last_tick?: string
          parent_id?: string
          seconds?: number
        }
        Relationships: []
      }
      kid_devices: {
        Row: {
          child_id: string | null
          child_verified_at: string | null
          created_at: string
          expires_at: string
          id: string
          last_used_at: string
          name: string
          parent_id: string
          parent_unlocked_until: string | null
          revoked_at: string | null
          secret_hash: string
        }
        ComputedFields: never
        Insert: {
          child_id?: string | null
          child_verified_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          last_used_at?: string
          name: string
          parent_id: string
          parent_unlocked_until?: string | null
          revoked_at?: string | null
          secret_hash: string
        }
        Update: {
          child_id?: string | null
          child_verified_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          last_used_at?: string
          name?: string
          parent_id?: string
          parent_unlocked_until?: string | null
          revoked_at?: string | null
          secret_hash?: string
        }
        Relationships: []
      }
      kid_pairings: {
        Row: {
          approved_at: string | null
          claim_hash: string | null
          code_hash: string
          consumed_at: string | null
          created_at: string
          device_id: string | null
          device_name: string | null
          expires_at: string
          id: string
          parent_id: string
          proof_hash: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          claim_hash?: string | null
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          device_id?: string | null
          device_name?: string | null
          expires_at?: string
          id?: string
          parent_id: string
          proof_hash: string
        }
        Update: {
          approved_at?: string | null
          claim_hash?: string | null
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          device_id?: string | null
          device_name?: string | null
          expires_at?: string
          id?: string
          parent_id?: string
          proof_hash?: string
        }
        Relationships: []
      }
      manor_cases: {
        Row: {
          active: boolean
          content: NonNullable<Json>
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          content: NonNullable<Json>
          created_at?: string
          id?: string
        }
        Update: {
          active?: boolean
          content?: NonNullable<Json>
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      onboarding_settings: {
        Row: {
          id: number
          welcome_launched_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          welcome_launched_at?: string
        }
        Update: {
          id?: number
          welcome_launched_at?: string
        }
        Relationships: []
      }
      parent_device_pins: {
        Row: {
          parent_id: string
          pin_hash: string
          pin_salt: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          parent_id: string
          pin_hash: string
          pin_salt: string
          updated_at?: string
        }
        Update: {
          parent_id?: string
          pin_hash?: string
          pin_salt?: string
          updated_at?: string
        }
        Relationships: []
      }
      parent_notifications: {
        Row: {
          child_id: string
          created_at: string
          id: string
          parent_id: string
          read: boolean
          starter: string
          typed: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          id?: string
          parent_id: string
          read?: boolean
          starter: string
          typed: string
        }
        Update: {
          child_id?: string
          created_at?: string
          id?: string
          parent_id?: string
          read?: boolean
          starter?: string
          typed?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_notifications_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      parental_consents: {
        Row: {
          adult_attested: boolean
          agreed_at: string
          consent_text: string
          consent_version: string
          id: string
          parent_id: string
        }
        ComputedFields: never
        Insert: {
          adult_attested: boolean
          agreed_at?: string
          consent_text: string
          consent_version: string
          id?: string
          parent_id: string
        }
        Update: {
          adult_attested?: boolean
          agreed_at?: string
          consent_text?: string
          consent_version?: string
          id?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parental_consents_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      play_sessions: {
        Row: {
          bonus: number
          busy: boolean
          child_id: string
          finished_at: string | null
          game: string
          id: string
          parent_id: string
          private_state: NonNullable<Json>
          score: number
          started_at: string
          state: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          bonus?: number
          busy?: boolean
          child_id: string
          finished_at?: string | null
          game: string
          id?: string
          parent_id: string
          private_state?: NonNullable<Json>
          score?: number
          started_at?: string
          state?: NonNullable<Json>
          version?: number
        }
        Update: {
          bonus?: number
          busy?: boolean
          child_id?: string
          finished_at?: string | null
          game?: string
          id?: string
          parent_id?: string
          private_state?: NonNullable<Json>
          score?: number
          started_at?: string
          state?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "play_sessions_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      print_formats: {
        Row: {
          active: boolean
          book_format: string
          cover_type: string
          key: string
          label: string
          markup_percent: number
          max_pages: number
          min_pages: number
          page_multiple: number
          pod_package_id: string
          trim_height_in: number
          trim_width_in: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          book_format: string
          cover_type: string
          key: string
          label: string
          markup_percent?: number
          max_pages: number
          min_pages: number
          page_multiple?: number
          pod_package_id: string
          trim_height_in: number
          trim_width_in: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          book_format?: string
          cover_type?: string
          key?: string
          label?: string
          markup_percent?: number
          max_pages?: number
          min_pages?: number
          page_multiple?: number
          pod_package_id?: string
          trim_height_in?: number
          trim_width_in?: number
          updated_at?: string
        }
        Relationships: []
      }
      print_orders: {
        Row: {
          book_id: string
          child_id: string
          cover_path: string | null
          cover_validation_id: string | null
          created_at: string
          credit_used: boolean
          environment: string
          format_key: string
          id: string
          interior_path: string | null
          interior_validation_id: string | null
          lulu_env: string
          lulu_job_id: string | null
          page_count: number
          parent_id: string
          quantity: number
          quote: NonNullable<Json>
          request_id: string | null
          shipping_address: NonNullable<Json>
          shipping_level: string
          status: string
          status_detail: string | null
          stripe_session_id: string | null
          total_cents: number
          tracking: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          child_id: string
          cover_path?: string | null
          cover_validation_id?: string | null
          created_at?: string
          credit_used?: boolean
          environment: string
          format_key: string
          id?: string
          interior_path?: string | null
          interior_validation_id?: string | null
          lulu_env: string
          lulu_job_id?: string | null
          page_count: number
          parent_id: string
          quantity: number
          quote?: NonNullable<Json>
          request_id?: string | null
          shipping_address: NonNullable<Json>
          shipping_level: string
          status?: string
          status_detail?: string | null
          stripe_session_id?: string | null
          total_cents: number
          tracking?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          book_id?: string
          child_id?: string
          cover_path?: string | null
          cover_validation_id?: string | null
          created_at?: string
          credit_used?: boolean
          environment?: string
          format_key?: string
          id?: string
          interior_path?: string | null
          interior_validation_id?: string | null
          lulu_env?: string
          lulu_job_id?: string | null
          page_count?: number
          parent_id?: string
          quantity?: number
          quote?: NonNullable<Json>
          request_id?: string | null
          shipping_address?: NonNullable<Json>
          shipping_level?: string
          status?: string
          status_detail?: string | null
          stripe_session_id?: string | null
          total_cents?: number
          tracking?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      print_requests: {
        Row: {
          book_id: string
          child_id: string
          created_at: string
          id: string
          parent_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          child_id: string
          created_at?: string
          id?: string
          parent_id: string
          status?: string
        }
        Update: {
          book_id?: string
          child_id?: string
          created_at?: string
          id?: string
          parent_id?: string
          status?: string
        }
        Relationships: []
      }
      print_settings: {
        Row: {
          brand_name: string
          contact_email: string
          id: number
          lulu_env: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name?: string
          contact_email?: string
          id?: number
          lulu_env?: string
          updated_at?: string
        }
        Update: {
          brand_name?: string
          contact_email?: string
          id?: number
          lulu_env?: string
          updated_at?: string
        }
        Relationships: []
      }
      printables: {
        Row: {
          created_at: string
          file_path: string
          id: string
          session_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_path: string
          id?: string
          session_id: string
          title: string
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          session_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "printables_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          family_setup_completed_at: string | null
          first_name: string
          id: string
          last_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          family_setup_completed_at?: string | null
          first_name: string
          id: string
          last_name: string
        }
        Update: {
          created_at?: string
          family_setup_completed_at?: string | null
          first_name?: string
          id?: string
          last_name?: string
        }
        Relationships: []
      }
      quest_responses: {
        Row: {
          activity_id: string
          answer: string
          child_id: string
          correct: boolean | null
          created_at: string
          id: string
          parent_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          answer: string
          child_id: string
          correct?: boolean | null
          created_at?: string
          id?: string
          parent_id: string
        }
        Update: {
          activity_id?: string
          answer?: string
          child_id?: string
          correct?: boolean | null
          created_at?: string
          id?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_responses_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quest_responses_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          created_at: string
          description: string
          id: string
          kind: string
          number: number
          published: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          kind?: string
          number: number
          published?: boolean
          title: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          kind?: string
          number?: number
          published?: boolean
          title?: string
        }
        Relationships: []
      }
      service_notices: {
        Row: {
          active: boolean
          key: string
          message: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          key: string
          message: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          key?: string
          message?: string
          updated_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          created_at: string
          id: string
          parent_primer: string
          script: string
          source_news_id: string | null
          title: string
          unit_id: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parent_primer?: string
          script?: string
          source_news_id?: string | null
          title: string
          unit_id: string
          week_number: number
        }
        Update: {
          created_at?: string
          id?: string
          parent_primer?: string
          script?: string
          source_news_id?: string | null
          title?: string
          unit_id?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "sessions_source_news_id_fkey"
            columns: ["source_news_id"]
            isOneToOne: false
            referencedRelation: "family_ai_news"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      site_feedback: {
        Row: {
          created_at: string
          email: string | null
          id: string
          message: string
          page: string
          rating: number | null
          resolved: boolean
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          message: string
          page: string
          rating?: number | null
          resolved?: boolean
          topic?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          page?: string
          rating?: number | null
          resolved?: boolean
          topic?: string
          user_id?: string | null
        }
        Relationships: []
      }
      studio_creations: {
        Row: {
          body: string | null
          child_id: string
          created_at: string
          deleted_at: string | null
          details: Json | null
          favorite: boolean
          id: string
          images: string[]
          kind: string
          parent_id: string
          position: number
          project: string | null
          style_key: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          child_id: string
          created_at?: string
          deleted_at?: string | null
          details?: Json | null
          favorite?: boolean
          id?: string
          images?: string[]
          kind: string
          parent_id: string
          position?: number
          project?: string | null
          style_key?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          child_id?: string
          created_at?: string
          deleted_at?: string | null
          details?: Json | null
          favorite?: boolean
          id?: string
          images?: string[]
          kind?: string
          parent_id?: string
          position?: number
          project?: string | null
          style_key?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_creations_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_device_modes: {
        Row: {
          changed_at: string
          kid_locked: boolean
          parent_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          kid_locked?: boolean
          parent_id: string
          session_id: string
        }
        Update: {
          changed_at?: string
          kid_locked?: boolean
          parent_id?: string
          session_id?: string
        }
        Relationships: []
      }
      studio_events: {
        Row: {
          child_id: string
          created_at: string
          decision: string
          id: string
          input: string
          parent_id: string
          reply: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          decision: string
          id?: string
          input: string
          parent_id: string
          reply?: string | null
          source: string
        }
        Update: {
          child_id?: string
          created_at?: string
          decision?: string
          id?: string
          input?: string
          parent_id?: string
          reply?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_events_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_project_history: {
        Row: {
          child_id: string
          created_at: string
          creation_id: string
          id: string
          parent_id: string
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          creation_id: string
          id?: string
          parent_id: string
          snapshot: NonNullable<Json>
        }
        Update: {
          child_id?: string
          created_at?: string
          creation_id?: string
          id?: string
          parent_id?: string
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "studio_project_history_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "studio_creations"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_versions: {
        Row: {
          child_id: string
          created_at: string
          creation_id: string
          description: string | null
          id: string
          image: string | null
          page_key: string
          parent_id: string
          text: string | null
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          creation_id: string
          description?: string | null
          id?: string
          image?: string | null
          page_key: string
          parent_id: string
          text?: string | null
        }
        Update: {
          child_id?: string
          created_at?: string
          creation_id?: string
          description?: string | null
          id?: string
          image?: string | null
          page_key?: string
          parent_id?: string
          text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "studio_versions_creation_id_fkey"
            columns: ["creation_id"]
            isOneToOne: false
            referencedRelation: "studio_creations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          price_id: string
          product_id: string
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          price_id: string
          product_id: string
          status?: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          price_id?: string
          product_id?: string
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      units: {
        Row: {
          badge_description: string
          badge_name: string
          created_at: string
          dinner_question: string
          family_question: string
          id: string
          journal_prompt: string
          lead_strand: string
          mission_project: string
          number: number
          published: boolean
          season_id: string
          story_prompt: string
          title: string
        }
        ComputedFields: never
        Insert: {
          badge_description?: string
          badge_name?: string
          created_at?: string
          dinner_question?: string
          family_question?: string
          id?: string
          journal_prompt?: string
          lead_strand: string
          mission_project?: string
          number: number
          published?: boolean
          season_id: string
          story_prompt?: string
          title: string
        }
        Update: {
          badge_description?: string
          badge_name?: string
          created_at?: string
          dinner_question?: string
          family_question?: string
          id?: string
          journal_prompt?: string
          lead_strand?: string
          mission_project?: string
          number?: number
          published?: boolean
          season_id?: string
          story_prompt?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      waitlist_signups: {
        Row: {
          created_at: string
          email: string
          first_name: string
          id: string
          kids_count: number
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_name: string
          id?: string
          kids_count: number
          source?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          kids_count?: number
          source?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ai_spend_reconcile: {
        Args: {
          _actor: string
          _credits: number
          _id: string
          _reason: string
          _usd: number
        }
        Returns: boolean
      }
      ai_spend_reserve: {
        Args: {
          _child: string
          _credits: number
          _draws: boolean
          _op_key: string
          _op_kind: string
          _parent: string
          _test: string
          _usd: number
        }
        Returns: Json
      }
      ai_spend_settle: {
        Args: {
          _ai_calls: number
          _credits: number
          _credits_source: string
          _draw_calls: number
          _id: string
          _retries: number
          _status: string
          _succeeded: boolean
          _usd: number
          _usd_source: string
        }
        Returns: boolean
      }
      ai_spend_used: {
        Args: { _from: string; _parent?: string; _test?: string }
        Returns: {
          credits: number
          usd: number
        }[]
      }
      caller_may_inspect: { Args: { _user_id: string }; Returns: boolean }
      claim_bug_avatar: {
        Args: { _child: string; _op: string; _parent: string }
        Returns: Json
      }
      claim_kid_auth_attempt: {
        Args: { _key: string; _limit: number; _seconds: number }
        Returns: boolean
      }
      consume_kid_pairing: {
        Args: { _claim: string; _id: string; _secret: string }
        Returns: string
      }
      finish_bug_avatar: {
        Args: {
          _bug: Json
          _child: string
          _op: string
          _parent: string
          _path: string
        }
        Returns: boolean
      }
      finish_play_session: {
        Args: { _parent: string; _session: string }
        Returns: Json
      }
      glow_gift: {
        Args: { _amount: number; _child: string; _reason: string }
        Returns: Json
      }
      glow_refill: {
        Args: { _child: string }
        Returns: {
          bonus_balance: number
          child_id: string
          daily_balance: number
          parent_id: string
          refill_date: string | null
        }
        SetofOptions: {
          from: "*"
          to: "child_glow"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      glow_refund: {
        Args: { _amount: number; _child: string; _reason: string }
        Returns: Json
      }
      glow_refund_op: {
        Args: { _child: string; _op: string; _reason: string }
        Returns: Json
      }
      glow_spend:
        | {
            Args: { _child: string; _kind: string; _reason: string }
            Returns: Json
          }
        | {
            Args: {
              _child: string
              _kind: string
              _op?: string
              _reason: string
            }
            Returns: Json
          }
      glow_status: { Args: { _child: string }; Returns: Json }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_parent: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_parent_device: { Args: Record<PropertyKey, never>; Returns: boolean }
      lock_studio_art: { Args: { _id: string; _snapshot: Json }; Returns: Json }
      session_is_published: { Args: { _session_id: string }; Returns: boolean }
      set_family_timezone: { Args: { _tz: string }; Returns: undefined }
      studio_book_from_creation: {
        Args: {
          _book: string
          _child: string
          _creation: string
          _details: Json
          _parent: string
          _seen: string
        }
        Returns: Json
      }
      studio_start_chapter: {
        Args: {
          _book: string
          _book_details: Json
          _chapter: string
          _chapter_details: Json
          _child: string
          _parent: string
          _seen: string
          _title: string
        }
        Returns: Json
      }
      tick_kid_time: {
        Args: { _child: string; _parent: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin"],
    },
  },
} as const
