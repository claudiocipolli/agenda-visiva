
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activities": {
                  Row: {
                    "child_id": string,"creato_da": string | null,"creato_il": string,"data": string,"fine": string | null,"fino_al": string | null,"id": string,"inizio": string | null,"momento": string | null,"ripeti_settimanale": boolean,"versione": number
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"creato_da"?: string | null,"creato_il"?: string,"data": string,"fine"?: string | null,"fino_al"?: string | null,"id"?: string,"inizio"?: string | null,"momento"?: string | null,"ripeti_settimanale"?: boolean,"versione"?: number
                  }
                  Update: {
                    "child_id"?: string,"creato_da"?: string | null,"creato_il"?: string,"data"?: string,"fine"?: string | null,"fino_al"?: string | null,"id"?: string,"inizio"?: string | null,"momento"?: string | null,"ripeti_settimanale"?: boolean,"versione"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "activities_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activities_creato_da_fkey"
      columns: ["creato_da"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_exceptions": {
                  Row: {
                    "activity_id": string,"attivita_sostitutiva_id": string | null,"child_id": string,"data": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"attivita_sostitutiva_id"?: string | null,"child_id": string,"data": string,"tipo": string
                  }
                  Update: {
                    "activity_id"?: string,"attivita_sostitutiva_id"?: string | null,"child_id"?: string,"data"?: string,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_exceptions_child_id_activity_id_fkey"
      columns: ["child_id","activity_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["child_id","id"]
    },{
      foreignKeyName: "activity_exceptions_child_id_attivita_sostitutiva_id_fkey"
      columns: ["child_id","attivita_sostitutiva_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["child_id","id"]
    }
                  ]
                },"activity_items": {
                  Row: {
                    "activity_id": string,"child_id": string,"ordine": number,"vocabulary_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_id": string,"child_id": string,"ordine"?: number,"vocabulary_id": string
                  }
                  Update: {
                    "activity_id"?: string,"child_id"?: string,"ordine"?: number,"vocabulary_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_items_child_id_activity_id_fkey"
      columns: ["child_id","activity_id"]
isOneToOne: false
      referencedRelation: "activities"
      referencedColumns: ["child_id","id"]
    },{
      foreignKeyName: "activity_items_child_id_vocabulary_id_fkey"
      columns: ["child_id","vocabulary_id"]
isOneToOne: false
      referencedRelation: "vocabulary"
      referencedColumns: ["child_id","id"]
    }
                  ]
                },"child_members": {
                  Row: {
                    "child_id": string,"creato_il": string,"ruolo": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"creato_il"?: string,"ruolo": string,"user_id": string
                  }
                  Update: {
                    "child_id"?: string,"creato_il"?: string,"ruolo"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "child_members_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "child_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"children": {
                  Row: {
                    "creato_da": string | null,"creato_il": string,"id": string,"impostazioni": NonNullable<Json>,"sigla": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creato_da"?: string | null,"creato_il"?: string,"id"?: string,"impostazioni"?: NonNullable<Json>,"sigla": string
                  }
                  Update: {
                    "creato_da"?: string | null,"creato_il"?: string,"id"?: string,"impostazioni"?: NonNullable<Json>,"sigla"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "children_creato_da_fkey"
      columns: ["creato_da"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"google_accounts": {
                  Row: {
                    "creato_il": string,"google_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creato_il"?: string,"google_id": string,"user_id": string
                  }
                  Update: {
                    "creato_il"?: string,"google_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "google_accounts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"images": {
                  Row: {
                    "arasaac_id": number | null,"child_id": string,"creato_il": string,"id": string,"percorso_foto": string | null,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "arasaac_id"?: number | null,"child_id": string,"creato_il"?: string,"id"?: string,"percorso_foto"?: string | null,"tipo": string
                  }
                  Update: {
                    "arasaac_id"?: number | null,"child_id"?: string,"creato_il"?: string,"id"?: string,"percorso_foto"?: string | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "images_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "child_id": string | null,"creato_da": string | null,"creato_il": string,"id": string,"ruolo": string,"scade_il": string,"token_hash": string,"usato_il": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id"?: string | null,"creato_da"?: string | null,"creato_il"?: string,"id"?: string,"ruolo": string,"scade_il"?: string,"token_hash": string,"usato_il"?: string | null
                  }
                  Update: {
                    "child_id"?: string | null,"creato_da"?: string | null,"creato_il"?: string,"id"?: string,"ruolo"?: string,"scade_il"?: string,"token_hash"?: string,"usato_il"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_creato_da_fkey"
      columns: ["creato_da"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"password_links": {
                  Row: {
                    "creato_da": string | null,"creato_il": string,"id": string,"scade_il": string,"token_hash": string,"usato_il": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creato_da"?: string | null,"creato_il"?: string,"id"?: string,"scade_il"?: string,"token_hash": string,"usato_il"?: string | null,"user_id": string
                  }
                  Update: {
                    "creato_da"?: string | null,"creato_il"?: string,"id"?: string,"scade_il"?: string,"token_hash"?: string,"usato_il"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "password_links_creato_da_fkey"
      columns: ["creato_da"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "password_links_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "amministratore": boolean,"creato_il": string,"id": string,"nome": string,"ruolo_base": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amministratore"?: boolean,"creato_il"?: string,"id": string,"nome"?: string,"ruolo_base"?: string
                  }
                  Update: {
                    "amministratore"?: boolean,"creato_il"?: string,"id"?: string,"nome"?: string,"ruolo_base"?: string
                  }
                  Relationships: [
                    
                  ]
                },"vocabulary": {
                  Row: {
                    "categoria": string,"child_id": string,"creato_il": string,"id": string,"image_id": string | null,"parola": string,"scelta_manuale": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria": string,"child_id": string,"creato_il"?: string,"id"?: string,"image_id"?: string | null,"parola": string,"scelta_manuale"?: boolean
                  }
                  Update: {
                    "categoria"?: string,"child_id"?: string,"creato_il"?: string,"id"?: string,"image_id"?: string | null,"parola"?: string,"scelta_manuale"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "vocabulary_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vocabulary_child_id_image_id_fkey"
      columns: ["child_id","image_id"]
isOneToOne: false
      referencedRelation: "images"
      referencedColumns: ["child_id","id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accetta_invito":
{ Args: { "p_token": string }; Returns: string
                           },
"annulla_invito":
{ Args: { "p_invito": string }; Returns: undefined
                           },
"collega_google":
{ Args: { "p_google_id": string,"p_user": string }; Returns: undefined
                           },
"crea_attivita":
{ Args: { "p_attivita": Json,"p_child": string }; Returns: (string)[]
                           },
"crea_bambino":
{ Args: { "p_sigla": string }; Returns: string
                           },
"crea_invito":
{ Args: { "p_child": string,"p_ruolo": string }; Returns: string
                           },
"crea_invito_terapista":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"crea_link_password":
{ Args: { "p_user": string }; Returns: string
                           },
"elenco_utenti":
{ Args: Record<PropertyKey, never>; Returns: {
              "amministratore": boolean,"email": string,"id": string,"nome": string,"ruolo_base": string
            }[]
                           },
"elimina_attivita":
{ Args: { "p_attivita": string,"p_child": string,"p_solo_data"?: string,"p_versione": number }; Returns: undefined
                           },
"elimina_bambino":
{ Args: { "p_child": string }; Returns: undefined
                           },
"leggi_invito":
{ Args: { "p_token": string }; Returns: string
                           },
"modi_di_accesso":
{ Args: Record<PropertyKey, never>; Returns: {
              "ha_google": boolean,"ha_password": boolean
            }[]
                           },
"modifica_attivita":
{ Args: { "p_attivita": string,"p_child": string,"p_dati": Json,"p_solo_data"?: string,"p_versione": number }; Returns: string
                           },
"registra_terapista":
{ Args: { "p_google_id": string,"p_user": string }; Returns: undefined
                           },
"ripristina_link_password":
{ Args: { "p_token": string }; Returns: undefined
                           },
"togli_persona":
{ Args: { "p_child": string,"p_user": string }; Returns: undefined
                           },
"usa_link_password":
{ Args: { "p_token": string }; Returns: string
                           },
"utente_di_google":
{ Args: { "p_google_id": string }; Returns: {
              "email": string,"user_id": string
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
