export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      billing: {
        Row: {
          cancel_at_period_end: boolean;
          current_period_end: string | null;
          plan_interval: string | null;
          status: string | null;
          stripe_customer_id: string;
          stripe_subscription_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_at_period_end?: boolean;
          current_period_end?: string | null;
          plan_interval?: string | null;
          status?: string | null;
          stripe_customer_id: string;
          stripe_subscription_id?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          cancel_at_period_end?: boolean;
          current_period_end?: string | null;
          plan_interval?: string | null;
          status?: string | null;
          stripe_customer_id?: string;
          stripe_subscription_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      calendar_feeds: {
        Row: {
          created_at: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          token: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      forwarded_emails: {
        Row: {
          confident: boolean;
          fields: Json | null;
          id: string;
          provider_id: string;
          received_at: string;
          status: Database['public']['Enums']['forwarded_status'];
          subject: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          confident?: boolean;
          fields?: Json | null;
          id?: string;
          provider_id: string;
          received_at?: string;
          status?: Database['public']['Enums']['forwarded_status'];
          subject?: string;
          user_id: string;
        };
        Update: {
          confident?: boolean;
          fields?: Json | null;
          id?: string;
          provider_id?: string;
          received_at?: string;
          status?: Database['public']['Enums']['forwarded_status'];
          subject?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      forwarding_addresses: {
        Row: {
          created_at: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          token: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      household_invites: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          household_id: string;
          id: string;
          invited_by: string | null;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          email: string;
          expires_at?: string;
          household_id: string;
          id?: string;
          invited_by?: string | null;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          household_id?: string;
          id?: string;
          invited_by?: string | null;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'household_invites_household_id_fkey';
            columns: ['household_id'];
            isOneToOne: false;
            referencedRelation: 'households';
            referencedColumns: ['id'];
          },
        ];
      };
      household_members: {
        Row: {
          email: string;
          household_id: string;
          joined_at: string;
          role: Database['public']['Enums']['household_role'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          email: string;
          household_id: string;
          joined_at?: string;
          role?: Database['public']['Enums']['household_role'];
          user_id: string;
        };
        Update: {
          email?: string;
          household_id?: string;
          joined_at?: string;
          role?: Database['public']['Enums']['household_role'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'household_members_household_id_fkey';
            columns: ['household_id'];
            isOneToOne: false;
            referencedRelation: 'households';
            referencedColumns: ['id'];
          },
        ];
      };
      households: {
        Row: {
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      item_mutes: {
        Row: {
          created_at: string;
          item_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          item_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          item_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'item_mutes_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'items';
            referencedColumns: ['id'];
          },
        ];
      };
      items: {
        Row: {
          amount: number | null;
          created_at: string;
          currency: string;
          file_path: string | null;
          household_id: string | null;
          id: string;
          key_date: string;
          kind: Database['public']['Enums']['item_kind'];
          name: string;
          notes: string | null;
          recurrence_interval: number | null;
          recurrence_unit:
            Database['public']['Enums']['recurrence_unit'] | null;
          unused_since: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          created_at?: string;
          currency?: string;
          file_path?: string | null;
          household_id?: string | null;
          id?: string;
          key_date: string;
          kind: Database['public']['Enums']['item_kind'];
          name: string;
          notes?: string | null;
          recurrence_interval?: number | null;
          recurrence_unit?:
            Database['public']['Enums']['recurrence_unit'] | null;
          unused_since?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number | null;
          created_at?: string;
          currency?: string;
          file_path?: string | null;
          household_id?: string | null;
          id?: string;
          key_date?: string;
          kind?: Database['public']['Enums']['item_kind'];
          name?: string;
          notes?: string | null;
          recurrence_interval?: number | null;
          recurrence_unit?:
            Database['public']['Enums']['recurrence_unit'] | null;
          unused_since?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'items_household_id_fkey';
            columns: ['household_id'];
            isOneToOne: false;
            referencedRelation: 'households';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications_sent: {
        Row: {
          attempts: number;
          channel: Database['public']['Enums']['notification_channel'];
          created_at: string;
          days_before: number;
          id: string;
          item_id: string;
          last_attempt_at: string | null;
          last_error: string | null;
          occurrence_date: string;
          sent_at: string | null;
          status: Database['public']['Enums']['notification_status'];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          channel: Database['public']['Enums']['notification_channel'];
          created_at?: string;
          days_before: number;
          id?: string;
          item_id: string;
          last_attempt_at?: string | null;
          last_error?: string | null;
          occurrence_date: string;
          sent_at?: string | null;
          status?: Database['public']['Enums']['notification_status'];
          user_id: string;
        };
        Update: {
          attempts?: number;
          channel?: Database['public']['Enums']['notification_channel'];
          created_at?: string;
          days_before?: number;
          id?: string;
          item_id?: string;
          last_attempt_at?: string | null;
          last_error?: string | null;
          occurrence_date?: string;
          sent_at?: string | null;
          status?: Database['public']['Enums']['notification_status'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_item_fk';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'items';
            referencedColumns: ['id'];
          },
        ];
      };
      plus_grants: {
        Row: {
          granted_at: string;
          reason: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          granted_at?: string;
          reason: string;
          user_id: string;
        };
        Update: {
          granted_at?: string;
          reason?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      price_changes: {
        Row: {
          changed_at: string;
          currency: string;
          id: string;
          item_id: string;
          new_amount: number;
          old_amount: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          changed_at?: string;
          currency: string;
          id?: string;
          item_id: string;
          new_amount: number;
          old_amount: number;
          user_id: string;
        };
        Update: {
          changed_at?: string;
          currency?: string;
          id?: string;
          item_id?: string;
          new_amount?: number;
          old_amount?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'price_changes_item_id_user_id_fkey';
            columns: ['item_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'items';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email_reminders: boolean;
          id: string;
          reminder_time: string;
          time_zone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email_reminders?: boolean;
          id: string;
          reminder_time?: string;
          time_zone?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email_reminders?: boolean;
          id?: string;
          reminder_time?: string;
          time_zone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          device: string | null;
          endpoint: string;
          id: string;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          device?: string | null;
          endpoint: string;
          id?: string;
          p256dh: string;
          user_id?: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          device?: string | null;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      reminder_rules: {
        Row: {
          created_at: string;
          days_before: number;
          id: string;
          item_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          days_before: number;
          id?: string;
          item_id?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          days_before?: number;
          id?: string;
          item_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reminder_rules_item_fk';
            columns: ['item_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'items';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      waitlist: {
        Row: {
          answered_at: string | null;
          email: string;
          id: string;
          joined_at: string;
          other: string | null;
          track: string[];
        };
        ComputedFields: never;
        Insert: {
          answered_at?: string | null;
          email: string;
          id?: string;
          joined_at?: string;
          other?: string | null;
          track?: string[];
        };
        Update: {
          answered_at?: string | null;
          email?: string;
          id?: string;
          joined_at?: string;
          other?: string | null;
          track?: string[];
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_household_invite: { Args: { token: string }; Returns: string };
      create_household: { Args: { household_name: string }; Returns: string };
      has_plus: { Args: { uid: string }; Returns: boolean };
      is_household_owner: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      my_household_id: { Args: Record<PropertyKey, never>; Returns: string };
      my_plus: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: {
      forwarded_status: 'reading' | 'read' | 'unreadable' | 'failed';
      household_role: 'owner' | 'member';
      item_kind: 'subscription' | 'document' | 'contract';
      notification_channel: 'email' | 'push';
      notification_status: 'pending' | 'sent' | 'failed';
      recurrence_unit: 'day' | 'week' | 'month' | 'year';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      forwarded_status: ['reading', 'read', 'unreadable', 'failed'],
      household_role: ['owner', 'member'],
      item_kind: ['subscription', 'document', 'contract'],
      notification_channel: ['email', 'push'],
      notification_status: ['pending', 'sent', 'failed'],
      recurrence_unit: ['day', 'week', 'month', 'year'],
    },
  },
} as const;
