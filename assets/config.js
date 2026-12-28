/* Where the site reads its published content. Both values are public by design:
   what a visitor may read or write is decided by the database rules in supabase/setup.sql.
   Never put a secret or service_role key here.
   Leave url empty and the site shows the content shipped with the code, and /admin runs in practice mode. */
export const CONFIG = {
  url: '',      // https://xxxxxxxx.supabase.co
  key: '',      // the publishable (anon) key
  bucket: 'site'
};
