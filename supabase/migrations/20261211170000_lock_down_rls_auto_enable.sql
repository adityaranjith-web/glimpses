-- Only the database itself (the ensure_rls event trigger) needs this function; nobody should call it over the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
