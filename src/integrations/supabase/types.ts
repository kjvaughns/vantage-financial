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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      academy_learning_state: {
        Row: {
          completed_at: string | null
          id: string
          notes: NonNullable<Json>
          position_ms: number
          profile_id: string
          target_id: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          notes?: NonNullable<Json>
          position_ms?: number
          profile_id: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          notes?: NonNullable<Json>
          position_ms?: number
          profile_id?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      academy_media_cache: {
        Row: {
          content_type: string | null
          created_at: string
          failed_at: string | null
          source_url: string
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          content_type?: string | null
          created_at?: string
          failed_at?: string | null
          source_url: string
          storage_path?: string | null
        }
        Update: {
          content_type?: string | null
          created_at?: string
          failed_at?: string | null
          source_url?: string
          storage_path?: string | null
        }
        Relationships: []
      }
      academy_templates: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          kind: string
          payload: NonNullable<Json>
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          kind: string
          payload?: NonNullable<Json>
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          payload?: NonNullable<Json>
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      agency_levels: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      agent_contracts: {
        Row: {
          appointed_at: string | null
          carrier_id: string
          comp_pct: number | null
          id: string
          profile_id: string
          status: string
          updated_at: string
          writing_number: string | null
        }
        ComputedFields: never
        Insert: {
          appointed_at?: string | null
          carrier_id: string
          comp_pct?: number | null
          id?: string
          profile_id: string
          status?: string
          updated_at?: string
          writing_number?: string | null
        }
        Update: {
          appointed_at?: string | null
          carrier_id?: string
          comp_pct?: number | null
          id?: string
          profile_id?: string
          status?: string
          updated_at?: string
          writing_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_contracts_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_contracts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_levels: {
        Row: {
          agency_level_id: string | null
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_level_id?: string | null
          profile_id: string
          updated_at?: string
        }
        Update: {
          agency_level_id?: string | null
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_levels_agency_level_id_fkey"
            columns: ["agency_level_id"]
            isOneToOne: false
            referencedRelation: "agency_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_levels_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      agentlink_links: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          owner_id: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          owner_id: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          owner_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "agentlink_links_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_links: {
        Row: {
          description: string | null
          key: string
          label: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          label: string
          updated_at?: string
          url: string
        }
        Update: {
          description?: string | null
          key?: string
          label?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      applicant_action_tokens: {
        Row: {
          action: string
          applicant_id: string
          created_at: string
          expires_at: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          applicant_id: string
          created_at?: string
          expires_at?: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          action?: string
          applicant_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applicant_action_tokens_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_activities: {
        Row: {
          actor_id: string | null
          applicant_id: string
          created_at: string
          data: Json | null
          event_type: string
          id: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          applicant_id: string
          created_at?: string
          data?: Json | null
          event_type: string
          id?: string
          summary?: string | null
        }
        Update: {
          actor_id?: string | null
          applicant_id?: string
          created_at?: string
          data?: Json | null
          event_type?: string
          id?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applicant_activities_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicant_activities_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_sequences: {
        Row: {
          anchor_at: string | null
          applicant_id: string
          created_at: string
          id: string
          kind: string
          next_send_at: string | null
          status: string
          stop_reason: string | null
          touch_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anchor_at?: string | null
          applicant_id: string
          created_at?: string
          id?: string
          kind: string
          next_send_at?: string | null
          status?: string
          stop_reason?: string | null
          touch_count?: number
          updated_at?: string
        }
        Update: {
          anchor_at?: string | null
          applicant_id?: string
          created_at?: string
          id?: string
          kind?: string
          next_send_at?: string | null
          status?: string
          stop_reason?: string | null
          touch_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applicant_sequences_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      applicant_sources: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          slug?: string
        }
        Relationships: []
      }
      applicant_stage_history: {
        Row: {
          applicant_id: string
          changed_by: string | null
          entered_at: string
          id: string
          stage_id: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          changed_by?: string | null
          entered_at?: string
          id?: string
          stage_id?: string | null
        }
        Update: {
          applicant_id?: string
          changed_by?: string | null
          entered_at?: string
          id?: string
          stage_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applicant_stage_history_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicant_stage_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicant_stage_history_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      applicants: {
        Row: {
          address: string | null
          agency_bottleneck: string | null
          agency_details: NonNullable<Json>
          agency_goals: string | null
          agency_help_needed: string | null
          agency_name: string | null
          agency_track: string | null
          applicant_type: string
          archived_at: string | null
          assigned_agentlink_link_id: string | null
          assigned_manager_id: string | null
          assigned_recruiter_id: string | null
          builder_priorities: string[]
          builder_priority_other: string | null
          calendly_scheduled_at: string | null
          calendly_url_used: string | null
          city: string | null
          cleared_to_call_at: string | null
          communication_consent_at: string | null
          communication_consent_version: string | null
          confirmation_token: string | null
          consent_contact: boolean
          course_confirmed_at: string | null
          created_at: string
          current_imo: string | null
          current_stage_id: string | null
          date_of_birth: string | null
          discord_confirmed: boolean
          email: string
          evaluation_completed_at: string | null
          exam_date: string | null
          exam_format: string | null
          exam_notes: string | null
          exam_passed_at: string | null
          exam_provider: string | null
          exam_result: string | null
          first_name: string
          has_downlines: boolean
          hired_at: string | null
          id: string
          instagram_handle: string | null
          interview_booking_confirmed_at: string | null
          interview_calendar_id: string | null
          interview_same_day_confirmed_at: string | null
          invalid_referral_slug: string | null
          last_contacted_at: string | null
          last_follow_up_at: string | null
          last_name: string
          licensed: boolean
          licensing_at: string | null
          licensing_cost_ready: boolean | null
          licensing_follow_up_date: string | null
          licensing_status: string | null
          monthly_production: string | null
          next_follow_up_at: string | null
          npn: string | null
          onboarding_completed_at: string | null
          onboarding_steps: Json | null
          onboarding_substeps: NonNullable<Json>
          original_recruiter_id: string | null
          original_referral_name_snapshot: string | null
          original_referral_profile_id: string | null
          overview_completed_at: string | null
          overview_scheduled_at: string | null
          phone: string | null
          portal_invitation_id: string | null
          portal_profile_id: string | null
          pre_licensing_at: string | null
          priority: string
          promoted_by_user_id: string | null
          promoted_to_agent_at: string | null
          recruiting_status: string
          ref_slug: string | null
          referral_landing_url: string | null
          referral_source: string | null
          referred_by_name: string | null
          referred_by_name_snapshot: string | null
          referred_by_profile_id: string | null
          release_conditions: string | null
          release_decided_at: string | null
          release_decided_by: string | null
          release_passed_at: string | null
          release_requested_at: string | null
          release_status: string | null
          requested_overview_at: string | null
          resident_state: string | null
          scheduled_event_end: string | null
          scheduled_event_id: string | null
          scheduled_event_seat_id: string | null
          scheduled_event_start: string | null
          scheduled_event_url: string | null
          scheduled_invitee_id: string | null
          scheduling_status: string
          source_details: string | null
          source_id: string | null
          stage_entered_at: string
          state: string | null
          status: string
          success_page_type: string | null
          team_id: string | null
          team_size: number | null
          training_started_at: string | null
          training_unlock_override_by: string | null
          training_unlocked_at: string | null
          updated_at: string
          upline_override_id: string | null
          vsl_watched_at: string | null
          wants_one_on_one: boolean
          why_text: string | null
          work_authorized: boolean | null
          zip: string | null
          applicant_interview_at: string | null
        }
        ComputedFields: "applicant_interview_at"
        Insert: {
          address?: string | null
          agency_bottleneck?: string | null
          agency_details?: NonNullable<Json>
          agency_goals?: string | null
          agency_help_needed?: string | null
          agency_name?: string | null
          agency_track?: string | null
          applicant_type?: string
          archived_at?: string | null
          assigned_agentlink_link_id?: string | null
          assigned_manager_id?: string | null
          assigned_recruiter_id?: string | null
          builder_priorities?: string[]
          builder_priority_other?: string | null
          calendly_scheduled_at?: string | null
          calendly_url_used?: string | null
          city?: string | null
          cleared_to_call_at?: string | null
          communication_consent_at?: string | null
          communication_consent_version?: string | null
          confirmation_token?: string | null
          consent_contact?: boolean
          course_confirmed_at?: string | null
          created_at?: string
          current_imo?: string | null
          current_stage_id?: string | null
          date_of_birth?: string | null
          discord_confirmed?: boolean
          email: string
          evaluation_completed_at?: string | null
          exam_date?: string | null
          exam_format?: string | null
          exam_notes?: string | null
          exam_passed_at?: string | null
          exam_provider?: string | null
          exam_result?: string | null
          first_name: string
          has_downlines?: boolean
          hired_at?: string | null
          id?: string
          instagram_handle?: string | null
          interview_booking_confirmed_at?: string | null
          interview_calendar_id?: string | null
          interview_same_day_confirmed_at?: string | null
          invalid_referral_slug?: string | null
          last_contacted_at?: string | null
          last_follow_up_at?: string | null
          last_name: string
          licensed?: boolean
          licensing_at?: string | null
          licensing_cost_ready?: boolean | null
          licensing_follow_up_date?: string | null
          licensing_status?: string | null
          monthly_production?: string | null
          next_follow_up_at?: string | null
          npn?: string | null
          onboarding_completed_at?: string | null
          onboarding_steps?: Json | null
          onboarding_substeps?: NonNullable<Json>
          original_recruiter_id?: string | null
          original_referral_name_snapshot?: string | null
          original_referral_profile_id?: string | null
          overview_completed_at?: string | null
          overview_scheduled_at?: string | null
          phone?: string | null
          portal_invitation_id?: string | null
          portal_profile_id?: string | null
          pre_licensing_at?: string | null
          priority?: string
          promoted_by_user_id?: string | null
          promoted_to_agent_at?: string | null
          recruiting_status?: string
          ref_slug?: string | null
          referral_landing_url?: string | null
          referral_source?: string | null
          referred_by_name?: string | null
          referred_by_name_snapshot?: string | null
          referred_by_profile_id?: string | null
          release_conditions?: string | null
          release_decided_at?: string | null
          release_decided_by?: string | null
          release_passed_at?: string | null
          release_requested_at?: string | null
          release_status?: string | null
          requested_overview_at?: string | null
          resident_state?: string | null
          scheduled_event_end?: string | null
          scheduled_event_id?: string | null
          scheduled_event_seat_id?: string | null
          scheduled_event_start?: string | null
          scheduled_event_url?: string | null
          scheduled_invitee_id?: string | null
          scheduling_status?: string
          source_details?: string | null
          source_id?: string | null
          stage_entered_at?: string
          state?: string | null
          status?: string
          success_page_type?: string | null
          team_id?: string | null
          team_size?: number | null
          training_started_at?: string | null
          training_unlock_override_by?: string | null
          training_unlocked_at?: string | null
          updated_at?: string
          upline_override_id?: string | null
          vsl_watched_at?: string | null
          wants_one_on_one?: boolean
          why_text?: string | null
          work_authorized?: boolean | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          agency_bottleneck?: string | null
          agency_details?: NonNullable<Json>
          agency_goals?: string | null
          agency_help_needed?: string | null
          agency_name?: string | null
          agency_track?: string | null
          applicant_type?: string
          archived_at?: string | null
          assigned_agentlink_link_id?: string | null
          assigned_manager_id?: string | null
          assigned_recruiter_id?: string | null
          builder_priorities?: string[]
          builder_priority_other?: string | null
          calendly_scheduled_at?: string | null
          calendly_url_used?: string | null
          city?: string | null
          cleared_to_call_at?: string | null
          communication_consent_at?: string | null
          communication_consent_version?: string | null
          confirmation_token?: string | null
          consent_contact?: boolean
          course_confirmed_at?: string | null
          created_at?: string
          current_imo?: string | null
          current_stage_id?: string | null
          date_of_birth?: string | null
          discord_confirmed?: boolean
          email?: string
          evaluation_completed_at?: string | null
          exam_date?: string | null
          exam_format?: string | null
          exam_notes?: string | null
          exam_passed_at?: string | null
          exam_provider?: string | null
          exam_result?: string | null
          first_name?: string
          has_downlines?: boolean
          hired_at?: string | null
          id?: string
          instagram_handle?: string | null
          interview_booking_confirmed_at?: string | null
          interview_calendar_id?: string | null
          interview_same_day_confirmed_at?: string | null
          invalid_referral_slug?: string | null
          last_contacted_at?: string | null
          last_follow_up_at?: string | null
          last_name?: string
          licensed?: boolean
          licensing_at?: string | null
          licensing_cost_ready?: boolean | null
          licensing_follow_up_date?: string | null
          licensing_status?: string | null
          monthly_production?: string | null
          next_follow_up_at?: string | null
          npn?: string | null
          onboarding_completed_at?: string | null
          onboarding_steps?: Json | null
          onboarding_substeps?: NonNullable<Json>
          original_recruiter_id?: string | null
          original_referral_name_snapshot?: string | null
          original_referral_profile_id?: string | null
          overview_completed_at?: string | null
          overview_scheduled_at?: string | null
          phone?: string | null
          portal_invitation_id?: string | null
          portal_profile_id?: string | null
          pre_licensing_at?: string | null
          priority?: string
          promoted_by_user_id?: string | null
          promoted_to_agent_at?: string | null
          recruiting_status?: string
          ref_slug?: string | null
          referral_landing_url?: string | null
          referral_source?: string | null
          referred_by_name?: string | null
          referred_by_name_snapshot?: string | null
          referred_by_profile_id?: string | null
          release_conditions?: string | null
          release_decided_at?: string | null
          release_decided_by?: string | null
          release_passed_at?: string | null
          release_requested_at?: string | null
          release_status?: string | null
          requested_overview_at?: string | null
          resident_state?: string | null
          scheduled_event_end?: string | null
          scheduled_event_id?: string | null
          scheduled_event_seat_id?: string | null
          scheduled_event_start?: string | null
          scheduled_event_url?: string | null
          scheduled_invitee_id?: string | null
          scheduling_status?: string
          source_details?: string | null
          source_id?: string | null
          stage_entered_at?: string
          state?: string | null
          status?: string
          success_page_type?: string | null
          team_id?: string | null
          team_size?: number | null
          training_started_at?: string | null
          training_unlock_override_by?: string | null
          training_unlocked_at?: string | null
          updated_at?: string
          upline_override_id?: string | null
          vsl_watched_at?: string | null
          wants_one_on_one?: boolean
          why_text?: string | null
          work_authorized?: boolean | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applicants_assigned_agentlink_link_id_fkey"
            columns: ["assigned_agentlink_link_id"]
            isOneToOne: false
            referencedRelation: "agentlink_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_assigned_manager_id_fkey"
            columns: ["assigned_manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_assigned_recruiter_id_fkey"
            columns: ["assigned_recruiter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_current_stage_id_fkey"
            columns: ["current_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_interview_calendar_id_fkey"
            columns: ["interview_calendar_id"]
            isOneToOne: false
            referencedRelation: "interview_calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_original_recruiter_id_fkey"
            columns: ["original_recruiter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_original_referral_profile_id_fkey"
            columns: ["original_referral_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_portal_invitation_id_fkey"
            columns: ["portal_invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_portal_profile_id_fkey"
            columns: ["portal_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_promoted_by_user_id_fkey"
            columns: ["promoted_by_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_referred_by_profile_id_fkey"
            columns: ["referred_by_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "applicant_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_upline_override_id_fkey"
            columns: ["upline_override_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata: Json | null
          new_value: Json | null
          previous_value: Json | null
          target_applicant_id: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          previous_value?: Json | null
          target_applicant_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          previous_value?: Json | null
          target_applicant_id?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_target_applicant_id_fkey"
            columns: ["target_applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      call_review_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          review_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          review_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          review_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_review_comments_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "call_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      call_reviews: {
        Row: {
          call_type: string
          created_at: string
          error: string | null
          id: string
          improvements: Json | null
          media_path: string | null
          media_url: string | null
          overall: number | null
          pillar_scores: Json | null
          profile_id: string
          provider_job_id: string | null
          sale_outcome: string | null
          source: string
          status: string
          summary: string | null
          title: string
          transcript: Json | null
          transcript_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          call_type?: string
          created_at?: string
          error?: string | null
          id?: string
          improvements?: Json | null
          media_path?: string | null
          media_url?: string | null
          overall?: number | null
          pillar_scores?: Json | null
          profile_id: string
          provider_job_id?: string | null
          sale_outcome?: string | null
          source?: string
          status?: string
          summary?: string | null
          title: string
          transcript?: Json | null
          transcript_text?: string | null
          updated_at?: string
        }
        Update: {
          call_type?: string
          created_at?: string
          error?: string | null
          id?: string
          improvements?: Json | null
          media_path?: string | null
          media_url?: string | null
          overall?: number | null
          pillar_scores?: Json | null
          profile_id?: string
          provider_job_id?: string | null
          sale_outcome?: string | null
          source?: string
          status?: string
          summary?: string | null
          title?: string
          transcript?: Json | null
          transcript_text?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      carrier_level_comp: {
        Row: {
          agency_level_id: string
          carrier_id: string
          comp_pct: number
        }
        ComputedFields: never
        Insert: {
          agency_level_id: string
          carrier_id: string
          comp_pct: number
        }
        Update: {
          agency_level_id?: string
          carrier_id?: string
          comp_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "carrier_level_comp_agency_level_id_fkey"
            columns: ["agency_level_id"]
            isOneToOne: false
            referencedRelation: "agency_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carrier_level_comp_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      carriers: {
        Row: {
          advance_structure: string | null
          carrier_debt: number
          contacts: NonNullable<Json>
          contract_level_pct: number | null
          created_at: string
          id: string
          name: string
          notes: string | null
          pay_frequency: string | null
          portal_url: string | null
          status: string
          support_phone: string | null
          turnaround: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advance_structure?: string | null
          carrier_debt?: number
          contacts?: NonNullable<Json>
          contract_level_pct?: number | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          pay_frequency?: string | null
          portal_url?: string | null
          status?: string
          support_phone?: string | null
          turnaround?: string | null
          updated_at?: string
        }
        Update: {
          advance_structure?: string | null
          carrier_debt?: number
          contacts?: NonNullable<Json>
          contract_level_pct?: number | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          pay_frequency?: string | null
          portal_url?: string | null
          status?: string
          support_phone?: string | null
          turnaround?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      coach_reference_calls: {
        Row: {
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          is_active: boolean
          media_path: string | null
          media_url: string | null
          provider_job_id: string | null
          source_review_id: string | null
          status: string
          title: string
          transcript_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          is_active?: boolean
          media_path?: string | null
          media_url?: string | null
          provider_job_id?: string | null
          source_review_id?: string | null
          status?: string
          title: string
          transcript_text?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          is_active?: boolean
          media_path?: string | null
          media_url?: string | null
          provider_job_id?: string | null
          source_review_id?: string | null
          status?: string
          title?: string
          transcript_text?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      coach_reference_scripts: {
        Row: {
          content: string
          created_at: string
          id: string
          is_active: boolean
          lead_type: string | null
          sections: NonNullable<Json>
          source_doc_id: string | null
          synced_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          is_active?: boolean
          lead_type?: string | null
          sections?: NonNullable<Json>
          source_doc_id?: string | null
          synced_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_active?: boolean
          lead_type?: string | null
          sections?: NonNullable<Json>
          source_doc_id?: string | null
          synced_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      coach_settings: {
        Row: {
          id: boolean
          min_score_for_approval: number | null
          rubric_notes: NonNullable<Json>
          tone_benchmark: string | null
          updated_at: string
          weights: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          min_score_for_approval?: number | null
          rubric_notes?: NonNullable<Json>
          tone_benchmark?: string | null
          updated_at?: string
          weights?: NonNullable<Json>
        }
        Update: {
          id?: boolean
          min_score_for_approval?: number | null
          rubric_notes?: NonNullable<Json>
          tone_benchmark?: string | null
          updated_at?: string
          weights?: NonNullable<Json>
        }
        Relationships: []
      }
      compliance_checklist_items: {
        Row: {
          active: boolean
          created_at: string
          guidance: string
          id: string
          label: string
          required: boolean
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          guidance?: string
          id?: string
          label: string
          required?: boolean
          sort?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          guidance?: string
          id?: string
          label?: string
          required?: boolean
          sort?: number
        }
        Relationships: []
      }
      contracting_request_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_stage: Database["public"]["Enums"]["contracting_stage"] | null
          id: string
          note: string | null
          request_id: string
          to_stage: Database["public"]["Enums"]["contracting_stage"] | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_stage?: Database["public"]["Enums"]["contracting_stage"] | null
          id?: string
          note?: string | null
          request_id: string
          to_stage?: Database["public"]["Enums"]["contracting_stage"] | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_stage?: Database["public"]["Enums"]["contracting_stage"] | null
          id?: string
          note?: string | null
          request_id?: string
          to_stage?: Database["public"]["Enums"]["contracting_stage"] | null
        }
        Relationships: [
          {
            foreignKeyName: "contracting_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "contracting_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      contracting_requests: {
        Row: {
          assignee_id: string | null
          carrier_id: string | null
          created_at: string
          created_by: string | null
          due_at: string | null
          id: string
          note: string | null
          payload: NonNullable<Json>
          profile_id: string
          stage: Database["public"]["Enums"]["contracting_stage"]
          type: Database["public"]["Enums"]["contracting_request_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          carrier_id?: string | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          note?: string | null
          payload?: NonNullable<Json>
          profile_id: string
          stage?: Database["public"]["Enums"]["contracting_stage"]
          type: Database["public"]["Enums"]["contracting_request_type"]
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          carrier_id?: string | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          note?: string | null
          payload?: NonNullable<Json>
          profile_id?: string
          stage?: Database["public"]["Enums"]["contracting_stage"]
          type?: Database["public"]["Enums"]["contracting_request_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracting_requests_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracting_requests_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracting_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_lessons: {
        Row: {
          blurb: string | null
          body: string | null
          duration: string | null
          file_path: string | null
          id: string
          is_published: boolean
          kind: string
          media_type: string | null
          module_id: string
          position: number
          quiz_pass_threshold: number
          reference_links: NonNullable<Json>
          resource_label: string | null
          resource_path: string | null
          resource_url: string | null
          title: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          blurb?: string | null
          body?: string | null
          duration?: string | null
          file_path?: string | null
          id?: string
          is_published?: boolean
          kind?: string
          media_type?: string | null
          module_id: string
          position?: number
          quiz_pass_threshold?: number
          reference_links?: NonNullable<Json>
          resource_label?: string | null
          resource_path?: string | null
          resource_url?: string | null
          title: string
          video_url?: string | null
        }
        Update: {
          blurb?: string | null
          body?: string | null
          duration?: string | null
          file_path?: string | null
          id?: string
          is_published?: boolean
          kind?: string
          media_type?: string | null
          module_id?: string
          position?: number
          quiz_pass_threshold?: number
          reference_links?: NonNullable<Json>
          resource_label?: string | null
          resource_path?: string | null
          resource_url?: string | null
          title?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          course_id: string
          id: string
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          id?: string
          position?: number
          title: string
        }
        Update: {
          course_id?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          created_at: string
          description: string | null
          id: string
          instructor_name: string | null
          instructor_role: string | null
          is_required: boolean
          long_description: string | null
          outcomes: string[]
          release_access: string
          slug: string | null
          status: string
          thumbnail_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          instructor_name?: string | null
          instructor_role?: string | null
          is_required?: boolean
          long_description?: string | null
          outcomes?: string[]
          release_access?: string
          slug?: string | null
          status?: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          instructor_name?: string | null
          instructor_role?: string | null
          is_required?: boolean
          long_description?: string | null
          outcomes?: string[]
          release_access?: string
          slug?: string | null
          status?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      dialer_requests: {
        Row: {
          account_action: string | null
          account_action_at: string | null
          agent_name: string
          baseline_lead_types: string[] | null
          baseline_states: string[] | null
          changed_at: string
          created_at: string
          dialer_username: string | null
          has_password: boolean
          id: string
          last_change: string
          last_synced_at: string | null
          lead_types: string[]
          request_status: string | null
          sheet_row: number | null
          states: string[]
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_action?: string | null
          account_action_at?: string | null
          agent_name: string
          baseline_lead_types?: string[] | null
          baseline_states?: string[] | null
          changed_at?: string
          created_at?: string
          dialer_username?: string | null
          has_password?: boolean
          id?: string
          last_change?: string
          last_synced_at?: string | null
          lead_types?: string[]
          request_status?: string | null
          sheet_row?: number | null
          states?: string[]
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_action?: string | null
          account_action_at?: string | null
          agent_name?: string
          baseline_lead_types?: string[] | null
          baseline_states?: string[] | null
          changed_at?: string
          created_at?: string
          dialer_username?: string | null
          has_password?: boolean
          id?: string
          last_change?: string
          last_synced_at?: string | null
          lead_types?: string[]
          request_status?: string | null
          sheet_row?: number | null
          states?: string[]
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_campaign_subscriptions: {
        Row: {
          campaign_slug: string
          created_at: string
          id: string
          subscribed: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_slug: string
          created_at?: string
          id?: string
          subscribed?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign_slug?: string
          created_at?: string
          id?: string
          subscribed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaign_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_campaigns: {
        Row: {
          audience: string
          cadence: string
          content: NonNullable<Json>
          created_at: string
          description: string | null
          enabled: boolean
          id: string
          last_sent_at: string | null
          name: string
          next_send_at: string | null
          optional: boolean
          schedule_label: string | null
          slug: string
          target_profile_id: string | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          cadence?: string
          content?: NonNullable<Json>
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          last_sent_at?: string | null
          name: string
          next_send_at?: string | null
          optional?: boolean
          schedule_label?: string | null
          slug: string
          target_profile_id?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          audience?: string
          cadence?: string
          content?: NonNullable<Json>
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          last_sent_at?: string | null
          name?: string
          next_send_at?: string | null
          optional?: boolean
          schedule_label?: string | null
          slug?: string
          target_profile_id?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaigns_target_profile_id_fkey"
            columns: ["target_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_campaigns_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          applicant_id: string | null
          automated: boolean
          campaign_slug: string | null
          category: string
          created_at: string
          cta_url: string | null
          delivered_at: string | null
          error: string | null
          html: string
          id: string
          meta: NonNullable<Json>
          profile_id: string | null
          provider_message_id: string | null
          sent_at: string | null
          sent_by: string | null
          status: string
          subject: string
          template_key: string
          template_name: string | null
          to_email: string
          to_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id?: string | null
          automated?: boolean
          campaign_slug?: string | null
          category?: string
          created_at?: string
          cta_url?: string | null
          delivered_at?: string | null
          error?: string | null
          html: string
          id?: string
          meta?: NonNullable<Json>
          profile_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: string
          subject: string
          template_key: string
          template_name?: string | null
          to_email: string
          to_name?: string | null
          updated_at?: string
        }
        Update: {
          applicant_id?: string | null
          automated?: boolean
          campaign_slug?: string | null
          category?: string
          created_at?: string
          cta_url?: string | null
          delivered_at?: string | null
          error?: string | null
          html?: string
          id?: string
          meta?: NonNullable<Json>
          profile_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: string
          subject?: string
          template_key?: string
          template_name?: string | null
          to_email?: string
          to_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_keys: {
        Row: {
          created_at: string
          send_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          send_key: string
        }
        Update: {
          created_at?: string
          send_key?: string
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          body_override: Json | null
          created_at: string
          enabled: boolean
          id: string
          subject_override: string | null
          template_name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body_override?: Json | null
          created_at?: string
          enabled?: boolean
          id?: string
          subject_override?: string | null
          template_name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body_override?: Json | null
          created_at?: string
          enabled?: boolean
          id?: string
          subject_override?: string | null
          template_name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          final_score: number | null
          id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          final_score?: number | null
          id?: string
          started_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          final_score?: number | null
          id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluations: {
        Row: {
          answers: NonNullable<Json>
          applicant_id: string | null
          created_at: string
          email: string
          id: string
          matched: boolean
          score: number | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          applicant_id?: string | null
          created_at?: string
          email: string
          id?: string
          matched?: boolean
          score?: number | null
        }
        Update: {
          answers?: NonNullable<Json>
          applicant_id?: string | null
          created_at?: string
          email?: string
          id?: string
          matched?: boolean
          score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
        ]
      }
      interview_calendars: {
        Row: {
          audience: string
          created_at: string
          enabled: boolean
          encrypted_api_key: string
          event_slug: string
          event_type_id: number
          id: string
          interview_format: string
          owner_id: string
          purpose: string
          timezone: string
          username: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          enabled?: boolean
          encrypted_api_key: string
          event_slug: string
          event_type_id: number
          id?: string
          interview_format?: string
          owner_id: string
          purpose?: string
          timezone?: string
          username: string
        }
        Update: {
          audience?: string
          created_at?: string
          enabled?: boolean
          encrypted_api_key?: string
          event_slug?: string
          event_type_id?: number
          id?: string
          interview_format?: string
          owner_id?: string
          purpose?: string
          timezone?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "interview_calendars_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_profile_id: string | null
          applicant_id: string | null
          can_invite_agents: boolean
          can_invite_leaders: boolean
          can_manage_resources: boolean
          created_at: string
          email: string
          expires_at: string
          first_name: string | null
          id: string
          instagram_handle: string | null
          invited_by: string | null
          last_name: string | null
          licensed: boolean
          manager_id: string | null
          notes: string | null
          npn: string | null
          parent_user_id: string | null
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          state: string | null
          status: string
          team_id: string | null
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_profile_id?: string | null
          applicant_id?: string | null
          can_invite_agents?: boolean
          can_invite_leaders?: boolean
          can_manage_resources?: boolean
          created_at?: string
          email: string
          expires_at?: string
          first_name?: string | null
          id?: string
          instagram_handle?: string | null
          invited_by?: string | null
          last_name?: string | null
          licensed?: boolean
          manager_id?: string | null
          notes?: string | null
          npn?: string | null
          parent_user_id?: string | null
          phone?: string | null
          role: Database["public"]["Enums"]["app_role"]
          state?: string | null
          status?: string
          team_id?: string | null
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_profile_id?: string | null
          applicant_id?: string | null
          can_invite_agents?: boolean
          can_invite_leaders?: boolean
          can_manage_resources?: boolean
          created_at?: string
          email?: string
          expires_at?: string
          first_name?: string | null
          id?: string
          instagram_handle?: string | null
          invited_by?: string | null
          last_name?: string | null
          licensed?: boolean
          manager_id?: string | null
          notes?: string | null
          npn?: string | null
          parent_user_id?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          state?: string | null
          status?: string
          team_id?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_accepted_profile_id_fkey"
            columns: ["accepted_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_parent_user_id_fkey"
            columns: ["parent_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string | null
          enrollment_id: string
          id: string
          lesson_id: string
          quiz_score: number | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          enrollment_id: string
          id?: string
          lesson_id: string
          quiz_score?: number | null
        }
        Update: {
          completed_at?: string | null
          enrollment_id?: string
          id?: string
          lesson_id?: string
          quiz_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      library_resource_tags: {
        Row: {
          resource_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          resource_id: string
          tag_id: string
        }
        Update: {
          resource_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_resource_tags_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "library_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_resource_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "library_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      library_resources: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          duration: string | null
          featured: boolean
          file_path: string | null
          id: string
          is_new: boolean
          is_required: boolean
          media_type: string | null
          position: number
          section: string
          slug: string | null
          status: string
          thumbnail_url: string | null
          title: string
          type: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          featured?: boolean
          file_path?: string | null
          id?: string
          is_new?: boolean
          is_required?: boolean
          media_type?: string | null
          position?: number
          section?: string
          slug?: string | null
          status?: string
          thumbnail_url?: string | null
          title: string
          type: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          featured?: boolean
          file_path?: string | null
          id?: string
          is_new?: boolean
          is_required?: boolean
          media_type?: string | null
          position?: number
          section?: string
          slug?: string | null
          status?: string
          thumbnail_url?: string | null
          title?: string
          type?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      library_tags: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      media_transcripts: {
        Row: {
          completed_at: string | null
          created_at: string
          error: string | null
          id: string
          notes: Json | null
          notes_error: string | null
          notes_status: string
          owner_id: string
          owner_type: string
          provider_job_id: string | null
          requested_at: string | null
          resolved_url: string | null
          source_url: string | null
          speaker_names: NonNullable<Json>
          status: string
          transcript_segments: Json | null
          transcript_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          notes?: Json | null
          notes_error?: string | null
          notes_status?: string
          owner_id: string
          owner_type: string
          provider_job_id?: string | null
          requested_at?: string | null
          resolved_url?: string | null
          source_url?: string | null
          speaker_names?: NonNullable<Json>
          status?: string
          transcript_segments?: Json | null
          transcript_text?: string | null
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          notes?: Json | null
          notes_error?: string | null
          notes_status?: string
          owner_id?: string
          owner_type?: string
          provider_job_id?: string | null
          requested_at?: string | null
          resolved_url?: string | null
          source_url?: string | null
          speaker_names?: NonNullable<Json>
          status?: string
          transcript_segments?: Json | null
          transcript_text?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      onboarding_sections: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_published: boolean
          position: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          position?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      onboarding_steps: {
        Row: {
          action_type: string
          action_url: string | null
          auto_course_id: string | null
          button_label: string | null
          completion_mode: string
          course_id: string | null
          created_at: string
          description: string | null
          id: string
          instructions: string | null
          internal_path: string | null
          is_published: boolean
          is_required: boolean
          position: number
          recording_id: string | null
          resource_id: string | null
          section_id: string | null
          show_schedule: boolean
          show_upline: boolean
          step_key: string
          substeps: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type?: string
          action_url?: string | null
          auto_course_id?: string | null
          button_label?: string | null
          completion_mode?: string
          course_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          instructions?: string | null
          internal_path?: string | null
          is_published?: boolean
          is_required?: boolean
          position?: number
          recording_id?: string | null
          resource_id?: string | null
          section_id?: string | null
          show_schedule?: boolean
          show_upline?: boolean
          step_key: string
          substeps?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          action_type?: string
          action_url?: string | null
          auto_course_id?: string | null
          button_label?: string | null
          completion_mode?: string
          course_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          instructions?: string | null
          internal_path?: string | null
          is_published?: boolean
          is_required?: boolean
          position?: number
          recording_id?: string | null
          resource_id?: string | null
          section_id?: string | null
          show_schedule?: boolean
          show_upline?: boolean
          step_key?: string
          substeps?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_steps_auto_course_id_fkey"
            columns: ["auto_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_steps_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_steps_recording_id_fkey"
            columns: ["recording_id"]
            isOneToOne: false
            referencedRelation: "recordings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_steps_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "library_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "onboarding_steps_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "onboarding_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_stages: {
        Row: {
          color: string
          created_at: string
          id: string
          is_archived: boolean
          is_completed_stage: boolean
          is_lost_stage: boolean
          name: string
          position: number
          slug: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          is_completed_stage?: boolean
          is_lost_stage?: boolean
          name: string
          position: number
          slug: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          is_completed_stage?: boolean
          is_lost_stage?: boolean
          name?: string
          position?: number
          slug?: string
        }
        Relationships: []
      }
      position_changes: {
        Row: {
          changed_by: string | null
          checked: NonNullable<Json>
          created_at: string
          from_key: string | null
          id: string
          note: string | null
          profile_id: string
          to_key: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          checked?: NonNullable<Json>
          created_at?: string
          from_key?: string | null
          id?: string
          note?: string | null
          profile_id: string
          to_key: string
        }
        Update: {
          changed_by?: string | null
          checked?: NonNullable<Json>
          created_at?: string
          from_key?: string | null
          id?: string
          note?: string | null
          profile_id?: string
          to_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "position_changes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          checklist: string[]
          grants_team_access: boolean
          key: string
          label: string
          percent_label: string | null
          rank: number
          short_code: string
        }
        ComputedFields: never
        Insert: {
          checklist?: string[]
          grants_team_access?: boolean
          key: string
          label: string
          percent_label?: string | null
          rank: number
          short_code: string
        }
        Update: {
          checklist?: string[]
          grants_team_access?: boolean
          key?: string
          label?: string
          percent_label?: string | null
          rank?: number
          short_code?: string
        }
        Relationships: []
      }
      presenters: {
        Row: {
          created_at: string
          id: string
          initials: string
          is_active: boolean
          is_external: boolean
          name: string
          photo_url: string | null
          profile_id: string | null
          role: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          initials: string
          is_active?: boolean
          is_external?: boolean
          name: string
          photo_url?: string | null
          profile_id?: string | null
          role?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          initials?: string
          is_active?: boolean
          is_external?: boolean
          name?: string
          photo_url?: string | null
          profile_id?: string | null
          role?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "presenters_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          assigned_agentlink_link_id: string | null
          avatar_url: string | null
          can_invite_agents: boolean
          can_invite_leaders: boolean
          can_manage_resources: boolean
          can_receive_applicants: boolean
          can_schedule_licensed: boolean
          created_at: string
          email: string | null
          first_name: string | null
          full_name: string | null
          hires: number
          id: string
          instagram_handle: string | null
          is_active: boolean
          last_name: string | null
          licensed: boolean
          licensed_calendly_updated_at: string | null
          licensed_calendly_url: string | null
          manager_id: string | null
          notification_prefs: Json | null
          npn: string | null
          one_on_one_calendly_updated_at: string | null
          one_on_one_calendly_url: string | null
          organization_path: string | null
          parent_user_id: string | null
          phone: string | null
          position_key: string
          recruiting_slug: string | null
          resident_state: string | null
          state: string | null
          status: string
          team_id: string | null
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_agentlink_link_id?: string | null
          avatar_url?: string | null
          can_invite_agents?: boolean
          can_invite_leaders?: boolean
          can_manage_resources?: boolean
          can_receive_applicants?: boolean
          can_schedule_licensed?: boolean
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: never
          hires?: number
          id: string
          instagram_handle?: string | null
          is_active?: boolean
          last_name?: string | null
          licensed?: boolean
          licensed_calendly_updated_at?: string | null
          licensed_calendly_url?: string | null
          manager_id?: string | null
          notification_prefs?: Json | null
          npn?: string | null
          one_on_one_calendly_updated_at?: string | null
          one_on_one_calendly_url?: string | null
          organization_path?: string | null
          parent_user_id?: string | null
          phone?: string | null
          position_key?: string
          recruiting_slug?: string | null
          resident_state?: string | null
          state?: string | null
          status?: string
          team_id?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          assigned_agentlink_link_id?: string | null
          avatar_url?: string | null
          can_invite_agents?: boolean
          can_invite_leaders?: boolean
          can_manage_resources?: boolean
          can_receive_applicants?: boolean
          can_schedule_licensed?: boolean
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: never
          hires?: number
          id?: string
          instagram_handle?: string | null
          is_active?: boolean
          last_name?: string | null
          licensed?: boolean
          licensed_calendly_updated_at?: string | null
          licensed_calendly_url?: string | null
          manager_id?: string | null
          notification_prefs?: Json | null
          npn?: string | null
          one_on_one_calendly_updated_at?: string | null
          one_on_one_calendly_url?: string | null
          organization_path?: string | null
          parent_user_id?: string | null
          phone?: string | null
          position_key?: string
          recruiting_slug?: string | null
          resident_state?: string | null
          state?: string | null
          status?: string
          team_id?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_assigned_agentlink_link_id_fkey"
            columns: ["assigned_agentlink_link_id"]
            isOneToOne: false
            referencedRelation: "agentlink_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_parent_user_id_fkey"
            columns: ["parent_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_position_key_fkey"
            columns: ["position_key"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "profiles_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_links: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          position: number
          sub: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          position?: number
          sub?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          position?: number
          sub?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      quiz_questions: {
        Row: {
          correct_index: number
          explanation: string | null
          id: string
          lesson_id: string
          options: string[]
          position: number
          question_text: string
        }
        ComputedFields: never
        Insert: {
          correct_index?: number
          explanation?: string | null
          id?: string
          lesson_id: string
          options?: string[]
          position?: number
          question_text: string
        }
        Update: {
          correct_index?: number
          explanation?: string | null
          id?: string
          lesson_id?: string
          options?: string[]
          position?: number
          question_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      recordings: {
        Row: {
          audio: boolean
          created_at: string
          description: string | null
          duration: string | null
          featured: boolean
          file_path: string | null
          format: string
          id: string
          is_new: boolean
          is_published: boolean
          position: number
          presenter_id: string
          presenter_role: string | null
          recorded_on: string | null
          sales_coach_guidance: Json | null
          sales_coach_learning_error: string | null
          sales_coach_learning_status: string
          sales_coach_source_hash: string | null
          slug: string | null
          status: string
          thumbnail_url: string | null
          title: string
          topic: string | null
          updated_at: string
          use_for_sales_coach: boolean
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          audio?: boolean
          created_at?: string
          description?: string | null
          duration?: string | null
          featured?: boolean
          file_path?: string | null
          format?: string
          id?: string
          is_new?: boolean
          is_published?: boolean
          position?: number
          presenter_id: string
          presenter_role?: string | null
          recorded_on?: string | null
          sales_coach_guidance?: Json | null
          sales_coach_learning_error?: string | null
          sales_coach_learning_status?: string
          sales_coach_source_hash?: string | null
          slug?: string | null
          status?: string
          thumbnail_url?: string | null
          title: string
          topic?: string | null
          updated_at?: string
          use_for_sales_coach?: boolean
          video_url?: string | null
        }
        Update: {
          audio?: boolean
          created_at?: string
          description?: string | null
          duration?: string | null
          featured?: boolean
          file_path?: string | null
          format?: string
          id?: string
          is_new?: boolean
          is_published?: boolean
          position?: number
          presenter_id?: string
          presenter_role?: string | null
          recorded_on?: string | null
          sales_coach_guidance?: Json | null
          sales_coach_learning_error?: string | null
          sales_coach_learning_status?: string
          sales_coach_source_hash?: string | null
          slug?: string | null
          status?: string
          thumbnail_url?: string | null
          title?: string
          topic?: string | null
          updated_at?: string
          use_for_sales_coach?: boolean
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recordings_presenter_id_fkey"
            columns: ["presenter_id"]
            isOneToOne: false
            referencedRelation: "presenters"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          body: string | null
          category: string
          created_at: string
          created_by: string | null
          cta: string | null
          description: string | null
          display_date: string | null
          id: string
          is_published: boolean
          kind: string
          long: string | null
          meta: string | null
          position: number
          published_by: string | null
          tags: string[]
          title: string
          type: string
          updated_at: string
          updated_by: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          cta?: string | null
          description?: string | null
          display_date?: string | null
          id?: string
          is_published?: boolean
          kind?: string
          long?: string | null
          meta?: string | null
          position?: number
          published_by?: string | null
          tags?: string[]
          title: string
          type?: string
          updated_at?: string
          updated_by?: string | null
          url?: string | null
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          cta?: string | null
          description?: string | null
          display_date?: string | null
          id?: string
          is_published?: boolean
          kind?: string
          long?: string | null
          meta?: string | null
          position?: number
          published_by?: string | null
          tags?: string[]
          title?: string
          type?: string
          updated_at?: string
          updated_by?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          agent_profile_id: string
          call_count: number
          call_group_id: string | null
          call_index: number
          carrier_id: string | null
          client_name: string
          client_state: string
          compliance_results: Json | null
          compliance_summary: string | null
          created_at: string
          drive_url: string | null
          id: string
          mime_type: string | null
          monthly_premium: number | null
          notes: string | null
          review_note: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          score: number | null
          score_band: string | null
          sold_on: string
          status: string
          status_error: string | null
          storage_path: string | null
          transcript_job_id: string | null
          transcript_segments: Json | null
          transcript_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_profile_id: string
          call_count?: number
          call_group_id?: string | null
          call_index?: number
          carrier_id?: string | null
          client_name: string
          client_state: string
          compliance_results?: Json | null
          compliance_summary?: string | null
          created_at?: string
          drive_url?: string | null
          id?: string
          mime_type?: string | null
          monthly_premium?: number | null
          notes?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number | null
          score_band?: string | null
          sold_on: string
          status?: string
          status_error?: string | null
          storage_path?: string | null
          transcript_job_id?: string | null
          transcript_segments?: Json | null
          transcript_text?: string | null
          updated_at?: string
        }
        Update: {
          agent_profile_id?: string
          call_count?: number
          call_group_id?: string | null
          call_index?: number
          carrier_id?: string | null
          client_name?: string
          client_state?: string
          compliance_results?: Json | null
          compliance_summary?: string | null
          created_at?: string
          drive_url?: string | null
          id?: string
          mime_type?: string | null
          monthly_premium?: number | null
          notes?: string | null
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number | null
          score_band?: string | null
          sold_on?: string
          status?: string
          status_error?: string | null
          storage_path?: string | null
          transcript_job_id?: string | null
          transcript_segments?: Json | null
          transcript_text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_carrier_id_fkey"
            columns: ["carrier_id"]
            isOneToOne: false
            referencedRelation: "carriers"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          key: string
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      tasks: {
        Row: {
          applicant_id: string | null
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          due_at: string | null
          id: string
          notes: string | null
          priority: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id?: string | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          notes?: string | null
          priority?: string
          title: string
          updated_at?: string
        }
        Update: {
          applicant_id?: string | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          notes?: string | null
          priority?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "applicants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      training_day_quizzes: {
        Row: {
          day_id: string
          is_published: boolean
          questions: NonNullable<Json>
          revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          day_id: string
          is_published?: boolean
          questions?: NonNullable<Json>
          revision?: number
          updated_at?: string
        }
        Update: {
          day_id?: string
          is_published?: boolean
          questions?: NonNullable<Json>
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_day_quizzes_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: true
            referencedRelation: "training_days"
            referencedColumns: ["id"]
          },
        ]
      }
      training_days: {
        Row: {
          checklist: string[]
          created_at: string
          day_label: string | null
          expected_sections: string[] | null
          id: string
          instructions: string | null
          is_published: boolean
          is_release: boolean
          objective: string | null
          position: number
          prompt: string | null
          slug: string
          title: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          checklist?: string[]
          created_at?: string
          day_label?: string | null
          expected_sections?: string[] | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          is_release?: boolean
          objective?: string | null
          position?: number
          prompt?: string | null
          slug: string
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          checklist?: string[]
          created_at?: string
          day_label?: string | null
          expected_sections?: string[] | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          is_release?: boolean
          objective?: string | null
          position?: number
          prompt?: string | null
          slug?: string
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: []
      }
      training_progress: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          day_id: string
          id: string
          is_override: boolean
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          day_id: string
          id?: string
          is_override?: boolean
          profile_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          day_id?: string
          id?: string
          is_override?: boolean
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_progress_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "training_days"
            referencedColumns: ["id"]
          },
        ]
      }
      training_quiz_attempts: {
        Row: {
          created_at: string
          day_id: string
          id: string
          passed: boolean
          profile_id: string
          results: NonNullable<Json>
          revision: number
          score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_id: string
          id?: string
          passed: boolean
          profile_id: string
          results: NonNullable<Json>
          revision: number
          score: number
        }
        Update: {
          created_at?: string
          day_id?: string
          id?: string
          passed?: boolean
          profile_id?: string
          results?: NonNullable<Json>
          revision?: number
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "training_quiz_attempts_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "training_days"
            referencedColumns: ["id"]
          },
        ]
      }
      training_reviewers: {
        Row: {
          created_at: string
          granted_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_reviewers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_roleplay_attempts: {
        Row: {
          coverage: string
          created_at: string
          custom_name: string | null
          day_id: string
          difficulty: string
          duration_seconds: number
          ended_at: string | null
          error: string | null
          id: string
          lead_type: string
          media_path: string | null
          need_feedback: Json | null
          practice_only: boolean
          profile_id: string
          review_id: string | null
          run_id: string | null
          session_id: string | null
          starred: boolean
          status: string
          submission_id: string | null
          transcript: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          coverage: string
          created_at?: string
          custom_name?: string | null
          day_id: string
          difficulty: string
          duration_seconds?: number
          ended_at?: string | null
          error?: string | null
          id?: string
          lead_type: string
          media_path?: string | null
          need_feedback?: Json | null
          practice_only?: boolean
          profile_id: string
          review_id?: string | null
          run_id?: string | null
          session_id?: string | null
          starred?: boolean
          status?: string
          submission_id?: string | null
          transcript?: NonNullable<Json>
        }
        Update: {
          coverage?: string
          created_at?: string
          custom_name?: string | null
          day_id?: string
          difficulty?: string
          duration_seconds?: number
          ended_at?: string | null
          error?: string | null
          id?: string
          lead_type?: string
          media_path?: string | null
          need_feedback?: Json | null
          practice_only?: boolean
          profile_id?: string
          review_id?: string | null
          run_id?: string | null
          session_id?: string | null
          starred?: boolean
          status?: string
          submission_id?: string | null
          transcript?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "training_roleplay_attempts_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "training_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_roleplay_attempts_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "call_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_roleplay_attempts_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "training_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      training_schedule_items: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          note: string | null
          position: number
          updated_at: string
          when_text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          note?: string | null
          position?: number
          updated_at?: string
          when_text: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          note?: string | null
          position?: number
          updated_at?: string
          when_text?: string
        }
        Relationships: []
      }
      training_submissions: {
        Row: {
          created_at: string
          day_id: string
          feedback: string | null
          file_path: string | null
          id: string
          link_url: string | null
          note: string | null
          profile_id: string
          review_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_id: string
          feedback?: string | null
          file_path?: string | null
          id?: string
          link_url?: string | null
          note?: string | null
          profile_id: string
          review_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          day_id?: string
          feedback?: string | null
          file_path?: string | null
          id?: string
          link_url?: string | null
          note?: string | null
          profile_id?: string
          review_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_submissions_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "training_days"
            referencedColumns: ["id"]
          },
        ]
      }
      training_voice_tickets: {
        Row: {
          attempt_id: string
          consumed_at: string | null
          expires_at: string
          persona: NonNullable<Json>
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          consumed_at?: string | null
          expires_at?: string
          persona: NonNullable<Json>
          token_hash: string
        }
        Update: {
          attempt_id?: string
          consumed_at?: string | null
          expires_at?: string
          persona?: NonNullable<Json>
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_voice_tickets_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: true
            referencedRelation: "training_roleplay_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      academy_can_manage: { Args: { _uid: string }; Returns: boolean }
      academy_slugify: { Args: { _txt: string }; Returns: string }
      add_agent_contract: {
        Args: {
          _carrier: string
          _profile: string
          _status: string
          _writing: string
        }
        Returns: string
      }
      admin_set_onboarding_step: {
        Args: { _applicant_id: string; _completed: boolean; _step: string }
        Returns: Json
      }
      advance_contracting_request: {
        Args: {
          _id: string
          _note: string
          _stage: Database["public"]["Enums"]["contracting_stage"]
        }
        Returns: undefined
      }
      applicant_interview_at: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["applicants"]["Row"],
            Database["public"]["Tables"]["applicants"]["ComputedFields"]
          >
        }
        Returns: string
      }
      can_access_user: {
        Args: { _target: string; _viewer: string }
        Returns: boolean
      }
      can_invite_role: {
        Args: { _inviter: string; _role: string }
        Returns: boolean
      }
      can_manage_contracting: {
        Args: { _profile: string; _uid: string }
        Returns: boolean
      }
      cancel_invitation: { Args: { _id: string }; Returns: Json }
      change_reporting_upline: {
        Args: {
          _actor: string
          _kind: string
          _target: string
          _upline: string
        }
        Returns: undefined
      }
      claim_training_voice_ticket: { Args: { _hash: string }; Returns: string }
      company_leaderboard: {
        Args: { payload: Json }
        Returns: {
          avatar_url: string
          completed_count: number
          contacted_count: number
          conversion: number
          full_name: string
          hired_count: number
          manager_name: string
          new_count: number
          prev_total: number
          profile_id: string
          promoted_count: number
          role: string
          scheduled_count: number
          team_name: string
          total: number
        }[]
      }
      company_leaderboard_positions: { Args: { payload: Json }; Returns: Json }
      course_release_ok: {
        Args: { _access: string; _uid: string }
        Returns: boolean
      }
      create_contracting_request: {
        Args: {
          _carrier: string
          _note: string
          _payload: Json
          _profile: string
          _type: Database["public"]["Enums"]["contracting_request_type"]
        }
        Returns: string
      }
      create_invitation: { Args: { payload: Json }; Returns: Json }
      default_onboarding_steps: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      descendant_ids: {
        Args: { _root: string }
        Returns: {
          id: string
        }[]
      }
      dialer_release_ok: { Args: { _uid: string }; Returns: boolean }
      email_claim_send: { Args: { _key: string }; Returns: boolean }
      enqueue_email: { Args: { payload: Json }; Returns: string }
      ensure_onboarding_invitation: {
        Args: { _applicant_id: string }
        Returns: Json
      }
      finalize_invitation_acceptance: { Args: { payload: Json }; Returns: Json }
      finalize_training_roleplay: {
        Args: { _attempt: string; _path: string; _profile: string }
        Returns: string
      }
      find_applicant_duplicate: {
        Args: { _email: string; _last_name: string; _phone: string }
        Returns: string
      }
      get_applicant_notify_context: { Args: { _token: string }; Returns: Json }
      get_evaluation_prefill: { Args: { _applicant_id: string }; Returns: Json }
      get_invitation_public: { Args: { _token: string }; Returns: Json }
      get_overview_prefill: { Args: { _token: string }; Returns: Json }
      get_primary_role: { Args: { _user_id: string }; Returns: string }
      get_recruiter_by_slug: {
        Args: { _slug: string }
        Returns: {
          avatar_url: string
          full_name: string
          id: string
          recruiting_slug: string
          team_name: string
        }[]
      }
      get_recruiter_for_applicant: {
        Args: { _applicant_id: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      highest_leader_in_chain: { Args: { _chain: Json }; Returns: string }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_descendant: {
        Args: { _ancestor: string; _target: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_training_reviewer: { Args: { _uid: string }; Returns: boolean }
      lookup_applicant_duplicate: {
        Args: { _email: string; _last_name: string; _phone: string }
        Returns: Json
      }
      mark_applicant_scheduled: { Args: { _email: string }; Returns: Json }
      mark_licensed_fallback: { Args: { _token: string }; Returns: Json }
      mark_scheduled_by_token: { Args: { _token: string }; Returns: Json }
      mark_vsl_watched_by_token: { Args: { _token: string }; Returns: Json }
      my_onboarding_substeps: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_position_key: { Args: Record<PropertyKey, never>; Returns: string }
      normalize_phone: { Args: { _txt: string }; Returns: string }
      onboarding_step_keys: {
        Args: { _required_only?: boolean }
        Returns: string[]
      }
      possible_duplicate_applicants: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          first_name: string
          group_key: string
          id: string
          last_name: string
          match_kind: string
          phone: string
          recruiter_name: string
          stage_name: string
        }[]
      }
      profile_display_names: {
        Args: { _ids: string[] }
        Returns: {
          id: string
          name: string
        }[]
      }
      promote_applicant_to_agent: { Args: { payload: Json }; Returns: Json }
      reconcile_auto_onboarding: {
        Args: { _profile_id: string }
        Returns: undefined
      }
      remove_agent_contract: { Args: { _contract: string }; Returns: undefined }
      replace_interview_calendar: {
        Args: {
          _encrypted_key: string
          _event_id: number
          _owner: string
          _slug: string
          _timezone: string
          _username: string
        }
        Returns: string
      }
      replace_interview_calendars: {
        Args: { _events: Json; _owner: string }
        Returns: undefined
      }
      resend_invitation: { Args: { _id: string }; Returns: Json }
      resolve_applicant_upline: {
        Args: { _recruiter: string }
        Returns: string
      }
      resolve_one_on_one_url: { Args: { _profile_id: string }; Returns: string }
      resolve_scheduling_context: { Args: { _token: string }; Returns: Json }
      save_training_day_quiz: {
        Args: { _day_id: string; _published: boolean; _questions: Json }
        Returns: undefined
      }
      search_recruiters: {
        Args: { _q: string }
        Returns: {
          avatar_url: string
          full_name: string
          id: string
          recruiting_slug: string
          team_name: string
        }[]
      }
      set_agent_level: {
        Args: { _level: string; _profile: string }
        Returns: number
      }
      set_contract_status: {
        Args: { _contract: string; _status: string }
        Returns: undefined
      }
      set_contract_writing_number: {
        Args: { _contract: string; _writing: string }
        Returns: undefined
      }
      set_interview_confirmation: {
        Args: { _action: string; _id: string; _value: boolean }
        Returns: Json
      }
      set_position: {
        Args: {
          _checked: Json
          _note: string
          _position: string
          _profile: string
        }
        Returns: undefined
      }
      set_requested_overview: {
        Args: { _at: string; _token: string }
        Returns: Json
      }
      slugify_name: { Args: { _text: string }; Returns: string }
      submit_application: { Args: { payload: Json }; Returns: Json }
      submit_evaluation: { Args: { payload: Json }; Returns: Json }
      submit_training_roleplay: {
        Args: { _attempt: string; _note: string; _profile: string }
        Returns: Json
      }
      submit_training_roleplay_versions: {
        Args: {
          _attempt: string
          _note: string
          _profile: string
          _replace?: string
        }
        Returns: Json
      }
      toggle_onboarding_substep: {
        Args: { _done: boolean; _step: string; _sub: string }
        Returns: Json
      }
      training_homework_difficulty: {
        Args: { _day_label: string; _is_release: boolean; _slug: string }
        Returns: string
      }
      training_homework_difficulty_allowed: {
        Args: { _difficulty: string; _minimum: string }
        Returns: boolean
      }
      update_onboarding: { Args: { _step: string }; Returns: Json }
    }
    Enums: {
      app_role: "agent" | "manager" | "admin" | "super_admin" | "leader"
      contracting_request_type:
        | "new_appointment"
        | "comp_change"
        | "release"
        | "transfer"
        | "other"
      contracting_stage:
        | "action_required"
        | "submitted"
        | "processing"
        | "approved"
        | "completed"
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
      app_role: ["agent", "manager", "admin", "super_admin", "leader"],
      contracting_request_type: [
        "new_appointment",
        "comp_change",
        "release",
        "transfer",
        "other",
      ],
      contracting_stage: [
        "action_required",
        "submitted",
        "processing",
        "approved",
        "completed",
      ],
    },
  },
} as const
