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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          account_color: string
          account_icon: string
          account_number: string | null
          created_at: string
          id: string
          initial_balance: number
          institution: string
          is_demo: boolean
          is_savings: boolean
          name: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_color?: string
          account_icon?: string
          account_number?: string | null
          created_at?: string
          id?: string
          initial_balance?: number
          institution?: string
          is_demo?: boolean
          is_savings?: boolean
          name: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_color?: string
          account_icon?: string
          account_number?: string | null
          created_at?: string
          id?: string
          initial_balance?: number
          institution?: string
          is_demo?: boolean
          is_savings?: boolean
          name?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      budget_categories: {
        Row: {
          budget_id: string
          category_id: string
          created_at: string
          id: string
          limit_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget_id: string
          category_id: string
          created_at?: string
          id?: string
          limit_amount?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          budget_id?: string
          category_id?: string
          created_at?: string
          id?: string
          limit_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_categories_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "budgets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          created_at: string
          id: string
          month: string
          total_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          total_amount?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_demo: boolean
          kind: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_demo?: boolean
          kind?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_demo?: boolean
          kind?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      escalepay_webhook_events: {
        Row: {
          event_type: string | null
          id: string
          payload: NonNullable<Json>
          processing_note: string | null
          processing_status: string
          provider_event_id: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_type?: string | null
          id?: string
          payload: NonNullable<Json>
          processing_note?: string | null
          processing_status?: string
          provider_event_id?: string | null
          received_at?: string
        }
        Update: {
          event_type?: string | null
          id?: string
          payload?: NonNullable<Json>
          processing_note?: string | null
          processing_status?: string
          provider_event_id?: string | null
          received_at?: string
        }
        Relationships: []
      }
      household_bills: {
        Row: {
          active: boolean
          amount: number
          created_at: string
          due_day: number
          emoji: string
          id: string
          last_paid_month: string | null
          member: string | null
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount: number
          created_at?: string
          due_day?: number
          emoji?: string
          id?: string
          last_paid_month?: string | null
          member?: string | null
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          amount?: number
          created_at?: string
          due_day?: number
          emoji?: string
          id?: string
          last_paid_month?: string | null
          member?: string | null
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      loan_payments: {
        Row: {
          account_id: string | null
          amount: number
          created_at: string
          id: string
          image_path: string | null
          is_demo: boolean
          loan_id: string
          notes: string | null
          paid_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          created_at?: string
          id?: string
          image_path?: string | null
          is_demo?: boolean
          loan_id: string
          notes?: string | null
          paid_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          created_at?: string
          id?: string
          image_path?: string | null
          is_demo?: boolean
          loan_id?: string
          notes?: string | null
          paid_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loan_payments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_payments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          amount: number
          created_at: string
          due_date: string | null
          id: string
          is_demo: boolean
          loan_date: string
          notes: string | null
          person_name: string
          reason: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          due_date?: string | null
          id?: string
          is_demo?: boolean
          loan_date?: string
          notes?: string | null
          person_name: string
          reason?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string | null
          id?: string
          is_demo?: boolean
          loan_date?: string
          notes?: string | null
          person_name?: string
          reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      melfy_connect_devices: {
        Row: {
          created_at: string
          device_name: string
          id: string
          last_seen_at: string | null
          platform: string
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_name: string
          id?: string
          last_seen_at?: string | null
          platform: string
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_name?: string
          id?: string
          last_seen_at?: string | null
          platform?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      melfy_connect_messages: {
        Row: {
          device_id: string
          encrypted_raw_message: string
          error_message: string | null
          id: string
          message_hash: string
          occurred_at: string | null
          parsed_payload: Json | null
          provider: string
          received_at: string
          reference: string | null
          status: string
          sync_id: string | null
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_id: string
          encrypted_raw_message: string
          error_message?: string | null
          id?: string
          message_hash: string
          occurred_at?: string | null
          parsed_payload?: Json | null
          provider?: string
          received_at?: string
          reference?: string | null
          status?: string
          sync_id?: string | null
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          device_id?: string
          encrypted_raw_message?: string
          error_message?: string | null
          id?: string
          message_hash?: string
          occurred_at?: string | null
          parsed_payload?: Json | null
          provider?: string
          received_at?: string
          reference?: string | null
          status?: string
          sync_id?: string | null
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "melfy_connect_messages_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "melfy_connect_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "melfy_connect_messages_sync_id_fkey"
            columns: ["sync_id"]
            isOneToOne: false
            referencedRelation: "melfy_connect_syncs"
            referencedColumns: ["id"]
          },
        ]
      }
      melfy_connect_syncs: {
        Row: {
          completed_at: string | null
          device_id: string
          failed_count: number
          id: string
          ignored_count: number
          processed_count: number
          received_count: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          device_id: string
          failed_count?: number
          id?: string
          ignored_count?: number
          processed_count?: number
          received_count?: number
          started_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          device_id?: string
          failed_count?: number
          id?: string
          ignored_count?: number
          processed_count?: number
          received_count?: number
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "melfy_connect_syncs_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "melfy_connect_devices"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          id: string
          notification_key: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          notification_key: string
          sent_at?: string
          user_id: string
        }
        Update: {
          id?: string
          notification_key?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          daily_reminders_enabled: boolean
          daily_times: string[]
          fixed_bills_reminders: boolean
          loans_reminders: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          daily_reminders_enabled?: boolean
          daily_times?: string[]
          fixed_bills_reminders?: boolean
          loans_reminders?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          daily_reminders_enabled?: boolean
          daily_times?: string[]
          fixed_bills_reminders?: boolean
          loans_reminders?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_receipts: {
        Row: {
          admin_notes: string | null
          amount: number
          billing_cycle: string
          created_at: string
          id: string
          payment_method: string
          payment_phone: string
          plan: string
          receipt_path: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
          whatsapp_phone: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount: number
          billing_cycle: string
          created_at?: string
          id?: string
          payment_method: string
          payment_phone: string
          plan: string
          receipt_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
          whatsapp_phone: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          billing_cycle?: string
          created_at?: string
          id?: string
          payment_method?: string
          payment_phone?: string
          plan?: string
          receipt_path?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
          whatsapp_phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_advances: {
        Row: {
          advance_date: string
          amount: number
          created_at: string
          id: string
          is_demo: boolean
          notes: string | null
          purpose: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          advance_date?: string
          amount: number
          created_at?: string
          id?: string
          is_demo?: boolean
          notes?: string | null
          purpose: string
          updated_at?: string
          user_id: string
        }
        Update: {
          advance_date?: string
          amount?: number
          created_at?: string
          id?: string
          is_demo?: boolean
          notes?: string | null
          purpose?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          currency: string
          display_name: string | null
          email: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          display_name?: string | null
          email?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          device_type: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          device_type: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          device_type?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      savings_goals: {
        Row: {
          account_id: string | null
          created_at: string
          emoji: string
          id: string
          name: string
          saved_amount: number
          target_amount: number
          target_date: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          emoji?: string
          id?: string
          name: string
          saved_amount?: number
          target_amount: number
          target_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          emoji?: string
          id?: string
          name?: string
          saved_amount?: number
          target_amount?: number
          target_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "savings_goals_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_agent_logs: {
        Row: {
          action: string
          billing_cycle: string | null
          created_at: string
          expires_at: string | null
          id: string
          next_plan: string
          next_status: string
          previous_plan: string | null
          previous_status: string | null
          reason: string | null
          source: string
          started_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          billing_cycle?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          next_plan: string
          next_status: string
          previous_plan?: string | null
          previous_status?: string | null
          reason?: string | null
          source?: string
          started_at?: string | null
          user_id: string
        }
        Update: {
          action?: string
          billing_cycle?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          next_plan?: string
          next_status?: string
          previous_plan?: string | null
          previous_status?: string | null
          reason?: string | null
          source?: string
          started_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          auto_downgraded_at: string | null
          billing_cycle: string | null
          created_at: string
          deactivated_at: string | null
          expires_at: string | null
          id: string
          last_payment_at: string | null
          plan: string
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_downgraded_at?: string | null
          billing_cycle?: string | null
          created_at?: string
          deactivated_at?: string | null
          expires_at?: string | null
          id?: string
          last_payment_at?: string | null
          plan?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_downgraded_at?: string | null
          billing_cycle?: string | null
          created_at?: string
          deactivated_at?: string | null
          expires_at?: string | null
          id?: string
          last_payment_at?: string | null
          plan?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          account_id: string | null
          advance_id: string | null
          amount: number
          category_id: string | null
          confirmed: boolean
          created_at: string
          description: string
          id: string
          image_path: string | null
          is_demo: boolean
          method: string | null
          notes: string | null
          source_balance: number | null
          source_fee: number | null
          source_message_id: string | null
          source_provider: string | null
          source_reference: string | null
          sync_status: string | null
          transfer_group: string | null
          tx_date: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          advance_id?: string | null
          amount: number
          category_id?: string | null
          confirmed?: boolean
          created_at?: string
          description: string
          id?: string
          image_path?: string | null
          is_demo?: boolean
          method?: string | null
          notes?: string | null
          source_balance?: number | null
          source_fee?: number | null
          source_message_id?: string | null
          source_provider?: string | null
          source_reference?: string | null
          sync_status?: string | null
          transfer_group?: string | null
          tx_date?: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          advance_id?: string | null
          amount?: number
          category_id?: string | null
          confirmed?: boolean
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          is_demo?: boolean
          method?: string | null
          notes?: string | null
          source_balance?: number | null
          source_fee?: number | null
          source_message_id?: string | null
          source_provider?: string | null
          source_reference?: string | null
          sync_status?: string | null
          transfer_group?: string | null
          tx_date?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_advance_id_fkey"
            columns: ["advance_id"]
            isOneToOne: false
            referencedRelation: "personal_advances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_source_message_id_fkey"
            columns: ["source_message_id"]
            isOneToOne: false
            referencedRelation: "melfy_connect_messages"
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
      activate_free_plan: {
        Args: Record<PropertyKey, never>
        Returns: {
          auto_downgraded_at: string | null
          billing_cycle: string | null
          created_at: string
          deactivated_at: string | null
          expires_at: string | null
          id: string
          last_payment_at: string | null
          plan: string
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "subscriptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      activate_subscription_cycle: {
        Args: {
          _cycle?: string
          _plan?: string
          _reason?: string
          _source?: string
          _user_id: string
        }
        Returns: Json
      }
      add_billing_cycle: {
        Args: { _base_date: string; _cycle: string }
        Returns: string
      }
      approve_payment_receipt: {
        Args: { _receipt_id: string }
        Returns: string
      }
      has_active_subscription: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_subscription_agent_authorized: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      melfy_today: { Args: Record<PropertyKey, never>; Returns: string }
      process_escalepay_payment: {
        Args: {
          _billing_cycle: string
          _email: string
          _event_id: string
          _note?: string
          _provider_ref: string
        }
        Returns: Json
      }
      reject_payment_receipt: {
        Args: { _reason: string; _receipt_id: string }
        Returns: undefined
      }
      run_subscription_agent: { Args: { _source?: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
