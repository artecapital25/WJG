-- Hardening preventivo (2026-12-30): revocar EXECUTE público/anónimo en funciones SECURITY DEFINER internas
REVOKE ALL ON FUNCTION public.ping_whatsapp_gateway_health() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ping_whatsapp_gateway_health() TO postgres, service_role;

REVOKE ALL ON FUNCTION public.fn_sincronizar_abono_ot() FROM PUBLIC, anon, authenticated;
