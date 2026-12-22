-- De klok: elke 5 minuten roept Supabase de server aan. Zo vertrekken ritten op tijd en gaan meldingen meteen weg.
-- Vervang JOUW-SITE door het adres van je Vercel-site en JOUW-CRON-SECRET door de waarde van CRON_SECRET in Vercel.
-- Plak dit in Supabase > SQL Editor en klik Run. (Eén keer; opnieuw uitvoeren vervangt de oude planning.)
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule(
  'wielermanager-klok',
  '*/5 * * * *',
  $$ select net.http_get(
       url := 'https://JOUW-SITE.vercel.app/api/cron',
       headers := jsonb_build_object('Authorization', 'Bearer JOUW-CRON-SECRET'),
       timeout_milliseconds := 25000
     ); $$
);
-- Controleren of hij loopt: select * from cron.job_run_details order by start_time desc limit 5;
-- Stoppen: select cron.unschedule('wielermanager-klok');
