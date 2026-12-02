-- The original table default was 'active'; changing the default affects future rows only.
ALTER TABLE public.subscriptions
  ALTER COLUMN status SET DEFAULT 'suspended';

-- Keep both auth signup triggers aligned: neither can create an active subscription.
CREATE OR REPLACE FUNCTION public.handle_new_user_extras()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_plan text;
BEGIN
  UPDATE public.profiles SET email = NEW.email WHERE id = NEW.id;

  requested_plan := NEW.raw_user_meta_data ->> 'requested_plan';
  IF requested_plan IS NULL OR requested_plan NOT IN ('pessoal', 'avancado') THEN
    requested_plan := 'pessoal';
  END IF;

  INSERT INTO public.subscriptions (user_id, plan, status, expires_at)
  VALUES (NEW.id, requested_plan, 'suspended', NULL)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.accounts (user_id, name, type)
  VALUES (NEW.id, 'Carteira principal', 'dinheiro');
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_extras() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_default_subscription()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_plan text;
BEGIN
  requested_plan := NEW.raw_user_meta_data ->> 'requested_plan';
  IF requested_plan IS NULL OR requested_plan NOT IN ('pessoal', 'avancado') THEN
    requested_plan := 'pessoal';
  END IF;

  INSERT INTO public.subscriptions (user_id, plan, status, expires_at)
  VALUES (NEW.id, requested_plan, 'suspended', NULL)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_default_subscription() FROM PUBLIC, anon, authenticated;