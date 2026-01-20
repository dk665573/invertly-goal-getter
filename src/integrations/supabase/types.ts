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
    PostgrestVersion: "12.2.12 (cd3cf9e)"
  }
  public: {
    Tables: {
      analytics_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_type: string
          id: string
          referrer: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_type: string
          id?: string
          referrer?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_type?: string
          id?: string
          referrer?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      customers: {
        Row: {
          created_at: string
          email: string
          id: string
          stripe_customer_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          stripe_customer_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          stripe_customer_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      device_ids: {
        Row: {
          created_at: string
          device_id: string
          id: string
          platform: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          device_id: string
          id?: string
          platform?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_id?: string
          id?: string
          platform?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      goal_sessions: {
        Row: {
          created_at: string
          device_id: string | null
          failures: Json
          goal: string
          id: string
          successes: Json
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          device_id?: string | null
          failures?: Json
          goal: string
          id?: string
          successes?: Json
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_id?: string | null
          failures?: Json
          goal?: string
          id?: string
          successes?: Json
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      habit_completions: {
        Row: {
          completed_at: string
          created_at: string
          habit_id: string
          id: string
        }
        Insert: {
          completed_at?: string
          created_at?: string
          habit_id: string
          id?: string
        }
        Update: {
          completed_at?: string
          created_at?: string
          habit_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_completions_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          created_at: string
          description: string | null
          frequency: string
          generation_count: number | null
          id: string
          is_active: boolean
          next_due_date: string | null
          notification_time: string
          notification_timestamp: string | null
          original_habit_id: string | null
          parent_habit_id: string | null
          start_date: string
          streak_count: number
          success_item_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          frequency?: string
          generation_count?: number | null
          id?: string
          is_active?: boolean
          next_due_date?: string | null
          notification_time?: string
          notification_timestamp?: string | null
          original_habit_id?: string | null
          parent_habit_id?: string | null
          start_date?: string
          streak_count?: number
          success_item_id?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          frequency?: string
          generation_count?: number | null
          id?: string
          is_active?: boolean
          next_due_date?: string | null
          notification_time?: string
          notification_timestamp?: string | null
          original_habit_id?: string | null
          parent_habit_id?: string | null
          start_date?: string
          streak_count?: number
          success_item_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habits_parent_habit_id_fkey"
            columns: ["parent_habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habits_success_item_id_fkey"
            columns: ["success_item_id"]
            isOneToOne: false
            referencedRelation: "success_items"
            referencedColumns: ["id"]
          },
        ]
      }
      iap_logs: {
        Row: {
          created_at: string
          environment_info: Json | null
          error_info: Json | null
          event_data: Json | null
          event_timestamp: string
          event_type: string
          id: string
          session_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          environment_info?: Json | null
          error_info?: Json | null
          event_data?: Json | null
          event_timestamp?: string
          event_type: string
          id?: string
          session_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          environment_info?: Json | null
          error_info?: Json | null
          event_data?: Json | null
          event_timestamp?: string
          event_type?: string
          id?: string
          session_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      iap_purchase_attempts: {
        Row: {
          apple_transaction_id: string | null
          attempt_started_at: string
          attempt_status: string
          created_at: string
          environment_data: Json | null
          error_message: string | null
          id: string
          last_updated_at: string
          product_id: string
          receipt_data: Json | null
          user_id: string | null
          validation_result: Json | null
        }
        Insert: {
          apple_transaction_id?: string | null
          attempt_started_at?: string
          attempt_status: string
          created_at?: string
          environment_data?: Json | null
          error_message?: string | null
          id?: string
          last_updated_at?: string
          product_id: string
          receipt_data?: Json | null
          user_id?: string | null
          validation_result?: Json | null
        }
        Update: {
          apple_transaction_id?: string | null
          attempt_started_at?: string
          attempt_status?: string
          created_at?: string
          environment_data?: Json | null
          error_message?: string | null
          id?: string
          last_updated_at?: string
          product_id?: string
          receipt_data?: Json | null
          user_id?: string | null
          validation_result?: Json | null
        }
        Relationships: []
      }
      native_purchases: {
        Row: {
          apple_receipt_data: string | null
          auto_resume_date: string | null
          billing_issues_detected_at: string | null
          cancel_at_period_end: boolean | null
          created_at: string
          expiration_date: string | null
          id: string
          is_active: boolean
          is_test: boolean
          original_transaction_id: string | null
          period_type: string | null
          platform: string
          product_id: string
          purchase_date: string
          receipt_data: string | null
          revenuecat_app_user_id: string | null
          revenuecat_subscriber_attributes: Json | null
          store: string | null
          transaction_id: string | null
          trial_end: string | null
          unsubscribe_detected_at: string | null
          updated_at: string
          user_id: string
          verification_data: Json | null
          verification_status: string | null
          verified_at: string | null
          will_renew: boolean | null
        }
        Insert: {
          apple_receipt_data?: string | null
          auto_resume_date?: string | null
          billing_issues_detected_at?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          expiration_date?: string | null
          id?: string
          is_active?: boolean
          is_test?: boolean
          original_transaction_id?: string | null
          period_type?: string | null
          platform: string
          product_id: string
          purchase_date?: string
          receipt_data?: string | null
          revenuecat_app_user_id?: string | null
          revenuecat_subscriber_attributes?: Json | null
          store?: string | null
          transaction_id?: string | null
          trial_end?: string | null
          unsubscribe_detected_at?: string | null
          updated_at?: string
          user_id: string
          verification_data?: Json | null
          verification_status?: string | null
          verified_at?: string | null
          will_renew?: boolean | null
        }
        Update: {
          apple_receipt_data?: string | null
          auto_resume_date?: string | null
          billing_issues_detected_at?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          expiration_date?: string | null
          id?: string
          is_active?: boolean
          is_test?: boolean
          original_transaction_id?: string | null
          period_type?: string | null
          platform?: string
          product_id?: string
          purchase_date?: string
          receipt_data?: string | null
          revenuecat_app_user_id?: string | null
          revenuecat_subscriber_attributes?: Json | null
          store?: string | null
          transaction_id?: string | null
          trial_end?: string | null
          unsubscribe_detected_at?: string | null
          updated_at?: string
          user_id?: string
          verification_data?: Json | null
          verification_status?: string | null
          verified_at?: string | null
          will_renew?: boolean | null
        }
        Relationships: []
      }
      notification_logs: {
        Row: {
          created_at: string
          habit_id: string | null
          id: string
          log_type: string
          message: string
          metadata: Json | null
          user_id: string
        }
        Insert: {
          created_at?: string
          habit_id?: string | null
          id?: string
          log_type: string
          message: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          habit_id?: string | null
          id?: string
          log_type?: string
          message?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      prices: {
        Row: {
          active: boolean | null
          created_at: string
          currency: string | null
          description: string | null
          id: string
          interval: string | null
          interval_count: number | null
          metadata: Json | null
          product_id: string | null
          trial_period_days: number | null
          type: string | null
          unit_amount: number | null
          updated_at: string
        }
        Insert: {
          active?: boolean | null
          created_at?: string
          currency?: string | null
          description?: string | null
          id: string
          interval?: string | null
          interval_count?: number | null
          metadata?: Json | null
          product_id?: string | null
          trial_period_days?: number | null
          type?: string | null
          unit_amount?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean | null
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          interval?: string | null
          interval_count?: number | null
          metadata?: Json | null
          product_id?: string | null
          trial_period_days?: number | null
          type?: string | null
          unit_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean | null
          created_at: string
          description: string | null
          id: string
          image: string | null
          metadata: Json | null
          name: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean | null
          created_at?: string
          description?: string | null
          id: string
          image?: string | null
          metadata?: Json | null
          name?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean | null
          created_at?: string
          description?: string | null
          id?: string
          image?: string | null
          metadata?: Json | null
          name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          show_debug_panel: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          show_debug_panel?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          show_debug_panel?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      revenuecat_webhook_events: {
        Row: {
          app_user_id: string
          created_at: string
          entitlement_ids: string[] | null
          environment: string | null
          event_timestamp_ms: number
          event_type: string
          id: string
          original_app_user_id: string | null
          processed: boolean
          processed_at: string | null
          product_id: string | null
          raw_event: Json
          received_at: string
          store: string | null
        }
        Insert: {
          app_user_id: string
          created_at?: string
          entitlement_ids?: string[] | null
          environment?: string | null
          event_timestamp_ms: number
          event_type: string
          id?: string
          original_app_user_id?: string | null
          processed?: boolean
          processed_at?: string | null
          product_id?: string | null
          raw_event?: Json
          received_at?: string
          store?: string | null
        }
        Update: {
          app_user_id?: string
          created_at?: string
          entitlement_ids?: string[] | null
          environment?: string | null
          event_timestamp_ms?: number
          event_type?: string
          id?: string
          original_app_user_id?: string | null
          processed?: boolean
          processed_at?: string | null
          product_id?: string | null
          raw_event?: Json
          received_at?: string
          store?: string | null
        }
        Relationships: []
      }
      stripe_subscriptions_legacy: {
        Row: {
          cancel_at: string | null
          cancel_at_period_end: boolean | null
          canceled_at: string | null
          created: string
          created_at: string
          current_period_end: string
          current_period_start: string
          ended_at: string | null
          id: string
          metadata: Json | null
          price_id: string | null
          quantity: number | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          trial_end: string | null
          trial_start: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          cancel_at?: string | null
          cancel_at_period_end?: boolean | null
          canceled_at?: string | null
          created: string
          created_at?: string
          current_period_end: string
          current_period_start: string
          ended_at?: string | null
          id?: string
          metadata?: Json | null
          price_id?: string | null
          quantity?: number | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          cancel_at?: string | null
          cancel_at_period_end?: boolean | null
          canceled_at?: string | null
          created?: string
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          ended_at?: string | null
          id?: string
          metadata?: Json | null
          price_id?: string | null
          quantity?: number | null
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
          stripe_customer_id: string | null
          subscribed: boolean
          subscription_end: string | null
          subscription_tier: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          stripe_customer_id?: string | null
          subscribed?: boolean
          subscription_end?: string | null
          subscription_tier?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          stripe_customer_id?: string | null
          subscribed?: boolean
          subscription_end?: string | null
          subscription_tier?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          expires_at: string | null
          is_pro: boolean
          last_event: string | null
          last_sync_source: string | null
          original_transaction_id: string | null
          platform: string | null
          product_id: string | null
          purchase_date: string | null
          raw: Json | null
          rc_app_user_id: string | null
          status: string | null
          store: string | null
          tier: string | null
          transaction_id: string | null
          trial_end: string | null
          updated_at: string
          user_id: string
          will_renew: boolean | null
        }
        Insert: {
          cancel_at_period_end?: boolean | null
          expires_at?: string | null
          is_pro?: boolean
          last_event?: string | null
          last_sync_source?: string | null
          original_transaction_id?: string | null
          platform?: string | null
          product_id?: string | null
          purchase_date?: string | null
          raw?: Json | null
          rc_app_user_id?: string | null
          status?: string | null
          store?: string | null
          tier?: string | null
          transaction_id?: string | null
          trial_end?: string | null
          updated_at?: string
          user_id: string
          will_renew?: boolean | null
        }
        Update: {
          cancel_at_period_end?: boolean | null
          expires_at?: string | null
          is_pro?: boolean
          last_event?: string | null
          last_sync_source?: string | null
          original_transaction_id?: string | null
          platform?: string | null
          product_id?: string | null
          purchase_date?: string | null
          raw?: Json | null
          rc_app_user_id?: string | null
          status?: string | null
          store?: string | null
          tier?: string | null
          transaction_id?: string | null
          trial_end?: string | null
          updated_at?: string
          user_id?: string
          will_renew?: boolean | null
        }
        Relationships: []
      }
      success_items: {
        Row: {
          content: string
          created_at: string
          goal_session_id: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          goal_session_id: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          goal_session_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "success_items_goal_session_id_fkey"
            columns: ["goal_session_id"]
            isOneToOne: false
            referencedRelation: "goal_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_feedback: {
        Row: {
          created_at: string
          device_info: Json | null
          feedback_type: string
          id: string
          message: string
          page_url: string | null
          rating: number | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          device_info?: Json | null
          feedback_type: string
          id?: string
          message: string
          page_url?: string | null
          rating?: number | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: Json | null
          feedback_type?: string
          id?: string
          message?: string
          page_url?: string | null
          rating?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string
          device_id: string
          duration_seconds: number | null
          ended_at: string | null
          id: string
          last_screen: string | null
          platform: string | null
          session_id: string
          started_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          device_id: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          last_screen?: string | null
          platform?: string | null
          session_id: string
          started_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          device_id?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          last_screen?: string | null
          platform?: string | null
          session_id?: string
          started_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      zapier_triggers: {
        Row: {
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          payload_data: Json | null
          success: boolean
          user_id: string | null
          webhook_url: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          payload_data?: Json | null
          success?: boolean
          user_id?: string | null
          webhook_url: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          payload_data?: Json | null
          success?: boolean
          user_id?: string | null
          webhook_url?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_next_due_date: {
        Args: { frequency: string; input_date: string }
        Returns: string
      }
      get_active_subscriptions: {
        Args: never
        Returns: {
          cancel_at: string
          cancel_at_period_end: boolean
          canceled_at: string
          created: string
          created_at: string
          currency: string
          current_period_end: string
          current_period_start: string
          ended_at: string
          id: string
          metadata: Json
          price_id: string
          price_interval: string
          product_name: string
          quantity: number
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          trial_end: string
          trial_start: string
          unit_amount: number
          updated_at: string
          user_id: string
        }[]
      }
      get_recent_iap_logs: {
        Args: { hours_back?: number; limit_count?: number }
        Returns: {
          environment_info: Json
          error_info: Json
          event_data: Json
          event_timestamp: string
          event_type: string
          id: string
          session_id: string
          user_id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
