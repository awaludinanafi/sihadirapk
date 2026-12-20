import schemaRaw from '../../supabase/schema.sql?raw';
import securityPatchRaw from '../../supabase/security_patch.sql?raw';
import schoolMigrationRaw from '../../supabase/school_management_migration.sql?raw';

export const SUPABASE_SCHEMA_SQL = schemaRaw;
export const SUPABASE_SECURITY_PATCH_SQL = securityPatchRaw;
export const SUPABASE_SCHOOL_MIGRATION_SQL = schoolMigrationRaw;

export const ENV_SNIPPET = `VITE_SUPABASE_URL="https://proyek-anda.supabase.co"
VITE_SUPABASE_ANON_KEY="sb_publishable_kunci_anda"`;
