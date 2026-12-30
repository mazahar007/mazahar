/* Where the site reads its published content. Both values are public by design:
   what a visitor may read or write is decided by the database rules in supabase/setup.sql.
   Never put a secret or service_role key here.
   Leave url empty and the site shows the content shipped with the code, and /admin runs in practice mode. */
export const CONFIG = {
  /* The site's own address, such as 'https://www.example.com'. This is the only place it is written.
     Google, share cards and the build use it. Empty: the page leaves its address out. */
  site: '',
  url: 'https://dyupphubkqxvlxpklnim.supabase.co',
  key: 'sb_publishable_NmBoi4sOwDORLg2tnQrJ1A_vMDmlO8j', // the publishable key, safe to show
  bucket: 'site'
};
