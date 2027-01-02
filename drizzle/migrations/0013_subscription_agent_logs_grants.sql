GRANT SELECT ON public.subscription_agent_logs TO authenticated;
GRANT ALL ON public.subscription_agent_logs TO service_role;
REVOKE ALL ON public.subscription_agent_logs FROM anon;
REVOKE EXECUTE ON FUNCTION public.trg_subscriptions_auto_dates() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trg_subscriptions_audit() FROM public, anon, authenticated;